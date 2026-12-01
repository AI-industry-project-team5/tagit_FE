import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { userQueryKeys } from '@shared/apis/user/queryKeys';
import { userApi } from '@shared/apis/user/userApi';
import type { ToastTone } from '@shared/components/ui/Toast';
import type { Feature } from '@shared/types/feature';
import { getSharePath } from '@routes/path';

/** 공유 링크 문구 (R-16, R-17) */
const SHARE_SUCCESS = '링크를 복사했어요. 7일 동안 볼 수 있어요';
const SHARE_FAILURE = '링크를 만들지 못했어요. 다시 시도해주세요';

/**
 * 결과 링크 공유하기 (R-16, R-17)
 * 서버에 공유 링크를 만들고, 프론트 주소 기준 URL(/user/share/:type/:jobId)을 클립보드에 복사합니다.
 * 서버가 내려준 shareUrl 의 경로(type/jobId)를 그대로 사용하고, 만료 시각은 캐시에 보관합니다.
 */
export const useShareLink = (
  feature: Feature,
  jobId: string,
  showToast: (tone: ToastTone, message: string) => void
) => {
  const queryClient = useQueryClient();
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    if (sharing) {
      return;
    }

    setSharing(true);
    try {
      const link = await userApi.createShare(feature, jobId);
      const url = `${window.location.origin}${getSharePath(link.type, link.jobId)}${link.query}`;
      await navigator.clipboard.writeText(url);

      queryClient.setQueryData(
        userQueryKeys.shareExpiry(link.type, link.jobId),
        link.expiresAt
      );
      showToast('success', SHARE_SUCCESS);
    } catch {
      showToast('error', SHARE_FAILURE);
    } finally {
      setSharing(false);
    }
  };

  return { share, sharing };
};
