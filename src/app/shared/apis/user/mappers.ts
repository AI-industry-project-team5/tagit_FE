import type {
  AnalysisResultDataDto,
  EditStatusDto,
  HoldReasonDto,
  MatchDto,
  OcrStatusDto,
  RiskLevelDto,
  SearchResultDataDto,
} from '@shared/apis/types/userApi';
import type { HoldReason, Verdict } from '@shared/types/analysis';
import type {
  AiCheckResult,
  MatchItem,
  MetadataInfo,
  OcrStatus,
  SimilarSearchResult,
} from '@shared/types/userResult';

/**
 * API DTO → 화면용 뷰 모델 변환
 * 화면 컴포넌트는 DTO 를 직접 알지 못하고, 이 파일에서만 서버 응답 형태를 다룹니다.
 */

const VERDICT_BY_RISK: Record<RiskLevelDto, Verdict> = {
  LOW: 'safe',
  MEDIUM: 'suspicious',
  HIGH: 'danger',
  HOLD: 'hold',
};

const HOLD_REASON_BY_DTO: Record<HoldReasonDto, HoldReason> = {
  NO_MEMO: 'memo_not_found',
  LOW_QUALITY: 'low_quality',
};

const OCR_STATUS_BY_DTO: Record<OcrStatusDto, OcrStatus> = {
  COMPLETED: 'COMPLETED',
  NO_TEXT: 'NO_TEXT',
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
};

/** 편집 기록이 발견됐을 때 메타데이터 카드에 표시하는 문구 (R-13) */
const EDITED_LABEL = 'AI 이미지 편집 도구 기록 발견';

/** "2026-11-13 22:50 분석" → "2026.11.13 22:50 분석" (Figma 표기에 맞춤) */
export const toDotDate = (value: string) =>
  value.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$1.$2.$3');

/** 0~1 확률 → 0~100 퍼센트 (범위를 벗어난 값은 보정) */
export const toPercent = (probability: number) =>
  Math.min(100, Math.max(0, probability * 100));

/** 링크에서 도메인만 추출 (출처가 없을 때 대체 표시용) */
export const getHostname = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
};

const mapMetadata = (dto: AnalysisResultDataDto['metadata']): MetadataInfo => {
  const device = dto.device;
  const capturedAt = dto.capturedAt ? toDotDate(dto.capturedAt) : null;
  const status: Record<EditStatusDto, MetadataInfo['status']> = {
    EDITED: 'edited',
    NOT_EDITED: 'clean',
    // 편집 여부를 알 수 없고 촬영 정보도 없으면 "정보 없음", 촬영 정보가 있으면 편집 기록만 없는 것으로 표시
    UNKNOWN: device || capturedAt ? 'clean' : 'missing',
  };

  return {
    status: status[dto.editStatus],
    device,
    capturedAt,
    editor: dto.editStatus === 'EDITED' ? EDITED_LABEL : null,
  };
};

export const mapAnalysisResult = (
  jobId: string,
  dto: AnalysisResultDataDto
): AiCheckResult => {
  const verdict = VERDICT_BY_RISK[dto.result.riskLevel];
  const isHold = verdict === 'hold';

  return {
    analysisId: jobId,
    completedAtLabel: toDotDate(dto.completedAt),
    imageUrl: dto.originalImageUrl,
    verdict,
    holdReason: isHold
      ? HOLD_REASON_BY_DTO[dto.result.reason ?? 'NO_MEMO']
      : null,
    suspicionPercent:
      !isHold && dto.result.probability !== null
        ? toPercent(dto.result.probability)
        : null,
    memoBox: isHold ? null : dto.boundingBox,
    ocrText: isHold ? null : dto.ocrText,
    ocrStatus: OCR_STATUS_BY_DTO[dto.ocrStatus],
    heatmapUrl: isHold ? null : dto.result.overlayImageUrl,
    metadata: mapMetadata(dto.metadata),
  };
};

const mapMatch = (
  kind: 'exact' | 'visual',
  dto: MatchDto,
  index: number
): MatchItem => ({
  id: `${kind}-${index}`,
  thumbnailUrl: dto.thumbnailUrl,
  title: dto.pageTitle,
  source: dto.source,
  postedAt: null,
  link: dto.pageUrl,
});

export const mapSearchResult = (
  jobId: string,
  dto: SearchResultDataDto
): SimilarSearchResult => {
  const exactMatches = dto.exactMatches.map((item, index) =>
    mapMatch('exact', item, index)
  );
  const visualMatches = dto.visualMatches.map((item, index) =>
    mapMatch('visual', item, index)
  );

  return {
    searchId: jobId,
    completedAtLabel: toDotDate(dto.completedAt),
    imageUrl: dto.imageUrl,
    status: exactMatches.length + visualMatches.length === 0 ? 'none' : 'found',
    exactMatches,
    visualMatches,
  };
};

/** 검색 실패(M-07) 화면용 결과 — 서버가 결과를 주지 못한 경우 클라이언트에서 만듭니다. */
export const createFailedSearchResult = (
  jobId: string,
  imageUrl: string
): SimilarSearchResult => ({
  searchId: jobId,
  completedAtLabel: '',
  imageUrl,
  status: 'failed',
  exactMatches: [],
  visualMatches: [],
});
