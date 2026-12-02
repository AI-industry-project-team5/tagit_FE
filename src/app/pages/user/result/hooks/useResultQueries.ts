import { useQuery } from '@tanstack/react-query';
import { userQueryKeys } from '@shared/apis/user/queryKeys';
import { userApi } from '@shared/apis/user/userApi';
import { FEATURE_SHARE_TYPE } from '@shared/types/feature';
import type { Feature } from '@shared/types/feature';

/**
 * 결과 조회 훅
 * 분석·검색 모두 진행 화면에서 저장한 캐시를 쓰고, 없으면(새로고침 등) 재조회 API 로 복구합니다.
 */
export const useAiCheckResult = (jobId: string, mockRaw: string | null) =>
  useQuery({
    queryKey: userQueryKeys.aiResult(jobId, mockRaw),
    queryFn: () => userApi.getAnalysisResult(jobId),
    retry: false,
  });

export const useSimilarResult = (jobId: string, mockRaw: string | null) =>
  useQuery({
    queryKey: userQueryKeys.similarResult(jobId, mockRaw),
    queryFn: () => userApi.getSearchResult(jobId),
    retry: false,
  });

export const useSharedResult = (
  feature: Feature,
  jobId: string,
  mockRaw: string | null
) =>
  useQuery({
    queryKey: userQueryKeys.shared(FEATURE_SHARE_TYPE[feature], jobId, mockRaw),
    queryFn: () => userApi.getShared(feature, jobId),
    retry: false,
  });
