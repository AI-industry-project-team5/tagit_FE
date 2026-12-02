/**
 * 사용자 API DTO 타입 — docs/user-api-spec.md (최종 명세) 그대로의 응답 형태
 * 화면에서는 이 타입을 직접 쓰지 않고 mappers.ts 를 거친 뷰 모델(userResult.ts)을 사용합니다.
 */

/** 공유 API 경로 구분 (/shares/analysis, /shares/search) */
export type ShareType = 'analysis' | 'search';

/** 1. 이미지 업로드 및 작업 생성 응답 (202) */
export interface CreateJobResponseDto {
  success: boolean;
  message: string;
  jobId: string;
}

/** 진행 단계 */
export type AnalysisStepDto = 'DETECTION' | 'OCR' | 'CLASSIFICATION';
export type SearchStepDto = 'FETCH' | 'SEARCH' | 'SELECTION';

/** 진행 이벤트 (IN_PROGRESS) */
export interface ProgressEventDto<Step extends string = string> {
  success?: boolean;
  step: Step;
  status: 'IN_PROGRESS';
  message: string;
}

/** 실패 이벤트 (FAILED) */
export interface FailedEventDto<Step extends string = string> {
  success: false;
  step: Step;
  status: 'FAILED';
  message: string;
  error_code: string;
}

/** 완료 이벤트 (COMPLETED) */
export interface CompletedEventDto<Step extends string, Data> {
  success: true;
  step: Step;
  status: 'COMPLETED';
  message: string;
  data: Data;
}

/** v2 명세서의 값 목록이 훼손되어 NO_METADATA·UNKNOWN 을 모두 허용합니다. (모르는 값은 UNKNOWN 처럼 처리) */
export type EditStatusDto = 'EDITED' | 'NOT_EDITED' | 'NO_METADATA' | 'UNKNOWN';
export type RiskLevelDto = 'LOW' | 'MEDIUM' | 'HIGH' | 'HOLD';
export type HoldReasonDto = 'NO_MEMO' | 'LOW_QUALITY';
export type OcrStatusDto = 'COMPLETED' | 'NO_TEXT' | 'FAILED' | 'SKIPPED';

export interface MetadataDto {
  device: string | null;
  capturedAt: string | null;
  editStatus: EditStatusDto;
}

export interface BoundingBoxDto {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface AnalysisResultDataDto {
  /** 예: "2026-11-13 22:50 분석" */
  completedAt: string;
  originalImageUrl: string;
  metadata: MetadataDto;
  boundingBox: BoundingBoxDto | null;
  ocrText: string | null;
  result: {
    riskLevel: RiskLevelDto;
    /** 0~1, 판단 보류 시 null */
    probability: number | null;
    overlayImageUrl: string | null;
    reason: HoldReasonDto | null;
  };
  ocrStatus: OcrStatusDto;
  /** 공유 조회 응답에만 포함 (실측) */
  expiresAt?: string;
}

export interface MatchDto {
  pageUrl: string;
  pageTitle: string | null;
  source: string | null;
  thumbnailUrl: string | null;
}

export interface SearchResultDataDto {
  /** 예: "2026-11-13 22:50 검색" */
  completedAt: string;
  imageUrl: string;
  exactMatchesCount: number;
  visualMatchesCount: number;
  exactMatches: MatchDto[];
  visualMatches: MatchDto[];
  /** 공유 조회 응답에만 포함 (실측) */
  expiresAt?: string;
}

export type AnalysisCompletedEventDto = CompletedEventDto<
  AnalysisStepDto,
  AnalysisResultDataDto
>;
export type SearchCompletedEventDto = CompletedEventDto<
  SearchStepDto,
  SearchResultDataDto
>;

/** 분석 스트림/재조회 이벤트 */
export type AnalysisEventDto =
  | ProgressEventDto<AnalysisStepDto>
  | AnalysisCompletedEventDto
  | FailedEventDto<AnalysisStepDto>;

/** 검색 스트림 이벤트 */
export type SearchEventDto =
  | ProgressEventDto<SearchStepDto>
  | SearchCompletedEventDto
  | FailedEventDto<SearchStepDto>;

/** 5-1. 공유 링크 생성 응답 */
export interface CreateShareResponseDto {
  success: boolean;
  data: {
    shareUrl: string;
    /** ISO 8601 (예: 2026-11-20T23:59:59Z) */
    expiresAt: string;
  };
}

/**
 * 5-2. 공유된 결과 조회 응답
 * 명세 응답에는 expiresAt 이 없습니다. 서버가 추가해 줄 경우를 대비해 optional 로 둡니다.
 */
export interface SharedResponseDto<Data> {
  success: boolean;
  data: Data;
  expiresAt?: string;
}

/** 6. 예외 응답 */
export interface ApiErrorBodyDto {
  success: false;
  error_code: string;
  message: string;
}
