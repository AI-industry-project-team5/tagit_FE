import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import Toast from '@shared/components/ui/Toast';
import { USER_NOTICE } from '@shared/constants/featureCopy';
import { useToast } from '@shared/hooks/useToast';
import { useUserPhoto } from '@shared/hooks/useUserPhoto';
import { MOCK_QUERY_KEY, withMockQuery } from '@shared/mocks/mockScenarios';
import { isFeature } from '@shared/types/feature';
import AiResultView from '@pages/user/result/components/AiResultView';
import SimilarResultView from '@pages/user/result/components/SimilarResultView';
import {
  useAiCheckResult,
  useSimilarResult,
} from '@pages/user/result/hooks/useResultQueries';
import { useShareLink } from '@pages/user/result/hooks/useShareLink';
import { useStartFeature } from '@pages/user/result/hooks/useStartFeature';
import { getAnalyzingPath, paths } from '@routes/path';

const RESULT_MAIN_CLASS =
  'animate-fade-in mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-[24px] px-[24px] pt-[40px] pb-[80px] md:px-[60px] lg:px-[120px]';

/** 결과를 불러올 수 없을 때(새로고침 후 복구 불가 등) 안내와 함께 메인으로 이동 */
const BackToMain = () => (
  <Navigate
    to={paths.upload}
    replace
    state={{ notice: USER_NOTICE.resultUnavailable }}
  />
);

interface ResultScreenProps {
  jobId: string;
  mockRaw: string | null;
}

/** 4-A 검증 결과 (기능 1) — 위험·의심·안전·판단 보류와 각 예외 상태 */
const AiResultScreen = ({ jobId, mockRaw }: ResultScreenProps) => {
  const { data: job, isError } = useAiCheckResult(jobId, mockRaw);
  const { toast, showToast } = useToast();
  const { share, sharing } = useShareLink('ai', jobId, showToast);
  const { startFeature, restartWith } = useStartFeature();

  if (isError) {
    return <BackToMain />;
  }
  if (!job) {
    return null;
  }
  // 아직 분석 중이거나 실패한 작업이면 진행 화면에서 이어서 처리합니다.
  if (job.state !== 'completed') {
    return (
      <Navigate
        to={withMockQuery(getAnalyzingPath('ai', jobId), mockRaw)}
        replace
      />
    );
  }

  const handleFindSimilar = async () => {
    if ((await startFeature('similar')) === 'failed') {
      showToast('error', USER_NOTICE.requestFailed);
    }
  };

  return (
    <>
      <main className={RESULT_MAIN_CLASS}>
        <AiResultView
          result={job.result}
          mode="owner"
          sharing={sharing}
          onShare={share}
          onRestart={() => restartWith('ai')}
          onFindSimilar={handleFindSimilar}
        />
      </main>
      <Toast toast={toast} />
    </>
  );
};

/** 4-B 비슷한 이미지 결과 (기능 2) — 똑같은 사진·비슷한 사진·결과 없음·검색 실패 */
const SimilarResultScreen = ({ jobId, mockRaw }: ResultScreenProps) => {
  const { data: job, isError } = useSimilarResult(jobId, mockRaw);
  const { toast, showToast } = useToast();
  const { share, sharing } = useShareLink('similar', jobId, showToast);
  const { startFeature, restartWith } = useStartFeature();
  const { photo } = useUserPhoto();

  if (isError) {
    return <BackToMain />;
  }
  if (!job) {
    return null;
  }
  // 아직 검색 중이면 진행 화면에서 이어서 처리합니다.
  if (job.state === 'in-progress') {
    return (
      <Navigate
        to={withMockQuery(getAnalyzingPath('similar', jobId), mockRaw)}
        replace
      />
    );
  }
  const { result } = job;

  const handleStart = async (feature: 'ai' | 'similar') => {
    if ((await startFeature(feature)) === 'failed') {
      showToast('error', USER_NOTICE.requestFailed);
    }
  };

  return (
    <>
      <main className={RESULT_MAIN_CLASS}>
        <SimilarResultView
          // 내가 올린 사진이 있으면 그 사진을, 없으면 서버가 내려준 이미지를 보여줍니다.
          result={{ ...result, imageUrl: photo?.previewUrl ?? result.imageUrl }}
          mode="owner"
          sharing={sharing}
          onShare={share}
          onRestart={() => restartWith('similar')}
          onCheckAi={() => handleStart('ai')}
          onRetrySearch={() => handleStart('similar')}
        />
      </main>
      <Toast toast={toast} />
    </>
  );
};

const ResultPage = () => {
  const { feature, analysisId } = useParams();
  const [searchParams] = useSearchParams();

  if (!isFeature(feature) || !analysisId) {
    return <Navigate to={paths.upload} replace />;
  }

  const mockRaw = searchParams.get(MOCK_QUERY_KEY);

  return feature === 'ai' ? (
    <AiResultScreen jobId={analysisId} mockRaw={mockRaw} />
  ) : (
    <SimilarResultScreen jobId={analysisId} mockRaw={mockRaw} />
  );
};

export default ResultPage;
