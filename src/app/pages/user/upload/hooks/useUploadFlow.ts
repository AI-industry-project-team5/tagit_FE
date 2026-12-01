import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ApiError,
  getUploadErrorType,
  toApiError,
} from '@shared/apis/user/apiError';
import { getUploadFile } from '@shared/apis/user/uploadFile';
import { userApi } from '@shared/apis/user/userApi';
import { useToast } from '@shared/hooks/useToast';
import { useUserPhoto } from '@shared/hooks/useUserPhoto';
import {
  UPLOAD_PROGRESS,
  UPLOAD_TOAST,
  USER_NOTICE,
} from '@shared/constants/featureCopy';
import { MOCK_QUERY_KEY, withMockQuery } from '@shared/mocks/mockScenarios';
import { getAnalyzingPath } from '@routes/path';
import { canDecodeImage, validateImageFile } from '@shared/utils/imageFile';
import type { ImageFileError } from '@shared/utils/imageFile';

/**
 * 메인 화면의 업로드 흐름 (U-02 ~ U-10)
 * - 파일 검증(형식·용량·손상) 후 사진을 Context 에 보관
 * - 분석(검색) 시작 시 작업을 생성(POST)하고 분석 중 화면으로 이동
 */
export const useUploadFlow = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { feature, setFeature, photo, setPhotoFile, clearPhoto } =
    useUserPhoto();
  const { toast, showToast } = useToast();
  const [error, setError] = useState<ImageFileError | null>(null);
  const [starting, setStarting] = useState(false);
  /** 업로드 요청이 오래 걸리는 중 (서버가 깨어나는 중일 수 있음) */
  const [waitingLong, setWaitingLong] = useState(false);

  const mockRaw = searchParams.get(MOCK_QUERY_KEY);

  // 서버 콜드스타트 대비: 메인 화면에 들어오면 미리 깨워 둡니다.
  useEffect(() => {
    void userApi.warmUp();
  }, []);

  // 다른 화면에서 메인으로 안내와 함께 돌아온 경우 토스트로 알려줍니다.
  const notice = (location.state as { notice?: string } | null)?.notice;
  useEffect(() => {
    if (!notice) return;
    showToast('error', notice);
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    });
  }, [notice, showToast, navigate, location.pathname, location.search]);

  /** 여러 장이면 첫 번째 사진만 사용 (U-08) */
  const handleFiles = async (files: File[]) => {
    const [first] = files;

    const fileError = validateImageFile(first);
    if (fileError) {
      clearPhoto();
      setError(fileError);
      return;
    }

    if (!(await canDecodeImage(first))) {
      clearPhoto();
      setError('corrupt');
      return;
    }

    setError(null);
    setPhotoFile(first);

    if (files.length > 1) {
      showToast('error', UPLOAD_TOAST.multiple);
    }
  };

  /** 분석(검색) 시작 (U-05, U-10) */
  const handleStart = async () => {
    const file = getUploadFile(photo);

    if (!photo || !file || error) {
      showToast('error', UPLOAD_TOAST.noPhoto);
      return;
    }
    if (starting) {
      return;
    }

    setStarting(true);
    // 업로드는 자동으로 다시 보내지 않습니다. (중복 작업·비용 방지) 오래 걸리면 안내만 바꿉니다.
    const longWaitTimer = setTimeout(() => setWaitingLong(true), 3_000);
    try {
      const { jobId } = await userApi.createJob(feature, file);
      navigate(withMockQuery(getAnalyzingPath(feature, jobId), mockRaw));
    } catch (caught) {
      const apiError: ApiError = toApiError(caught);
      const uploadError = getUploadErrorType(apiError);

      if (uploadError) {
        // 서버가 용량 초과(413) / 형식 오류(415)로 거절 → 업로드 바 오류 상태로 표시
        clearPhoto();
        setError(uploadError);
      } else {
        showToast('error', USER_NOTICE.requestFailed);
      }
    } finally {
      clearTimeout(longWaitTimer);
      setWaitingLong(false);
      setStarting(false);
    }
  };

  return {
    feature,
    setFeature,
    photo,
    error,
    toast,
    showToast,
    /** 업로드 요청 중이면 시작 버튼에 보여줄 문구 */
    startingLabel: starting
      ? waitingLong
        ? UPLOAD_PROGRESS.warming
        : UPLOAD_PROGRESS.uploading
      : null,
    handleFiles,
    handleStart,
  };
};
