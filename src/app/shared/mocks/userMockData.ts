import photoUrl from '@shared/assets/mock/photo.svg';
import photoNoMemoUrl from '@shared/assets/mock/photo-no-memo.svg';
import photoBlurryUrl from '@shared/assets/mock/photo-blurry.svg';
import heatmapOverlayUrl from '@shared/assets/mock/heatmap-overlay.svg';
import type {
  AnalysisResultDataDto,
  MatchDto,
  MetadataDto,
  SearchResultDataDto,
} from '@shared/apis/types/userApi';
import type { AiScenario, SimilarScenario } from '@shared/mocks/mockScenarios';

/**
 * 사용자 화면 확인용 Mock 데이터 — 서버 명세(DTO)와 같은 형태로 만듭니다.
 * 화면에서는 mockGateway → mappers 를 거쳐 사용하므로, 실제 API 연동 시에도 같은 변환이 적용됩니다.
 */

export const MOCK_PHOTO_URL = photoUrl;

// v2 명세: completedAt 은 UTC ISO (한국 시간으로 2026.11.20 14:32 / 2026.11.22 14:40)
const AI_COMPLETED_AT = '2026-11-20T05:32:00Z';
const SEARCH_COMPLETED_AT = '2026-11-22T05:40:00Z';

/** Figma 4-A 바운딩 박스 위치 (이미지 크기 대비 0~1) */
const BOUNDING_BOX = { left: 0.515, top: 0.428, width: 0.332, height: 0.424 };

const OCR_TEXT = '중고왕123\n11.20';

const METADATA_EDITED: MetadataDto = {
  device: null,
  capturedAt: null,
  editStatus: 'EDITED',
};

const METADATA_NONE: MetadataDto = {
  device: null,
  capturedAt: null,
  editStatus: 'NO_METADATA',
};

const METADATA_CLEAN: MetadataDto = {
  device: 'Galaxy S24',
  capturedAt: '2026-11-20 13:58',
  editStatus: 'NOT_EDITED',
};

const baseAnalysis = (): AnalysisResultDataDto => ({
  completedAt: AI_COMPLETED_AT,
  originalImageUrl: photoUrl,
  metadata: METADATA_EDITED,
  boundingBox: BOUNDING_BOX,
  ocrText: OCR_TEXT,
  result: {
    riskLevel: 'HIGH',
    probability: 0.87,
    overlayImageUrl: heatmapOverlayUrl,
    reason: null,
  },
  ocrStatus: 'COMPLETED',
});

const holdAnalysis = (
  imageUrl: string,
  reason: 'NO_MEMO' | 'LOW_QUALITY'
): AnalysisResultDataDto => ({
  completedAt: AI_COMPLETED_AT,
  originalImageUrl: imageUrl,
  metadata: METADATA_EDITED,
  boundingBox: null,
  ocrText: null,
  result: {
    riskLevel: 'HOLD',
    probability: null,
    overlayImageUrl: null,
    reason,
  },
  ocrStatus: 'SKIPPED',
});

export const getAnalysisMockData = (
  scenario: AiScenario
): AnalysisResultDataDto => {
  const base = baseAnalysis();

  switch (scenario) {
    case 'suspicious':
      return {
        ...base,
        metadata: METADATA_NONE,
        result: { ...base.result, riskLevel: 'MEDIUM', probability: 0.54 },
      };
    case 'safe':
      return {
        ...base,
        metadata: METADATA_CLEAN,
        result: { ...base.result, riskLevel: 'LOW', probability: 0.12 },
      };
    case 'hold-memo':
      return holdAnalysis(photoNoMemoUrl, 'NO_MEMO');
    case 'hold-quality':
      return holdAnalysis(photoBlurryUrl, 'LOW_QUALITY');
    case 'ocr-fail':
      return { ...base, ocrText: null, ocrStatus: 'FAILED' };
    case 'heatmap-fail':
      return { ...base, result: { ...base.result, overlayImageUrl: null } };
    case 'danger':
      return base;
  }
};

const EXACT_MATCHES: MatchDto[] = [
  {
    pageUrl: 'https://example.com/',
    pageTitle: '아이폰 15 프로 256GB 팝니다 (박스 풀구성)',
    source: 'example-market.com',
    thumbnailUrl: null,
  },
  {
    pageUrl: 'https://example.com/',
    pageTitle: '아이폰15프로 판매합니다',
    source: 'example-community.net',
    thumbnailUrl: null,
  },
];

const VISUAL_MATCHES: MatchDto[] = [
  'example-blog.com',
  'example-shop.kr',
  'example-sns.com',
].map((source) => ({
  pageUrl: 'https://example.com/',
  pageTitle: null,
  source,
  thumbnailUrl: null,
}));

export const getSearchMockData = (
  scenario: SimilarScenario
): SearchResultDataDto => {
  const exactMatches = scenario === 'similar-only' ? [] : EXACT_MATCHES;
  const visualMatches = scenario === 'none' ? [] : VISUAL_MATCHES;
  const exact = scenario === 'none' ? [] : exactMatches;

  return {
    completedAt: SEARCH_COMPLETED_AT,
    imageUrl: photoUrl,
    exactMatchesCount: exact.length,
    visualMatchesCount: visualMatches.length,
    exactMatches: exact,
    visualMatches,
  };
};
