/**
 * 관리자 API 타입 (API 명세서 v2 · 관리자 페이지 기준)
 * 응답 필드는 서버 형식(snake_case) 그대로 둡니다.
 */

/** 기간 필터: 오늘 / 최근 7일 / 전체 */
export type AdminPeriod = 'today' | '7d' | 'all';

/** 이미지 분류 (API category 값) */
export type AdminImageCategoryParam = 'ai_suspected' | 'real_estimated';

/** 정렬 (API sort 값) */
export type AdminImageSort =
  'ai_score_desc' | 'ai_score_asc' | 'created_at_desc' | 'created_at_asc';

/** 편집 기록 상태 (NO_METADATA: 메타데이터 없음) */
export type AdminEditStatus =
  'EDITED' | 'NOT_EDITED' | 'UNKNOWN' | 'NO_METADATA';

/** 글씨 인식(OCR) 상태 */
export type AdminOcrStatus = 'COMPLETED' | 'NO_TEXT' | 'FAILED' | 'SKIPPED';

/** 최근 이미지 한 장 (대시보드) */
export interface AdminRecentImage {
  /** 분석 번호 (화면에는 #A-{id}) */
  id: number;
  job_id: string;
  /** 삭제된 이미지는 null */
  thumbnail_url: string | null;
  /** AI 생성·합성 확률 0~1, 판단 불가면 null */
  probability: number | null;
}

/** GET /dashboard 응답 */
export interface AdminDashboardResponse {
  period: AdminPeriod;
  summary: {
    total_count: number;
    ai_suspected_count: number;
    /** AI 의심 비율 % (예: 15.6) */
    ai_suspected_ratio: number;
    real_estimated_count: number;
    /** 실제 촬영 추정 비율 % (예: 84.4) */
    real_estimated_ratio: number;
  };
  recent_ai_suspected: AdminRecentImage[];
  recent_real_estimated: AdminRecentImage[];
}

/** GET /images 요청 파라미터 */
export interface AdminImageListParams {
  category: AdminImageCategoryParam;
  period: AdminPeriod;
  /** 분석 번호('#A-3921', 'A-3921', '3921') 또는 job_id 일부 */
  q?: string;
  sort: AdminImageSort;
  /** 1부터 시작 */
  page: number;
  size: number;
}

/** 이미지 목록 한 장 */
export interface AdminImageItem extends AdminRecentImage {
  edit_status: AdminEditStatus;
  ocr_status: AdminOcrStatus;
  /** 분석 완료 시각 (UTC, ISO 8601) */
  completed_at: string;
}

/** GET /images 응답 */
export interface AdminImageListResponse {
  period: AdminPeriod;
  category: AdminImageCategoryParam;
  counts: {
    total_count: number;
    ai_suspected_count: number;
    real_estimated_count: number;
    /** 전체 중 현재 분류 비율 % (예: 15.6) */
    category_ratio: number;
  };
  pagination: {
    page: number;
    size: number;
    total_items: number;
    total_pages: number;
  };
  items: AdminImageItem[];
}

/**
 * 위험 단계 (상세 result.riskLevel)
 * LOW 는 실제 촬영 추정, MEDIUM·HIGH 는 AI 생성·합성 의심 (종합 점수 0.14 기준)
 * HOLD 는 판단 보류 (사용자 뷰 명세서 기준)
 */
export type AdminRiskLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'HOLD';

/** GET /images/{job_id} 응답 (data 안은 명세서대로 camelCase) */
export interface AdminImageDetailResponse {
  id: number;
  job_id: string;
  /** 예: 'CLASSIFICATION' */
  step: string;
  /** 예: 'COMPLETED' */
  status: string;
  data: {
    /** 분석 완료 시각 (UTC, ISO 8601) */
    completedAt: string;
    /** 삭제된 이미지는 null */
    originalImageUrl: string | null;
    metadata: {
      device: string | null;
      /** 촬영 일시 (예: '2026-11-12 14:30') */
      capturedAt: string | null;
      editStatus: AdminEditStatus;
    };
    /** 메모 영역 (이미지 크기 대비 0~1 비율, 미탐지 시 null) */
    boundingBox: {
      left: number;
      top: number;
      width: number;
      height: number;
    } | null;
    ocrText: string | null;
    result: {
      riskLevel: AdminRiskLevel;
      /** AI 생성·합성 확률 0~1 */
      probability: number | null;
      /** 판단 근거 히트맵 (생성 실패 시 null) */
      overlayImageUrl: string | null;
      reason: string | null;
    };
    ocrStatus: AdminOcrStatus;
    /** 모델별 확률 0~1 */
    detail: {
      /** 메모 영역 탐지 (Custom Vision) */
      detection: number | null;
      /** AI 합성 분류 (Custom Vision) */
      classification: number | null;
      /** AI 합성 분류 (PyTorch) */
      pytorch: number | null;
    };
  };
}

/** 관리자 API 오류 응답 */
export interface AdminErrorResponse {
  error_code: string;
  message: string;
}
