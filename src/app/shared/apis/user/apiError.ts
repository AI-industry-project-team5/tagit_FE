import { isAxiosError } from 'axios';
import type { ApiErrorBodyDto } from '@shared/apis/types/userApi';

/** 명세의 에러 코드 (docs/user-api-spec.md 6. 예외 응답) */
export const API_ERROR_CODE = {
  SHARE_NOT_ALLOWED: 'SHARE_NOT_ALLOWED',
  DATA_NOT_FOUND: 'DATA_NOT_FOUND',
  DATA_EXPIRED: 'DATA_EXPIRED',
  IMAGE_SIZE_EXCEEDED: 'IMAGE_SIZE_EXCEEDED',
  INVALID_IMAGE_EXTENSION: 'INVALID_IMAGE_EXTENSION',
  /** 명세에 없는 코드 (실측: image 누락·빈 파일 → 400) */
  EMPTY_FILE: 'EMPTY_FILE',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  EXTERNAL_API_ERROR: 'EXTERNAL_API_ERROR',
  EXTERNAL_API_TIMEOUT: 'EXTERNAL_API_TIMEOUT',
} as const;

/** 서버 에러 응답을 한 가지 형태로 정리한 에러 */
export class ApiError extends Error {
  /** HTTP 상태 (네트워크 오류 등 응답이 없으면 0) */
  status: number;
  /** 명세의 error_code (없으면 null) */
  code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }

  if (isAxiosError<Partial<ApiErrorBodyDto>>(error)) {
    return new ApiError(
      error.response?.status ?? 0,
      error.response?.data?.error_code ?? null,
      error.response?.data?.message ?? error.message
    );
  }

  return new ApiError(
    0,
    null,
    error instanceof Error ? error.message : '알 수 없는 오류가 발생했어요.'
  );
};

/** 업로드 오류를 업로드 바 오류 상태로 연결 (413 → 용량, 415 → 형식) */
export const getUploadErrorType = (
  error: ApiError
): 'size' | 'type' | 'corrupt' | null => {
  if (
    error.status === 413 ||
    error.code === API_ERROR_CODE.IMAGE_SIZE_EXCEEDED
  ) {
    return 'size';
  }
  if (
    error.status === 415 ||
    error.code === API_ERROR_CODE.INVALID_IMAGE_EXTENSION
  ) {
    return 'type';
  }
  if (error.code === API_ERROR_CODE.EMPTY_FILE) {
    return 'corrupt';
  }
  return null;
};
