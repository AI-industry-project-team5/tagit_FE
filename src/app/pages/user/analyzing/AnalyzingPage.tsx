import { useState } from 'react';
import {
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { getUploadFile } from '@shared/apis/user/uploadFile';
import { userApi } from '@shared/apis/user/userApi';
import { USER_NOTICE } from '@shared/constants/featureCopy';
import { useUserPhoto } from '@shared/hooks/useUserPhoto';
import { MOCK_QUERY_KEY, withMockQuery } from '@shared/mocks/mockScenarios';
import { isFeature } from '@shared/types/feature';
import type { Feature } from '@shared/types/feature';
import AnalysisErrorCard from '@pages/user/analyzing/components/AnalysisErrorCard';
import AnalysisProgressCard from '@pages/user/analyzing/components/AnalysisProgressCard';
import { useJobProgress } from '@pages/user/analyzing/hooks/useJobProgress';
import { getAnalyzingPath, getResultPath, paths } from '@routes/path';

interface AnalyzingScreenProps {
  feature: Feature;
  jobId: string;
  mockRaw: string | null;
}

/** 3-A 분석 중 / 3-B 찾는 중 / A-a 응답 지연 / A-b 분석 오류 */
const AnalyzingScreen = ({ feature, jobId, mockRaw }: AnalyzingScreenProps) => {
  const navigate = useNavigate();
  const { photo } = useUserPhoto();
  const [retrying, setRetrying] = useState(false);

  const { stage, slow, failed } = useJobProgress({
    feature,
    jobId,
    mockRaw,
    // A-05 · 완료되면 해당 기능의 결과 화면으로 자동 이동
    onCompleted: () =>
      navigate(withMockQuery(getResultPath(feature, jobId), mockRaw), {
        replace: true,
      }),
  });

  /** 다시 시도 — 올려둔 사진으로 새 작업을 만들어 다시 시작합니다. */
  const handleRetry = async () => {
    if (retrying) return;

    const file = getUploadFile(photo);
    if (!file) {
      navigate(paths.upload, {
        replace: true,
        state: { notice: USER_NOTICE.photoLost },
      });
      return;
    }

    setRetrying(true);
    try {
      const { jobId: nextJobId } = await userApi.createJob(feature, file);
      navigate(getAnalyzingPath(feature, nextJobId), { replace: true });
    } catch {
      navigate(paths.upload, {
        replace: true,
        state: { notice: USER_NOTICE.requestFailed },
      });
    }
  };

  return (
    <main className="flex flex-1 animate-fade-in items-center justify-center px-[16px] pb-[40px]">
      {failed ? (
        <AnalysisErrorCard
          onRetry={handleRetry}
          onHome={() => navigate(paths.upload)}
        />
      ) : (
        <AnalysisProgressCard
          feature={feature}
          stage={stage}
          photoUrl={photo?.previewUrl ?? null}
          slow={slow}
          onRetry={handleRetry}
        />
      )}
    </main>
  );
};

const AnalyzingPage = () => {
  const { feature, analysisId } = useParams();
  const [searchParams] = useSearchParams();

  if (!isFeature(feature) || !analysisId) {
    return <Navigate to={paths.upload} replace />;
  }

  return (
    <AnalyzingScreen
      // 작업(jobId)이 바뀌면(다시 시도) 화면을 새로 시작합니다.
      key={analysisId}
      feature={feature}
      jobId={analysisId}
      mockRaw={searchParams.get(MOCK_QUERY_KEY)}
    />
  );
};

export default AnalyzingPage;
