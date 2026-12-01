/**
 * 백엔드 API 엔드포인트
 * 백엔드와 API 명세를 합의하면 이 파일의 경로를 맞춰 수정합니다.
 */
export const API_ENDPOINT = {
  /** 사용자 뷰 API (docs/user-api-spec.md, Base URL: /api/v1) */
  USER: {
    /** 이미지 업로드 및 작업 생성 (multipart/form-data, 필드명: image) */
    CREATE_ANALYSIS_JOB: '/api/v1/images/analyze',
    CREATE_SEARCH_JOB: '/api/v1/images/search',
    /** 서버 헬스체크 (콜드스타트 워밍업용) */
    HEALTH: '/',
    /** 분석·검색 결과 재조회 */
    ANALYSIS_RESULT: (jobId: string) => `/api/v1/images/analyze/${jobId}`,
    SEARCH_RESULT: (jobId: string) => `/api/v1/images/search/${jobId}`,
    /** SSE 스트림 */
    ANALYSIS_STREAM: (jobId: string) =>
      `/api/v1/images/analyze/stream/${jobId}`,
    SEARCH_STREAM: (jobId: string) => `/api/v1/images/search/stream/${jobId}`,
    /** 공유 링크 생성 / 조회 */
    CREATE_ANALYSIS_SHARE: '/api/v1/shares/analysis',
    CREATE_SEARCH_SHARE: '/api/v1/shares/search',
    ANALYSIS_SHARE: (jobId: string) => `/api/v1/shares/analysis/${jobId}`,
    SEARCH_SHARE: (jobId: string) => `/api/v1/shares/search/${jobId}`,
  },

  ANALYSIS: {
    /** 인증 사진 업로드 및 분석 요청 */
    CREATE: '/analyses',
    /** 분석 상태 및 결과 조회 */
    DETAIL: (analysisId: string) => `/analyses/${analysisId}`,
    /** 공유 링크 생성 */
    SHARE: (analysisId: string) => `/analyses/${analysisId}/share`,
  },
  SHARE: {
    /** 공유된 결과 조회 */
    DETAIL: (token: string) => `/shares/${token}`,
  },
  /** 관리자 API (명세서 v2 · Base URL /api/v1/admin, 배포 전) */
  ADMIN: {
    /** 대시보드 집계 (?period) */
    DASHBOARD: '/api/v1/admin/dashboard',
    /** 이미지 목록 (?category&period&q&sort&page&size) */
    IMAGES: '/api/v1/admin/images',
    /** 검증 결과 상세 (id 또는 job_id) */
    IMAGE_DETAIL: (imageId: string) => `/api/v1/admin/images/${imageId}`,
  },
};
