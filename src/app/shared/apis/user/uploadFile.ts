import { USE_MOCK } from '@shared/apis/user/userApi';
import type { UserPhoto } from '@shared/contexts/UserPhotoContext';

/**
 * 다시 업로드할 파일을 정합니다.
 * 새로고침 등으로 사진이 사라졌으면 null (Mock 에서는 파일 내용을 쓰지 않으므로 빈 파일로 대체)
 */
export const getUploadFile = (photo: UserPhoto | null): File | null =>
  photo?.file ?? (USE_MOCK ? new File([], 'mock.png') : null);
