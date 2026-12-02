import {
  getDashboardMock,
  getEmptyDashboardMock,
  getImageDetailMock,
  getImageListMock,
  parseSearchId,
} from '@shared/mocks/adminMockData';
import type {
  AdminDashboardResponse,
  AdminErrorResponse,
  AdminImageDetailResponse,
  AdminImageListParams,
  AdminImageListResponse,
  AdminPeriod,
} from '@shared/types/admin';

/**
 * 관리자 화면용 Mock API (VITE_USE_MOCK 이 'false' 가 아닐 때 adminApi 가 사용)
 *
 * ?mock=<값> 으로 상태를 바꿔 볼 수 있습니다. (관리자 UI 에는 노출하지 않음)
 * - error : 불러오기 실패 (AD-g)
 * - empty : 분석된 사진이 없음 (AD-d)
 * - slow  : 응답 지연 (로딩 스켈레톤 확인용)
 */
export type AdminMockScenario = 'normal' | 'error' | 'empty' | 'slow';

const ADMIN_MOCK_SCENARIOS: readonly AdminMockScenario[] = [
  'error',
  'empty',
  'slow',
];

export const parseAdminMock = (raw: string | null): AdminMockScenario =>
  ADMIN_MOCK_SCENARIOS.find((scenario) => scenario === raw) ?? 'normal';

const MOCK_LATENCY_MS = 300;
const SLOW_LATENCY_MS = 2500;

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 실제 API 오류(axios)와 같은 모양: error.response.status / error.response.data */
export class MockAdminApiError extends Error {
  response: { status: number; data: AdminErrorResponse };

  constructor(status: number, data: AdminErrorResponse) {
    super(data.message);
    this.name = 'MockAdminApiError';
    this.response = { status, data };
  }
}

const simulate = async (scenario: AdminMockScenario) => {
  await wait(scenario === 'slow' ? SLOW_LATENCY_MS : MOCK_LATENCY_MS);

  if (scenario === 'error') {
    throw new Error('mock: admin request failed');
  }
};

/** GET /dashboard */
export const fetchDashboardSummary = async (
  period: AdminPeriod,
  scenario: AdminMockScenario
): Promise<AdminDashboardResponse> => {
  await simulate(scenario);
  return scenario === 'empty'
    ? getEmptyDashboardMock(period)
    : getDashboardMock(period);
};

/** GET /images */
export const fetchImageList = async (
  params: AdminImageListParams,
  scenario: AdminMockScenario
): Promise<AdminImageListResponse> => {
  await simulate(scenario);
  return getImageListMock(params, scenario === 'empty');
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /images/{job_id}
 * - 형식이 잘못된 번호면 422 INVALID_PARAMETER
 * - 없는 분석 번호면 404 JOB_NOT_FOUND
 */
export const fetchImageDetail = async (
  imageId: string,
  scenario: AdminMockScenario
): Promise<AdminImageDetailResponse> => {
  await simulate(scenario);

  if (parseSearchId(imageId) === null && !UUID_PATTERN.test(imageId)) {
    throw new MockAdminApiError(422, {
      error_code: 'INVALID_PARAMETER',
      message: '분석 번호 형식이 올바르지 않아요.',
    });
  }

  const detail = getImageDetailMock(imageId);
  if (!detail) {
    throw new MockAdminApiError(404, {
      error_code: 'JOB_NOT_FOUND',
      message: '해당 분석 작업을 찾을 수 없어요.',
    });
  }
  return detail;
};
