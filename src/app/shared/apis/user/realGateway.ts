import type { AxiosResponse } from 'axios';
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
  SearchResultDataDto,
  SharedResponseDto,
} from '@shared/apis/types/userApi';

const ENDPOINT = API_ENDPOINT.USER;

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
 * SSE 구독 (EventSource)
 * - COMPLETED / FAILED 를 받으면 직접 연결을 닫습니다. (닫지 않으면 자동 재연결됨)
 * - 완료 판정은 step 이 아니라 status + data 로 합니다.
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

  source.onmessage = (event: MessageEvent<string>) => {
    let payload: StreamEvent<Data>;
    try {
      payload = JSON.parse(event.data) as StreamEvent<Data>;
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
        { headers: { 'Content-Type': 'multipart/form-data' } }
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
      axiosInstance.get<AnalysisEventDto>(ENDPOINT.ANALYSIS_RESULT(jobId))
    ),

  async createShare(feature, jobId) {
    const response = await request(
      axiosInstance.post<CreateShareResponseDto>(
        feature === 'ai'
          ? ENDPOINT.CREATE_ANALYSIS_SHARE
          : ENDPOINT.CREATE_SEARCH_SHARE,
        { jobId }
      )
    );

    return response.data;
  },

  getSharedAnalysis: (jobId) =>
    request(
      axiosInstance.get<SharedResponseDto<AnalysisResultDataDto>>(
        ENDPOINT.ANALYSIS_SHARE(jobId)
      )
    ),

  getSharedSearch: (jobId) =>
    request(
      axiosInstance.get<SharedResponseDto<SearchResultDataDto>>(
        ENDPOINT.SEARCH_SHARE(jobId)
      )
    ),
};
