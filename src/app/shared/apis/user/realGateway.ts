import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import axiosInstance from '@shared/apis/config/axiosInstance';
import { API_ENDPOINT } from '@shared/apis/constants/apiEndpoints';
import { toApiError } from '@shared/apis/user/apiError';
import type { JobStreamHandlers, UserGateway } from '@shared/apis/user/types';
import type {
  AnalysisEventDto,
  AnalysisResultDataDto,
  CompletedEventDto,
  CreateJobResponseDto,
  CreateShareResponseDto,
  FailedEventDto,
  ProgressEventDto,
  SearchEventDto,
  SearchResultDataDto,
  SharedResponseDto,
} from '@shared/apis/types/userApi';

const ENDPOINT = API_ENDPOINT.USER;

/**
 * 서버가 min replica 0 이라 첫 요청이 콜드스타트로 수십 초(실측 약 34초) 걸릴 수 있어
 * 타임아웃을 넉넉하게 잡습니다. (업로드 POST 는 자동 재시도하지 않습니다.)
 */
const REQUEST_TIMEOUT_MS = 120_000;

const requestConfig: AxiosRequestConfig = { timeout: REQUEST_TIMEOUT_MS };

/** axios 호출을 감싸 에러를 ApiError 로 통일합니다. */
const request = async <T>(call: Promise<AxiosResponse<T>>) => {
  try {
    return (await call).data;
  } catch (error) {
    throw toApiError(error);
  }
};

type StreamEvent<Data> =
  ProgressEventDto | CompletedEventDto<string, Data> | FailedEventDto;

/**
 * 서버가 보내는 SSE 이벤트 이름 (실측: progress / completed / failed)
 * 이름이 붙은 이벤트는 onmessage 로 오지 않으므로 이름별로 따로 수신하고,
 * 이름 없는 기본 이벤트도 함께 받습니다. 분기는 이벤트 이름이 아니라 data 의 status 로 합니다.
 */
const STREAM_EVENT_NAMES = ['progress', 'completed', 'failed'] as const;

/**
 * SSE 구독 (EventSource)
 * - COMPLETED / FAILED 를 받으면 직접 연결을 닫습니다. (서버가 끊으면 자동 재연결되므로)
 * - 완료 판정은 step 이 아니라 status + data 로 합니다.
 * - 이미 끝난 작업에 연결하면 서버가 이벤트를 다시 보내고 종료합니다. (실측)
 */
const openStream = <Data>(path: string, handlers: JobStreamHandlers<Data>) => {
  const source = new EventSource(
    `${import.meta.env.VITE_API_BASE_URL ?? ''}${path}`
  );
  let closed = false;

  const close = () => {
    closed = true;
    source.close();
  };

  const handleEvent = (event: Event) => {
    if (closed) {
      return;
    }

    let payload: StreamEvent<Data>;
    try {
      payload = JSON.parse((event as MessageEvent<string>).data);
    } catch {
      return;
    }

    if (payload.status === 'IN_PROGRESS') {
      handlers.onProgress(payload.step);
    } else if (payload.status === 'COMPLETED') {
      close();
      handlers.onCompleted(payload.data);
    } else if (payload.status === 'FAILED') {
      close();
      handlers.onFailed(payload.error_code ?? null);
    }
  };

  source.onmessage = handleEvent;
  STREAM_EVENT_NAMES.forEach((name) =>
    source.addEventListener(name, handleEvent)
  );

  source.onerror = () => {
    if (closed) {
      return;
    }
    close();
    handlers.onConnectionLost();
  };

  return close;
};

export const realGateway: UserGateway = {
  async createJob(feature, file) {
    const form = new FormData();
    form.append('image', file);

    const data = await request(
      axiosInstance.post<CreateJobResponseDto>(
        feature === 'ai'
          ? ENDPOINT.CREATE_ANALYSIS_JOB
          : ENDPOINT.CREATE_SEARCH_JOB,
        form,
        {
          ...requestConfig,
          headers: { 'Content-Type': 'multipart/form-data' },
        }
      )
    );

    return { jobId: data.jobId };
  },

  subscribeAnalysis: (jobId, handlers) =>
    openStream<AnalysisResultDataDto>(
      ENDPOINT.ANALYSIS_STREAM(jobId),
      handlers
    ),

  subscribeSearch: (jobId, handlers) =>
    openStream<SearchResultDataDto>(ENDPOINT.SEARCH_STREAM(jobId), handlers),

  getAnalysisResult: (jobId) =>
    request(
      axiosInstance.get<AnalysisEventDto>(
        ENDPOINT.ANALYSIS_RESULT(jobId),
        requestConfig
      )
    ),

  getSearchResult: (jobId) =>
    request(
      axiosInstance.get<SearchEventDto>(
        ENDPOINT.SEARCH_RESULT(jobId),
        requestConfig
      )
    ),

  async warmUp() {
    await axiosInstance.get(ENDPOINT.HEALTH, requestConfig);
  },

  async createShare(feature, jobId) {
    const response = await request(
      axiosInstance.post<CreateShareResponseDto>(
        feature === 'ai'
          ? ENDPOINT.CREATE_ANALYSIS_SHARE
          : ENDPOINT.CREATE_SEARCH_SHARE,
        { jobId },
        requestConfig
      )
    );

    return response.data;
  },

  getSharedAnalysis: (jobId) =>
    request(
      axiosInstance.get<SharedResponseDto<AnalysisResultDataDto>>(
        ENDPOINT.ANALYSIS_SHARE(jobId),
        requestConfig
      )
    ),

  getSharedSearch: (jobId) =>
    request(
      axiosInstance.get<SharedResponseDto<SearchResultDataDto>>(
        ENDPOINT.SEARCH_SHARE(jobId),
        requestConfig
      )
    ),
};
