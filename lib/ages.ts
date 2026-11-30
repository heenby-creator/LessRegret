/**
 * 1탭 연령 필터.
 *
 * data/cards.json 의 `targetAge` 는 카드가 말을 거는 연령대를 다음 다섯 값으로만 쓴다.
 *   20대·30대 29장 · 30대·40대 27장 · 40대·50대 22장 · 50대·60대 7장 · 전 연령 15장
 * 그래서 필터 칩도 데이터에 적힌 다섯 값을 그대로 옮긴다(임의로 20대/30대처럼 쪼개면
 * 카드가 없는 칸이 생긴다). `전 연령` 카드는 어느 연령대에나 해당하므로 연령 칩을
 * 골랐을 때 함께 보여 준다 — 50·60대 이상처럼 카드가 적은 칸이 7장에서 22장으로 늘어난다.
 *
 * 마지막 칸만 화면 표기를 데이터 값보다 넓게 쓴다: 데이터는 `50대·60대`(7장)이지만
 * 칩과 카드 상세에는 70대 이상도 함께 아우르는 `50·60대 이상` / `50s–60s+` 로 보여 준다.
 */

export interface AgeSegment {
  /** GA4 filter_age 이벤트에 남기는 값 */
  key: string;
  ko: string;
  en: string;
  /** 이 칸에 들어가는 data/cards.json 의 targetAge 값 */
  targets: string[];
}

/** 카드 데이터가 쓰는 '모든 연령대' 값. */
export const AGE_EVERYONE = '전 연령';

/** 연령 필터 칩 — 화면에 나오는 순서. */
export const AGE_SEGMENTS: AgeSegment[] = [
  { key: '2030', ko: '20·30대', en: '20s–30s', targets: ['20대·30대'] },
  { key: '3040', ko: '30·40대', en: '30s–40s', targets: ['30대·40대'] },
  { key: '4050', ko: '40·50대', en: '40s–50s', targets: ['40대·50대'] },
  { key: '5060', ko: '50·60대 이상', en: '50s–60s+', targets: ['50대·60대'] },
];

/** 카드 데이터가 쓸 수 있는 targetAge 전체(검증용). */
export const KNOWN_TARGET_AGES: string[] = [
  ...AGE_SEGMENTS.flatMap((segment) => segment.targets),
  AGE_EVERYONE,
];

export const AGE_ALL = 'all';

/** 카드 한 장이 연령 필터(key)에 걸리는지. key 가 'all' 이면 모두 통과. */
export function matchesAge(targetAge: string | undefined, key: string): boolean {
  if (!key || key === AGE_ALL) return true;
  const segment = AGE_SEGMENTS.find((s) => s.key === key);
  if (!segment) return true;
  const value = (targetAge ?? '').trim();
  return value === AGE_EVERYONE || segment.targets.includes(value);
}

/** 연령 필터 칩 이름. */
export function ageFilterLabel(key: string, lang: string): string {
  if (key === AGE_ALL) return lang === 'ko' ? '전체' : 'All';
  const segment = AGE_SEGMENTS.find((s) => s.key === key);
  if (!segment) return key;
  return lang === 'ko' ? segment.ko : segment.en;
}

/** 카드 데이터의 targetAge 값을 화면에 쓰는 이름으로. (카드 상세의 연령 표기) */
export function targetAgeLabel(targetAge: string, lang: string): string {
  const value = (targetAge ?? '').trim();
  if (value === AGE_EVERYONE) return lang === 'ko' ? '전 연령' : 'All ages';
  const segment = AGE_SEGMENTS.find((s) => s.targets.includes(value));
  if (segment) return lang === 'ko' ? segment.ko : segment.en;
  return value;
}
