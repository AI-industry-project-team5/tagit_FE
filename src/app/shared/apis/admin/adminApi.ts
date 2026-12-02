import axiosInstance from '@shared/apis/config/axiosInstance';
import { API_ENDPOINT } from '@shared/apis/constants/apiEndpoints';
import {
  fetchDashboardSummary,
  fetchImageDetail,
  fetchImageList,
} from '@shared/mocks/mockAdminApi';
import type { AdminMockScenario } from '@shared/mocks/mockAdminApi';
import type {
  AdminDashboardResponse,
  AdminImageDetailResponse,
  AdminImageListParams,
  AdminImageListResponse,
  AdminPeriod,
} from '@shared/types/admin';

/**
 * 관리자 API (화면의 조회 훅에서는 이 객체만 사용합니다)
 * - 사용자 뷰와 같이 VITE_USE_MOCK 이 'false' 일 때만 실제 서버를 호출하고,
 *   그 외에는 Mock 을 사용합니다. (?mock= 시나리오는 Mock 에서만 동작)
 * - 오류는 axios 오류 그대로 던집니다. (error.response.status / error.response.data)
 */
export const ADMIN_USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

export const adminApi = {
  /** GET /dashboard */
  getDashboard: async (
    period: AdminPeriod,
    scenario: AdminMockScenario
  ): Promise<AdminDashboardResponse> => {
    if (ADMIN_USE_MOCK) return fetchDashboardSummary(period, scenario);

    const { data } = await axiosInstance.get<AdminDashboardResponse>(
      API_ENDPOINT.ADMIN.DASHBOARD,
      { params: { period } }
    );
    return data;
  },

  /** GET /images — 검색어가 없으면 q 를 보내지 않습니다. */
  getImages: async (
    params: AdminImageListParams,
    scenario: AdminMockScenario
  ): Promise<AdminImageListResponse> => {
    if (ADMIN_USE_MOCK) return fetchImageList(params, scenario);

    const { data } = await axiosInstance.get<AdminImageListResponse>(
      API_ENDPOINT.ADMIN.IMAGES,
      { params: { ...params, q: params.q?.trim() || undefined } }
    );
    return data;
  },

  /** GET /images/{job_id} — 분석 번호(3921)와 job_id 둘 다 받습니다. */
  getImageDetail: async (
    imageId: string,
    scenario: AdminMockScenario
  ): Promise<AdminImageDetailResponse> => {
    if (ADMIN_USE_MOCK) return fetchImageDetail(imageId, scenario);

    const { data } = await axiosInstance.get<AdminImageDetailResponse>(
      API_ENDPOINT.ADMIN.IMAGE_DETAIL(encodeURIComponent(imageId))
    );
    return data;
  },
};
