import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { adminApi } from '@shared/apis/admin/adminApi';
import type { AdminMockScenario } from '@shared/mocks/mockAdminApi';
import type { AdminImageListParams } from '@shared/types/admin';

/**
 * 이미지 목록 조회 (GET /images)
 * 페이지를 넘기는 동안에는 이전 목록을 유지해 화면이 깜빡이지 않도록 합니다.
 */
export const useImageListQuery = (
  params: AdminImageListParams,
  scenario: AdminMockScenario
) =>
  useQuery({
    queryKey: ['admin', 'images', params, scenario],
    queryFn: () => adminApi.getImages(params, scenario),
    placeholderData: keepPreviousData,
  });
