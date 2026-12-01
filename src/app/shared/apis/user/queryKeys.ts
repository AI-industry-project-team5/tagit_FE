import type { ShareType } from '@shared/apis/types/userApi';

/**
 * 사용자 뷰 React Query 키
 * Mock 모드에서는 ?mock= 값에 따라 응답이 달라지므로 키에 포함합니다. (실제 API 에서는 항상 null)
 */
export const userQueryKeys = {
  aiResult: (jobId: string, mockRaw: string | null) =>
    ['user', 'ai-result', jobId, mockRaw] as const,
  similarResult: (jobId: string, mockRaw: string | null) =>
    ['user', 'similar-result', jobId, mockRaw] as const,
  shared: (type: ShareType, jobId: string, mockRaw: string | null) =>
    ['user', 'shared', type, jobId, mockRaw] as const,
  /** 공유 링크 생성 응답의 만료 시각 (같은 브라우저에서 공유 화면을 열 때 보조로 사용) */
  shareExpiry: (type: ShareType, jobId: string) =>
    ['user', 'share-expiry', type, jobId] as const,
};
