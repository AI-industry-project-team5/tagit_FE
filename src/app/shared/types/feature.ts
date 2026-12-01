/**
 * 사용자 기능 구분
 * - ai: 기능 1 · AI 합성 의심도 확인
 * - similar: 기능 2 · 비슷한 이미지 찾기
 * 두 기능은 독립적이며 URL(feature 파라미터)로 구분합니다.
 */
export const FEATURES = ['ai', 'similar'] as const;

export type Feature = (typeof FEATURES)[number];

export const isFeature = (value: string | undefined): value is Feature =>
  FEATURES.some((feature) => feature === value);

/** 기능 ↔ 공유 API 경로(type) 대응: ai = analysis, similar = search */
export const FEATURE_SHARE_TYPE = {
  ai: 'analysis',
  similar: 'search',
} as const satisfies Record<Feature, string>;

export type ShareTypeOf<F extends Feature> = (typeof FEATURE_SHARE_TYPE)[F];

export const shareTypeToFeature = (type: string | undefined): Feature | null =>
  type === 'analysis' ? 'ai' : type === 'search' ? 'similar' : null;
