import { ApiError } from '@shared/apis/user/apiError';
import {
  createFailedSearchResult,
  mapAnalysisResult,
  mapSearchResult,
} from '@shared/apis/user/mappers';
import { realGateway } from '@shared/apis/user/realGateway';
import type { UserGateway } from '@shared/apis/user/types';
import { mockGateway } from '@shared/mocks/mockGateway';
import { MOCK_PHOTO_URL } from '@shared/mocks/userMockData';
import { FEATURE_SHARE_TYPE, shareTypeToFeature } from '@shared/types/feature';
import type { Feature } from '@shared/types/feature';
import type { ShareType } from '@shared/apis/types/userApi';
import type {
  AnalysisJobState,
  SearchJobState,
  SharedResultView,
} from '@shared/types/userResult';

/**
 * 사용자 뷰 API (화면에서는 이 객체만 사용합니다)
 * - VITE_USE_MOCK 이 'false' 일 때만 실제 서버를 호출하고, 그 외에는 Mock 을 사용합니다.
 * - 서버 응답(DTO)은 mappers.ts 를 거쳐 화면용 뷰 모델로 변환됩니다.
 */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

const gateway: UserGateway = USE_MOCK ? mockGateway : realGateway;

/** 콜드스타트 워밍업은 페이지를 연 뒤 한 번만 요청합니다. */
let warmedUp = false;

export interface ShareLink {
  type: ShareType;
  jobId: string;
  /** 서버가 내려준 공유 URL 의 쿼리 문자열 (없으면 빈 문자열) */
  query: string;
  expiresAt: string;
}

/** 서버의 shareUrl 에서 경로(type/jobId)를 읽어 프론트 라우트 생성에 사용합니다. */
const parseShareUrl = (
  shareUrl: string,
  fallback: { type: ShareType; jobId: string }
) => {
  try {
    const url = new URL(shareUrl, window.location.origin);
    const [type, jobId] = url.pathname.split('/').filter(Boolean).slice(-2);

    if (jobId && shareTypeToFeature(type)) {
      return {
        type: type as ShareType,
        jobId,
        query: url.search,
      };
    }
  } catch {
    // 파싱할 수 없으면 요청한 값을 그대로 사용
  }

  return { ...fallback, query: '' };
};

export const userApi = {
  createJob: (feature: Feature, file: File) => gateway.createJob(feature, file),

  subscribeAnalysis: gateway.subscribeAnalysis,
  subscribeSearch: gateway.subscribeSearch,

  /** 분석 결과 재조회 (새로고침·연결 끊김 복구용) */
  async getAnalysisResult(jobId: string): Promise<AnalysisJobState> {
    const event = await gateway.getAnalysisResult(jobId);

    if (event.status === 'COMPLETED') {
      return {
        state: 'completed',
        result: mapAnalysisResult(jobId, event.data),
      };
    }
    if (event.status === 'FAILED') {
      return { state: 'failed', errorCode: event.error_code ?? null };
    }
    return { state: 'in-progress' };
  },

  /** 검색 결과 재조회 (새로고침·연결 끊김 복구용, 분석과 같은 방식) */
  async getSearchResult(jobId: string): Promise<SearchJobState> {
    const event = await gateway.getSearchResult(jobId);

    if (event.status === 'COMPLETED') {
      return {
        state: 'completed',
        result: mapSearchResult(jobId, event.data),
      };
    }
    if (event.status === 'FAILED') {
      // 재조회 응답에는 이미지 주소가 없습니다. (Mock 에서만 샘플 사진을 보여줌)
      return {
        state: 'failed',
        result: createFailedSearchResult(jobId, USE_MOCK ? MOCK_PHOTO_URL : ''),
      };
    }
    return { state: 'in-progress' };
  },

  /** 서버 콜드스타트 대비 워밍업 (실패해도 무시, 한 번만 호출) */
  async warmUp() {
    if (warmedUp || !gateway.warmUp) {
      return;
    }
    warmedUp = true;
    try {
      await gateway.warmUp();
    } catch {
      // 워밍업 실패는 무시합니다.
    }
  },

  /** 공유 링크 생성 (HOLD 결과는 서버가 403 으로 거절합니다) */
  async createShare(feature: Feature, jobId: string): Promise<ShareLink> {
    const type = FEATURE_SHARE_TYPE[feature];
    const response = await gateway.createShare(feature, jobId);

    return {
      ...parseShareUrl(response.shareUrl, { type, jobId }),
      expiresAt: response.expiresAt,
    };
  },

  /** 공유된 결과 조회 — 410 은 만료, 그 외 조회 실패는 없는 링크로 처리 */
  async getShared(feature: Feature, jobId: string): Promise<SharedResultView> {
    try {
      if (feature === 'ai') {
        const response = await gateway.getSharedAnalysis(jobId);
        return {
          kind: 'ai',
          result: mapAnalysisResult(jobId, response.data),
          expiresAt: response.data.expiresAt ?? response.expiresAt ?? null,
        };
      }

      const response = await gateway.getSharedSearch(jobId);
      return {
        kind: 'similar',
        result: mapSearchResult(jobId, response.data),
        expiresAt: response.data.expiresAt ?? response.expiresAt ?? null,
      };
    } catch (error) {
      if (error instanceof ApiError && error.status === 410) {
        return { kind: 'expired' };
      }
      return { kind: 'not-found' };
    }
  },
};
