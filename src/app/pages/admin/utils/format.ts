/** 3927 → "3,927" */
export const formatCount = (count: number) => count.toLocaleString('ko-KR');

/** 서버 비율(이미 %) 15.6 → "15.6%" (소수점 첫째 자리) */
export const formatPercent = (percent: number) => `${percent.toFixed(1)}%`;

/** 점수 0~1 → "89.2%" (소수점 첫째 자리) */
export const formatRatio = (ratio: number) => `${(ratio * 100).toFixed(1)}%`;

/** AI 확률 0~1 → 정수 % (판단 불가면 null) */
export const toPercent = (probability: number | null) =>
  probability === null ? null : Math.round(probability * 100);

/** 3921 → "A-3921" */
export const formatAnalysisId = (id: number) => `A-${id}`;

const DATE_TIME_FORMAT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** UTC ISO 시각 → 한국 시간 "11.20 14:10" */
export const formatDateTime = (iso: string) => {
  const parts = Object.fromEntries(
    DATE_TIME_FORMAT.formatToParts(new Date(iso)).map(({ type, value }) => [
      type,
      value,
    ])
  );
  return `${parts.month}.${parts.day} ${parts.hour}:${parts.minute}`;
};

/**
 * 촬영 일시 → "2026.11.17 22:20"
 * 명세서 형식("2026-11-12 14:30")과 실제 응답의 EXIF 형식("2026:11:17 22:20:49")을 모두 받습니다.
 * 사진에 기록된 촬영 시각이라 시간대 변환 없이 표기만 바꾸고, 모르는 형식은 그대로 둡니다.
 */
export const formatCapturedAt = (value: string) => {
  const match = /^(\d{4})[-:.](\d{2})[-:.](\d{2})[ T](\d{2}):(\d{2})/.exec(
    value
  );
  return match
    ? `${match[1]}.${match[2]}.${match[3]} ${match[4]}:${match[5]}`
    : value;
};

/**
 * 서버 분석 완료 시각 → ISO 8601 (UTC)
 * 명세서는 ISO("2026-11-29T08:24:05Z")지만 상세 API 는 현재
 * "2026-12-02 01:21 분석"(UTC, 초 없음)으로 내려줘서 둘 다 받습니다.
 */
export const toIsoDateTime = (value: string) => {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/.exec(value);
  return match ? `${match[1]}T${match[2]}:00Z` : value;
};
