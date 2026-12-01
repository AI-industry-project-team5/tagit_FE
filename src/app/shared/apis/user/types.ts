import type {
  AnalysisEventDto,
  AnalysisResultDataDto,
  SearchResultDataDto,
  SharedResponseDto,
} from '@shared/apis/types/userApi';
import type { Feature } from '@shared/types/feature';

/** SSE 구독 핸들러 — 진행 단계, 완료(결과 포함), 실패, 연결 끊김 */
export interface JobStreamHandlers<Data> {
  /** 진행 중 이벤트의 step (DETECTION, FETCH 등) */
  onProgress: (step: string) => void;
  onCompleted: (data: Data) => void;
  onFailed: (errorCode: string | null) => void;
  /** 완료/실패 이벤트 없이 연결이 끊김 */
  onConnectionLost: () => void;
}

/** 구독 해제 */
export type Unsubscribe = () => void;

export interface CreateShareResponse {
  shareUrl: string;
  expiresAt: string;
}

/**
 * 서버(또는 Mock)와 주고받는 DTO 계층
 * 실제 구현(realGateway)과 Mock 구현(mockGateway)이 같은 시그니처를 가지며,
 * 화면은 DTO 를 직접 다루지 않고 userApi 를 통해 변환된 뷰 모델만 사용합니다.
 */
export interface UserGateway {
  createJob: (feature: Feature, file: File) => Promise<{ jobId: string }>;
  subscribeAnalysis: (
    jobId: string,
    handlers: JobStreamHandlers<AnalysisResultDataDto>
  ) => Unsubscribe;
  subscribeSearch: (
    jobId: string,
    handlers: JobStreamHandlers<SearchResultDataDto>
  ) => Unsubscribe;
  getAnalysisResult: (jobId: string) => Promise<AnalysisEventDto>;
  /** 명세에 검색 재조회 API 가 없어 실제 구현에서는 제공하지 않습니다. (Mock 전용) */
  getSearchResult?: (jobId: string) => Promise<SearchResultDataDto>;
  createShare: (
    feature: Feature,
    jobId: string
  ) => Promise<CreateShareResponse>;
  getSharedAnalysis: (
    jobId: string
  ) => Promise<SharedResponseDto<AnalysisResultDataDto>>;
  getSharedSearch: (
    jobId: string
  ) => Promise<SharedResponseDto<SearchResultDataDto>>;
}
