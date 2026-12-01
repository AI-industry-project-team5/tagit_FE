/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 백엔드 API 서버 주소 */
  readonly VITE_API_BASE_URL: string;
  /** React Query Devtools 표시 여부 ('true'일 때만, 개발 모드 한정) */
  readonly VITE_ENABLE_QUERY_DEVTOOLS?: string;
  /** 'false' 일 때만 실제 API 사용, 그 외(미설정 포함)에는 Mock 사용 */
  readonly VITE_USE_MOCK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
