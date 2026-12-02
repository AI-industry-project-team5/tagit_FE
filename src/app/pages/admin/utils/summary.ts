const roundTo1 = (value: number) => Math.round(value * 10) / 10;

/**
 * 두 분류 기준 집계 (대시보드·이미지 목록 공통)
 * 서버의 total_count 에는 판단 보류(HOLD) 사진도 포함되지만 화면에는 두 분류만 보여주므로,
 * 총 사진 = AI 생성·합성 의심 + 실제 촬영 추정으로 다시 계산하고 비율도 그 합 기준으로 맞춥니다.
 * 두 비율의 합이 항상 100% 가 되도록 실제 촬영 비율은 나머지로 계산합니다.
 */
export const getClassifiedSummary = (aiCount: number, realCount: number) => {
  const totalCount = aiCount + realCount;
  if (totalCount === 0) {
    return { totalCount: 0, aiRatio: 0, realRatio: 0 };
  }

  const aiRatio = roundTo1((aiCount / totalCount) * 100);
  return { totalCount, aiRatio, realRatio: roundTo1(100 - aiRatio) };
};
