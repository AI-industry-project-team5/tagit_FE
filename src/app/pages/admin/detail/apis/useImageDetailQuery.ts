import { useQuery } from '@tanstack/react-query';
import { isNotFoundError } from '@pages/admin/detail/utils/apiError';
import { toDetailView } from '@pages/admin/detail/utils/toDetailView';
import { adminApi } from '@shared/apis/admin/adminApi';
import type { AdminMockScenario } from '@shared/mocks/mockAdminApi';

/**
 * 검증 결과 상세 조회 (GET /images/{job_id})
 * 없는 분석 번호(404)·잘못된 번호(422)는 다시 시도하지 않습니다.
 */
export const useImageDetailQuery = (
  imageId: string,
  scenario: AdminMockScenario
) =>
  useQuery({
    queryKey: ['admin', 'images', 'detail', imageId, scenario],
    queryFn: () => adminApi.getImageDetail(imageId, scenario),
    select: toDetailView,
    retry: (failureCount, error) => !isNotFoundError(error) && failureCount < 1,
  });
