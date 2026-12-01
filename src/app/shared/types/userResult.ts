import type { BoundingBox, HoldReason, Verdict } from '@shared/types/analysis';

/**
 * 사용자 결과 화면용 뷰 모델
 * - 화면(컴포넌트)이 필요로 하는 값만 정의한 것으로, 백엔드 응답 스키마가 아닙니다.
 * - API 명세가 확정되면 응답을 이 형태로 변환하는 매핑 함수를 추가합니다.
 */

/** 메타데이터 판정 (기능 1 보조 단서, 점수에 반영하지 않음) */
export type MetadataStatus = 'clean' | 'edited' | 'missing';

export interface MetadataInfo {
  status: MetadataStatus;
  /** 촬영 기기 (없으면 null) */
  device: string | null;
  /** 촬영 일시 표시 문자열 (없으면 null) */
  capturedAt: string | null;
  /** 편집 프로그램·AI 도구 기록 (없으면 null) */
  editor: string | null;
}

/** 기능 1 · AI 합성 의심도 결과 */
export interface AiCheckResult {
  analysisId: string;
  /** 서버가 내려준 분석 시각 표시 문자열 (예: "2026.11.20 14:32 분석") */
  completedAtLabel: string;
  imageUrl: string;
  verdict: Verdict;
  /** 판단 보류 사유 (verdict 가 'hold' 일 때) */
  holdReason: HoldReason | null;
  /** AI 합성 의심 확률 0~100 (판단 보류 시 null) */
  suspicionPercent: number | null;
  /** 메모 영역 (이미지 크기 대비 0~1 비율, 미탐지 시 null) */
  memoBox: BoundingBox | null;
  /** OCR 텍스트 (인식 실패 시 null) */
  ocrText: string | null;
  /** OCR 상태 (COMPLETED / NO_TEXT / FAILED / SKIPPED) */
  ocrStatus: OcrStatus;
  /** 히트맵 이미지 (생성 실패 시 null) */
  heatmapUrl: string | null;
  metadata: MetadataInfo;
}

export type OcrStatus = 'COMPLETED' | 'NO_TEXT' | 'FAILED' | 'SKIPPED';

/** 기능 2 · 검색 결과 상태 */
export type SimilarSearchStatus = 'found' | 'none' | 'failed';

export interface MatchItem {
  id: string;
  /** 미리보기 이미지 (없으면 회색 자리 표시) */
  thumbnailUrl: string | null;
  /** 게시글 제목 (없으면 출처로 대체 표시) */
  title: string | null;
  /** 출처 (사이트명, 없으면 링크의 도메인으로 대체 표시) */
  source: string | null;
  /** 게시일 표시 문자열 (API 에는 없는 값, 있을 때만 표시) */
  postedAt: string | null;
  /** 외부 게시글 주소 */
  link: string;
}

/** 기능 2 · 비슷한 이미지 찾기 결과 */
export interface SimilarSearchResult {
  searchId: string;
  /** 서버가 내려준 검색 시각 표시 문자열 (예: "2026.11.22 14:40 검색") */
  completedAtLabel: string;
  imageUrl: string;
  status: SimilarSearchStatus;
  /** exact matches — 똑같은 사진 */
  exactMatches: MatchItem[];
  /** visual matches — 비슷한 사진 */
  visualMatches: MatchItem[];
}

/** 분석 재조회 결과 (진행 중이면 스트림에 다시 연결) */
export type AnalysisJobState =
  | { state: 'completed'; result: AiCheckResult }
  | { state: 'in-progress' }
  | { state: 'failed'; errorCode: string | null };

/** 검색 재조회 결과 (failed 는 "검색 실패" 화면에 쓸 결과를 함께 담습니다) */
export type SearchJobState =
  | { state: 'completed'; result: SimilarSearchResult }
  | { state: 'in-progress' }
  | { state: 'failed'; result: SimilarSearchResult };

/** 공유된 결과 조회 결과 (410 → expired, 그 외 조회 실패 → not-found) */
export type SharedResultView =
  | { kind: 'ai'; result: AiCheckResult; expiresAt: string | null }
  | { kind: 'similar'; result: SimilarSearchResult; expiresAt: string | null }
  | { kind: 'expired' }
  | { kind: 'not-found' };
