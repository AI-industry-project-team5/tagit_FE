/** 분석 결과를 찾을 수 없음으로 보여줄 오류 코드 */
const NOT_FOUND_ERROR_CODES = ['JOB_NOT_FOUND', 'INVALID_PARAMETER'];

/**
 * 분석 결과를 찾을 수 없는 오류인지 확인합니다.
 * - 404 JOB_NOT_FOUND: 없는 분석 번호
 * - 422 INVALID_PARAMETER: 형식이 잘못된 분석 번호 (예: /admin/analyses/abc)
 * axios 오류와 mock 오류 모두 error.response 에 status·data 가 있습니다.
 */
export const isNotFoundError = (error: unknown) => {
  if (typeof error !== 'object' || error === null || !('response' in error)) {
    return false;
  }

  const { response } = error as {
    response?: { status?: number; data?: { error_code?: string } };
  };
  return (
    response?.status === 404 ||
    response?.status === 422 ||
    NOT_FOUND_ERROR_CODES.includes(response?.data?.error_code ?? '')
  );
};
