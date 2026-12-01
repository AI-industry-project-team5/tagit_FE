import { useNavigate } from 'react-router-dom';
import { getUploadFile } from '@shared/apis/user/uploadFile';
import { userApi } from '@shared/apis/user/userApi';
import { USER_NOTICE } from '@shared/constants/featureCopy';
import { useUserPhoto } from '@shared/hooks/useUserPhoto';
import type { Feature } from '@shared/types/feature';
import { getAnalyzingPath, paths } from '@routes/path';

export type StartFeatureResult = 'started' | 'no-photo' | 'failed';

/**
 * 결과 화면에서 같은 사진으로 기능을 실행하거나(R-19, M-08, 다시 찾기),
 * 업로드를 초기화하고 메인으로 돌아갑니다(R-18).
 * 분석과 검색은 각각 업로드하므로, 올려둔 사진 파일로 새 작업을 만듭니다.
 */
export const useStartFeature = () => {
  const navigate = useNavigate();
  const { photo, setFeature, clearPhoto } = useUserPhoto();

  /**
   * 같은 사진으로 기능 실행 → 분석 중(3-A) 또는 찾는 중(3-B) 화면
   * - 새로고침 등으로 사진이 사라졌으면 메인으로 안내합니다. ('no-photo')
   * - 요청이 실패하면 현재 화면에 머물고 'failed' 를 반환합니다. (호출 쪽에서 토스트 표시)
   */
  const startFeature = async (
    feature: Feature
  ): Promise<StartFeatureResult> => {
    setFeature(feature);

    const file = getUploadFile(photo);
    if (!file) {
      navigate(paths.upload, { state: { notice: USER_NOTICE.photoLost } });
      return 'no-photo';
    }

    try {
      const { jobId } = await userApi.createJob(feature, file);
      navigate(getAnalyzingPath(feature, jobId));
      return 'started';
    } catch {
      return 'failed';
    }
  };

  /** 업로드 초기화 후 메인(1-A / 1-B)으로 이동 */
  const restartWith = (feature: Feature) => {
    clearPhoto();
    setFeature(feature);
    navigate(paths.upload);
  };

  return { startFeature, restartWith };
};
