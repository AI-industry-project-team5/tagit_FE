import { ApiError, API_ERROR_CODE } from '@shared/apis/user/apiError';
import type { JobStreamHandlers, UserGateway } from '@shared/apis/user/types';
import type {
  AnalysisResultDataDto,
  SearchEventDto,
  SearchResultDataDto,
} from '@shared/apis/types/userApi';
import { getCurrentMock } from '@shared/mocks/mockScenarios';
import type { MockFlow } from '@shared/mocks/mockScenarios';
import {
  getAnalysisMockData,
  getSearchMockData,
} from '@shared/mocks/userMockData';
import { FEATURE_SHARE_TYPE } from '@shared/types/feature';

/**
 * 사용자 뷰 Mock 게이트웨이
 * 백엔드 없이 화면을 확인하기 위한 시뮬레이션이며, 실제 분석·검색·공유가 동작하는 것이 아닙니다.
 * 시나리오는 현재 주소의 ?mock= 값으로 고르고, 응답은 서버 명세(DTO)와 같은 형태입니다.
 */

const MOCK_LATENCY_MS = 150;
const STAGE_MS = 1_500;

const AI_STEPS = ['DETECTION', 'OCR', 'CLASSIFICATION'] as const;
const SEARCH_STEPS = ['FETCH', 'SEARCH', 'SELECTION'] as const;

/** Mock 공유 링크 만료 (Figma 예시 날짜) */
const SHARE_EXPIRES_AT = {
  analysis: '2026-11-27T23:59:59',
  search: '2026-11-29T23:59:59',
} as const;

/** Mock 에서 만료/없는 링크를 확인하기 위한 jobId */
export const MOCK_EXPIRED_JOB_ID = 'demo-expired';
export const MOCK_NOT_FOUND_JOB_ID = 'demo-notfound';

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 타이머로 진행 이벤트를 흘려 SSE 를 흉내냅니다. */
const simulateStream = <Data>(
  steps: readonly string[],
  flow: MockFlow,
  outcome: { data: Data } | { failed: true },
  handlers: JobStreamHandlers<Data>
) => {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const at = (ms: number, task: () => void) => {
    timers.push(setTimeout(task, ms));
  };

  handlers.onProgress(steps[0]);
  at(STAGE_MS, () => handlers.onProgress(steps[1]));

  if (flow === 'error' || 'failed' in outcome) {
    at(STAGE_MS * 1.5, () =>
      handlers.onFailed(API_ERROR_CODE.EXTERNAL_API_ERROR)
    );
  } else if (flow === 'normal') {
    at(STAGE_MS * 2, () => handlers.onProgress(steps[2]));
    at(STAGE_MS * 3, () => handlers.onCompleted(outcome.data));
  }
  // slow: 중간 단계에서 멈춤 (응답 지연 화면 확인용)

  return () => timers.forEach(clearTimeout);
};

const validateSharedJob = (jobId: string) => {
  if (jobId === MOCK_EXPIRED_JOB_ID) {
    throw new ApiError(410, API_ERROR_CODE.DATA_EXPIRED, '만료된 링크');
  }
  if (jobId === MOCK_NOT_FOUND_JOB_ID) {
    throw new ApiError(404, API_ERROR_CODE.DATA_NOT_FOUND, '없는 링크');
  }
};

export const mockGateway: UserGateway = {
  async createJob(feature) {
    await wait(MOCK_LATENCY_MS);
    return { jobId: `mock-${feature}-${Date.now().toString(36)}` };
  },

  subscribeAnalysis(_jobId, handlers) {
    const { aiScenario, flow } = getCurrentMock();
    return simulateStream<AnalysisResultDataDto>(
      AI_STEPS,
      flow,
      { data: getAnalysisMockData(aiScenario) },
      handlers
    );
  },

  subscribeSearch(_jobId, handlers) {
    const { similarScenario, flow } = getCurrentMock();
    return simulateStream<SearchResultDataDto>(
      SEARCH_STEPS,
      flow,
      similarScenario === 'failed'
        ? { failed: true }
        : { data: getSearchMockData(similarScenario) },
      handlers
    );
  },

  async getAnalysisResult() {
    await wait(MOCK_LATENCY_MS);
    return {
      success: true,
      step: 'CLASSIFICATION',
      status: 'COMPLETED',
      message: '이미지 분석 및 합성 여부 판별이 완료되었습니다.',
      data: getAnalysisMockData(getCurrentMock().aiScenario),
    };
  },

  /** 검색 재조회 — 서버와 같은 봉투 구조(COMPLETED / FAILED)로 응답합니다. */
  async getSearchResult(): Promise<SearchEventDto> {
    await wait(MOCK_LATENCY_MS);
    const { similarScenario } = getCurrentMock();

    if (similarScenario === 'failed') {
      return {
        success: false,
        step: 'SEARCH',
        status: 'FAILED',
        message: '이미지 분석 서버와의 통신 중 오류가 발생했습니다.',
        error_code: API_ERROR_CODE.EXTERNAL_API_ERROR,
      };
    }

    return {
      success: true,
      step: 'SELECTION',
      status: 'COMPLETED',
      message: '이미지 검색을 완료하였습니다.',
      data: getSearchMockData(similarScenario),
    };
  },

  async createShare(feature, jobId) {
    await wait(MOCK_LATENCY_MS);
    const setting = getCurrentMock();

    if (setting.shareFail) {
      throw new ApiError(
        404,
        API_ERROR_CODE.DATA_NOT_FOUND,
        'mock: share link creation failed'
      );
    }

    const type = FEATURE_SHARE_TYPE[feature];
    const scenario =
      feature === 'ai' ? setting.aiScenario : setting.similarScenario;

    return {
      shareUrl: `https://tagit.example/share/${type}/${jobId}?mock=${scenario}`,
      expiresAt: SHARE_EXPIRES_AT[type],
    };
  },

  async getSharedAnalysis(jobId) {
    await wait(MOCK_LATENCY_MS);
    validateSharedJob(jobId);
    return {
      success: true,
      data: {
        ...getAnalysisMockData(getCurrentMock().aiScenario),
        expiresAt: SHARE_EXPIRES_AT.analysis,
      },
    };
  },

  async getSharedSearch(jobId) {
    await wait(MOCK_LATENCY_MS);
    validateSharedJob(jobId);
    return {
      success: true,
      data: {
        ...getSearchMockData(getCurrentMock().similarScenario),
        expiresAt: SHARE_EXPIRES_AT.search,
      },
    };
  },
};
