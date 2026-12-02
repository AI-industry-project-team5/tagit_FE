import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { userQueryKeys } from '@shared/apis/user/queryKeys';
import {
  createFailedSearchResult,
  mapAnalysisResult,
  mapSearchResult,
} from '@shared/apis/user/mappers';
import type { Unsubscribe } from '@shared/apis/user/types';
import { USE_MOCK, userApi } from '@shared/apis/user/userApi';
import { useUserPhoto } from '@shared/hooks/useUserPhoto';
import { getSlowAfterMs } from '@shared/mocks/mockScenarios';
import { MOCK_PHOTO_URL } from '@shared/mocks/userMockData';
import type { Feature } from '@shared/types/feature';
import type {
  AnalysisJobState,
  SearchJobState,
} from '@shared/types/userResult';

const STAGE_COUNT = 3;
/** 스트림이 끊겼을 때 재조회 후 다시 연결하는 최대 횟수 */
const MAX_RECONNECTS = 3;

/** 서버 step → 화면 진행 단계(0~2) */
const STAGE_BY_STEP: Record<string, number> = {
  DETECTION: 0,
  OCR: 1,
  CLASSIFICATION: 2,
  FETCH: 0,
  SEARCH: 1,
  SELECTION: 2,
};

interface UseJobProgressOptions {
  feature: Feature;
  jobId: string;
  /** Mock 시나리오 값 (쿼리 키 구분용, 실제 API 에서는 null) */
  mockRaw: string | null;
  /** 완료되어 결과가 캐시에 저장되면 호출 (결과 화면으로 이동) */
  onCompleted: () => void;
}

/**
 * 분석(검색) 진행 상태 구독 (A-01 ~ A-05)
 * - SSE 로 진행 단계를 받고, 완료되면 결과를 React Query 캐시에 저장해 결과 화면이 바로 사용합니다.
 * - 스트림이 끊기면 재조회로 복구합니다. (분석·검색 공통)
 * - 분석: 실패하면 failed 가 됩니다. (A-04)
 * - 검색: 실패하면 "검색 실패" 결과를 저장하고 결과 화면(4-B-b)으로 이동합니다. (M-07)
 * - stage: 0~2 진행 중인 단계, 3 은 모두 완료 / slow: 응답 지연(A-03) / failed: 분석 오류
 */
export const useJobProgress = ({
  feature,
  jobId,
  mockRaw,
  onCompleted,
}: UseJobProgressOptions) => {
  const queryClient = useQueryClient();
  const { photo } = useUserPhoto();
  const [stage, setStage] = useState(0);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);

  const completedRef = useRef(onCompleted);
  const photoUrlRef = useRef<string | null>(null);

  useEffect(() => {
    completedRef.current = onCompleted;
    photoUrlRef.current = photo?.previewUrl ?? null;
  });

  useEffect(() => {
    let active = true;
    let unsubscribe: Unsubscribe | null = null;
    let reconnects = 0;

    const slowTimer = setTimeout(() => setSlow(true), getSlowAfterMs(USE_MOCK));

    const finish = () => {
      if (!active) return;
      setStage(STAGE_COUNT);
      completedRef.current();
    };

    const onProgress = (step: string) => {
      if (active) {
        setStage(STAGE_BY_STEP[step] ?? 0);
      }
    };

    const saveAnalysis = (state: AnalysisJobState) => {
      queryClient.setQueryData(userQueryKeys.aiResult(jobId, mockRaw), state);
    };

    const saveSearch = (state: SearchJobState) => {
      queryClient.setQueryData(
        userQueryKeys.similarResult(jobId, mockRaw),
        state
      );
    };

    const searchImageUrl = () =>
      photoUrlRef.current ?? (USE_MOCK ? MOCK_PHOTO_URL : '');

    const failSearch = () => {
      saveSearch({
        state: 'failed',
        result: createFailedSearchResult(jobId, searchImageUrl()),
      });
      finish();
    };

    /** 스트림이 끊기면 결과를 재조회해서 복구합니다. (끝난 작업은 바로 결과를 돌려줌) */
    const recoverAnalysis = async () => {
      try {
        const state = await userApi.getAnalysisResult(jobId);
        if (!active) return;

        if (state.state === 'completed') {
          saveAnalysis(state);
          finish();
        } else if (
          state.state === 'in-progress' &&
          reconnects < MAX_RECONNECTS
        ) {
          reconnects += 1;
          subscribeAnalysis();
        } else {
          setFailed(true);
        }
      } catch {
        if (active) setFailed(true);
      }
    };

    const recoverSearch = async () => {
      try {
        const state = await userApi.getSearchResult(jobId);
        if (!active) return;

        if (state.state === 'completed') {
          saveSearch(state);
          finish();
        } else if (
          state.state === 'in-progress' &&
          reconnects < MAX_RECONNECTS
        ) {
          reconnects += 1;
          subscribeSearch();
        } else {
          failSearch();
        }
      } catch {
        if (active) failSearch();
      }
    };

    function subscribeAnalysis() {
      unsubscribe = userApi.subscribeAnalysis(jobId, {
        onProgress,
        onCompleted: (data) => {
          saveAnalysis({
            state: 'completed',
            result: mapAnalysisResult(jobId, data),
          });
          finish();
        },
        onFailed: () => {
          if (active) setFailed(true);
        },
        onConnectionLost: recoverAnalysis,
      });
    }

    function subscribeSearch() {
      unsubscribe = userApi.subscribeSearch(jobId, {
        onProgress,
        onCompleted: (data) => {
          saveSearch({
            state: 'completed',
            result: mapSearchResult(jobId, data),
          });
          finish();
        },
        onFailed: failSearch,
        onConnectionLost: recoverSearch,
      });
    }

    if (feature === 'ai') {
      subscribeAnalysis();
    } else {
      subscribeSearch();
    }

    return () => {
      active = false;
      clearTimeout(slowTimer);
      unsubscribe?.();
    };
  }, [feature, jobId, mockRaw, queryClient]);

  return { stage, slow, failed };
};
