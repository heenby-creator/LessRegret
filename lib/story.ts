/**
 * 3단계 '큐레이션 사연 제보함' 의 공용 규칙.
 *
 * 서버(API 라우트)와 클라이언트(제보 폼)가 같은 검증·정리 규칙을 쓰도록 한 곳에 둔다.
 * (이 파일은 DB·Node 전용 모듈을 import 하지 않는다 — 클라이언트 번들에도 들어간다)
 */
import { CATEGORIES, type CategorySlug } from './categories';

/** 사연 본문 (앞뒤 공백 제거 후, 코드포인트 기준) */
export const STORY_MIN_LENGTH = 15;
export const STORY_MAX_LENGTH = 500;

/** '그때로 돌아간다면 / 해주고 싶은 한 마디' — 선택 */
export const STORY_TAKEAWAY_MAX_LENGTH = 120;

/** '연락처 또는 닉네임' — 선택. 공개되지 않고 채택 안내에만 쓴다. */
export const STORY_CONTACT_MAX_LENGTH = 100;

/** 같은 IP 의 제보 도배를 막는 최소 장치 (10분에 3건) */
export const STORY_RATE_LIMIT = 3;
export const STORY_RATE_WINDOW_MS = 10 * 60 * 1000;

/** 주제 칩 — data/cards.json·카드 덱과 같은 6대 카테고리 키를 그대로 쓴다. */
export const STORY_CATEGORY_SLUGS: CategorySlug[] = CATEGORIES.map((c) => c.slug);

/**
 * 당시 연령대 칩 — 값(value)은 DB 에 그대로 들어가는 표기다.
 * `story_submissions.age_group` 은 아래 다섯 값 중 하나만 받는다.
 * 영문 화면은 같은 값을 영문 라벨로만 보여 준다(저장 값은 언어와 무관하게 하나).
 */
export interface StoryAgeGroup {
  value: string;
  ko: string;
  en: string;
}

export const STORY_AGE_GROUPS: StoryAgeGroup[] = [
  { value: '20·30대', ko: '20·30대', en: '20s–30s' },
  { value: '30·40대', ko: '30·40대', en: '30s–40s' },
  { value: '40·50대', ko: '40·50대', en: '40s–50s' },
  { value: '50·60대 이상', ko: '50·60대 이상', en: '50s–60s+' },
  { value: '전 연령', ko: '전 연령', en: 'All ages' },
];

export const STORY_AGE_VALUES: string[] = STORY_AGE_GROUPS.map((g) => g.value);

/** 저장 상태 — 채택 전에는 모두 pending. (검수 후 featured / archived 로 바꾼다) */
export const STORY_STATUS_PENDING = 'pending';

export type SubmissionErrorCode =
  | 'invalid_category'
  | 'invalid_age'
  | 'story_empty'
  | 'story_too_short'
  | 'story_too_long'
  | 'story_link'
  | 'takeaway_too_long'
  | 'takeaway_link'
  | 'contact_too_long'
  | 'contact_link'
  | 'consent_required';

export type SubmissionField = 'category' | 'ageGroup' | 'story' | 'takeaway' | 'contact' | 'consent';

export interface StorySubmissionValue {
  lang: 'ko' | 'en';
  category: string;
  ageGroup: string;
  story: string;
  takeaway: string;
  contact: string;
}

export type ParsedSubmission =
  | { ok: true; value: StorySubmissionValue }
  | { ok: false; code: SubmissionErrorCode; field: SubmissionField };

/**
 * 링크·이메일 스팸 판별. 한 줄 다짐(lib/interactions.ts)과 같은 취지의 패턴이다.
 * 제보 본문·한 마디에는 쓰고, '연락처'에는 쓰지 않는다 — 연락처는 이메일이 정상 입력이다.
 */
const URL_LIKE =
  /(https?:\/\/|www\.|\.(com|net|org|kr|io|ly|me|xyz|ru|cn|link|shop)\b|@[a-z0-9-]+\.[a-z]{2,})/i;

/** 연락처에도 허용하지 않는 것 — 실제 주소로 이어지는 스킴만 막는다. */
const SCHEME_LIKE = /(https?:\/\/|www\.)/i;

/**
 * 본문 정리.
 * - `<` `>` 는 지운다. 저장·렌더 어디에서도 태그로 해석될 여지를 남기지 않는다.
 *   (`&` `"` `'` 는 그대로 둔다. React 가 렌더에서 자동 이스케이프하므로
 *    여기서 미리 `&amp;` 로 바꾸면 화면에 그 글자가 그대로 보인다)
 * - 제어문자는 지우고, 문단 나눔(줄바꿈)은 살린다.
 * - 빈 줄은 최대 한 줄까지만, 줄 끝 공백은 지운다.
 */
export function normalizeStoryText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** 한 줄 입력(한 마디·연락처) 정리 — 줄바꿈과 연속 공백을 하나로. */
export function normalizeStoryLine(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 코드포인트 기준 길이 — 이모지·한글을 한 글자로 센다. */
export function storyLength(text: string): number {
  return Array.from(text).length;
}

export function isStoryCategory(value: unknown): value is CategorySlug {
  return typeof value === 'string' && (STORY_CATEGORY_SLUGS as string[]).includes(value);
}

export function isStoryAgeGroup(value: unknown): value is string {
  return typeof value === 'string' && STORY_AGE_VALUES.includes(value);
}

/**
 * 제보 요청 본문(JSON)을 검증·정리한다.
 * 클라이언트는 제출 전 같은 함수로 먼저 확인하고, 서버는 신뢰하지 않고 다시 확인한다.
 */
export function parseSubmission(body: unknown): ParsedSubmission {
  const raw = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};

  if (!isStoryCategory(raw.category)) {
    return { ok: false, code: 'invalid_category', field: 'category' };
  }
  if (!isStoryAgeGroup(raw.ageGroup)) {
    return { ok: false, code: 'invalid_age', field: 'ageGroup' };
  }

  const story = normalizeStoryText(raw.story);
  const storyChars = storyLength(story);
  if (!story) return { ok: false, code: 'story_empty', field: 'story' };
  if (storyChars < STORY_MIN_LENGTH) return { ok: false, code: 'story_too_short', field: 'story' };
  if (storyChars > STORY_MAX_LENGTH) return { ok: false, code: 'story_too_long', field: 'story' };
  if (URL_LIKE.test(story)) return { ok: false, code: 'story_link', field: 'story' };

  const takeaway = normalizeStoryLine(raw.takeaway);
  if (storyLength(takeaway) > STORY_TAKEAWAY_MAX_LENGTH) {
    return { ok: false, code: 'takeaway_too_long', field: 'takeaway' };
  }
  if (takeaway && URL_LIKE.test(takeaway)) {
    return { ok: false, code: 'takeaway_link', field: 'takeaway' };
  }

  const contact = normalizeStoryLine(raw.contact);
  if (storyLength(contact) > STORY_CONTACT_MAX_LENGTH) {
    return { ok: false, code: 'contact_too_long', field: 'contact' };
  }
  if (contact && SCHEME_LIKE.test(contact)) {
    return { ok: false, code: 'contact_link', field: 'contact' };
  }

  const consent = raw.consent === true || raw.consent === 'true' || raw.consent === 'on';
  if (!consent) return { ok: false, code: 'consent_required', field: 'consent' };

  const lang = raw.lang === 'en' ? 'en' : 'ko';

  return {
    ok: true,
    value: {
      lang,
      category: raw.category,
      ageGroup: raw.ageGroup,
      story,
      takeaway,
      contact,
    },
  };
}
