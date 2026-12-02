import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@shared/apis/admin/adminApi';
import type { AdminMockScenario } from '@shared/mocks/mockAdminApi';
import type { AdminPeriod } from '@shared/types/admin';

/** 대시보드 집계 조회 (GET /dashboard) */
export const useDashboardQuery = (
  period: AdminPeriod,
  scenario: AdminMockScenario
) =>
  useQuery({
    queryKey: ['admin', 'dashboard', period, scenario],
    queryFn: () => adminApi.getDashboard(period, scenario),
  });
