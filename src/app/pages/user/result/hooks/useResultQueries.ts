import { useQuery } from '@tanstack/react-query';
import { userQueryKeys } from '@shared/apis/user/queryKeys';
import { userApi } from '@shared/apis/user/userApi';
import { FEATURE_SHARE_TYPE } from '@shared/types/feature';
import type { Feature } from '@shared/types/feature';

/** 결과를 다시 불러올 수 없는 경우 (예: 새로고침 후 검색 결과) */
export class ResultUnavailableError extends Error {
  constructor() {
    super('결과를 불러올 수 없어요.');
    this.name = 'ResultUnavailableError';
  }
}

/**
 * 결과 조회 훅
 * - 분석: 진행 화면에서 저장한 캐시를 쓰고, 없으면 재조회 API 로 복구합니다.
 * - 검색: 재조회 API 가 없어 캐시가 없으면 복구할 수 없습니다. (호출 쪽에서 메인으로 안내)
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
    queryFn: async () => {
      const result = await userApi.getSearchResult(jobId);
      if (!result) {
        throw new ResultUnavailableError();
      }
      return result;
    },
    // 캐시에 저장된 결과를 그대로 사용 (재조회 불가)
    staleTime: Infinity,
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
