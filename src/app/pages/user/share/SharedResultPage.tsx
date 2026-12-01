import { useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { userQueryKeys } from '@shared/apis/user/queryKeys';
import { MOCK_QUERY_KEY } from '@shared/mocks/mockScenarios';
import { FEATURE_SHARE_TYPE, shareTypeToFeature } from '@shared/types/feature';
import NotFoundPage from '@pages/notFound/NotFoundPage';
import AiResultView from '@pages/user/result/components/AiResultView';
import SimilarResultView from '@pages/user/result/components/SimilarResultView';
import { useSharedResult } from '@pages/user/result/hooks/useResultQueries';
import { useStartFeature } from '@pages/user/result/hooks/useStartFeature';
import ShareMessageCard from '@pages/user/share/components/ShareMessageCard';
import SharedBanner from '@pages/user/share/components/SharedBanner';

const RESULT_MAIN_CLASS =
  'animate-fade-in mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-[24px] px-[24px] pt-[40px] pb-[80px] md:px-[60px] lg:px-[120px]';

/**
 * 5-A / 5-B 공유 결과 · S-a 만료된 링크 · S-b 없는 링크 (S-01 ~ S-04)
 * 읽기 전용 결과이며, 경로는 /user/share/:type/:jobId (type = analysis | search) 입니다.
 */
const SharedResultScreen = ({
  feature,
  jobId,
}: {
  feature: NonNullable<ReturnType<typeof shareTypeToFeature>>;
  jobId: string;
}) => {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data } = useSharedResult(
    feature,
    jobId,
    searchParams.get(MOCK_QUERY_KEY)
  );
  const { restartWith } = useStartFeature();

  if (!data) {
    return null;
  }

  // S-b 없는 링크 = 404 화면과 동일
  if (data.kind === 'not-found') {
    return <NotFoundPage />;
  }

  if (data.kind === 'expired') {
    return (
      <main className="flex flex-1 animate-fade-in items-center justify-center bg-gradient-to-b from-page-top via-page-mid via-60% to-page-bottom px-[16px] py-[40px]">
        <ShareMessageCard kind="expired" onStart={() => restartWith('ai')} />
      </main>
    );
  }

  // 공유 조회 응답에 만료 시각이 없으면, 같은 브라우저에서 만든 링크의 만료 시각을 쓰고 없으면 날짜를 숨깁니다.
  const expiresAt =
    data.expiresAt ??
    queryClient.getQueryData<string>(
      userQueryKeys.shareExpiry(FEATURE_SHARE_TYPE[feature], jobId)
    ) ??
    null;

  return (
    <main className={RESULT_MAIN_CLASS}>
      <SharedBanner expiresAt={expiresAt} />
      {data.kind === 'ai' ? (
        <AiResultView
          result={data.result}
          mode="shared"
          onRestart={() => restartWith('ai')}
        />
      ) : (
        <SimilarResultView
          result={data.result}
          mode="shared"
          onRestart={() => restartWith('similar')}
        />
      )}
    </main>
  );
};

const SharedResultPage = () => {
  const { type, jobId } = useParams();
  const feature = shareTypeToFeature(type);

  if (!feature || !jobId) {
    return <NotFoundPage />;
  }

  return (
    <SharedResultScreen
      key={`${type}-${jobId}`}
      feature={feature}
      jobId={jobId}
    />
  );
};

export default SharedResultPage;
