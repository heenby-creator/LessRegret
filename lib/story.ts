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

/** '이메일 주소' — 선택. 공개되지 않고 채택 안내에만 쓴다. */
export const STORY_EMAIL_MAX_LENGTH = 100;

/** 표준 이메일 형식 — 값이 있을 때만 본다(빈 값은 선택이므로 통과시킨다). */
export const STORY_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 같은 IP 의 제보 도배를 막는 최소 장치 (10분에 3건) */
export const STORY_RATE_LIMIT = 3;
export const STORY_RATE_WINDOW_MS = 10 * 60 * 1000;

/** 주제 칩 — data/cards.json·카드 덱과 같은 6대 카테고리 키를 그대로 쓴다. */
export const STORY_CATEGORY_SLUGS: CategorySlug[] = CATEGORIES.map((c) => c.slug);

/**
 * 당시 연령대 칩 — 값(value)은 DB 에 그대로 들어가는 표기다.
 * `story_submissions.age_group` 은 아래 여덟 값 중 하나만 받는다.
 * 영문 화면은 같은 값을 영문 라벨로만 보여 준다(저장 값은 언어와 무관하게 하나).
 *
 * 카드 덱의 1탭 연령 필터(lib/ages.ts)와는 별개다 — 그쪽은 카드 데이터의
 * targetAge 다섯 값(`20대·30대` 등)을 그대로 쓰고, 여기 제보함만 여덟 칸으로 나눈다.
 */
export interface StoryAgeGroup {
  value: string;
  ko: string;
  en: string;
}

export const STORY_AGE_GROUPS: StoryAgeGroup[] = [
  { value: '유년기', ko: '유년기', en: 'Childhood' },
  { value: '10대', ko: '10대', en: '10s' },
  { value: '20대', ko: '20대', en: '20s' },
  { value: '30대', ko: '30대', en: '30s' },
  { value: '40대', ko: '40대', en: '40s' },
  { value: '50대', ko: '50대', en: '50s' },
  { value: '60대', ko: '60대', en: '60s' },
  { value: '70대 이상', ko: '70대 이상', en: '70s+' },
];

export const STORY_AGE_VALUES: string[] = STORY_AGE_GROUPS.map((g) => g.value);

/** 저장 상태 — 채택 전에는 모두 pending. (관리자 페이지에서 reviewed / published / archived 로 바꾼다) */
export const STORY_STATUS_PENDING = 'pending';

/** 사연 상태 — 관리자 페이지(`/admin/submissions`)에서만 바꾼다. */
export const SUBMISSION_STATUSES = ['pending', 'reviewed', 'published', 'archived'] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  pending: '대기',
  reviewed: '검토중',
  published: '반영완료',
  archived: '보관',
};

export function isSubmissionStatus(value: unknown): value is SubmissionStatus {
  return typeof value === 'string' && (SUBMISSION_STATUSES as readonly string[]).includes(value);
}

export type SubmissionErrorCode =
  | 'invalid_category'
  | 'invalid_age'
  | 'story_empty'
  | 'story_too_short'
  | 'story_too_long'
  | 'story_link'
  | 'takeaway_too_long'
  | 'takeaway_link'
  | 'invalid_email'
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
 * API 가 400 으로 돌려줄 때 같이 보내는 안내 메시지 — 요청의 lang 에 맞춰 고른다.
 * 화면(StoryForm)은 같은 문구를 COPY.errors 에서 쓰고, API 직접 호출자는 이 값을 쓴다.
 */
export const SUBMISSION_ERROR_MESSAGES: Record<SubmissionErrorCode, { ko: string; en: string }> = {
  invalid_category: { ko: '주제를 하나 골라 주세요.', en: 'Please choose a chapter.' },
  invalid_age: { ko: '당시 연령대를 골라 주세요.', en: 'Please choose your age back then.' },
  story_empty: { ko: '사연을 적어 주세요.', en: 'Please write your story.' },
  story_too_short: {
    ko: `${STORY_MIN_LENGTH}자 이상 적어 주세요.`,
    en: `Please write at least ${STORY_MIN_LENGTH} characters.`,
  },
  story_too_long: {
    ko: `${STORY_MAX_LENGTH}자까지 적을 수 있어요.`,
    en: `Please keep it under ${STORY_MAX_LENGTH} characters.`,
  },
  story_link: {
    ko: '링크나 이메일 주소는 본문에 남길 수 없어요.',
    en: 'Links and email addresses cannot be included in the story.',
  },
  takeaway_too_long: {
    ko: `한 마디는 ${STORY_TAKEAWAY_MAX_LENGTH}자까지 적을 수 있어요.`,
    en: `Please keep that line under ${STORY_TAKEAWAY_MAX_LENGTH} characters.`,
  },
  takeaway_link: {
    ko: '한 마디에는 링크를 남길 수 없어요.',
    en: 'Links cannot be included in that line.',
  },
  invalid_email: {
    ko: '이메일 주소 형식을 확인해 주세요. 예: name@example.com',
    en: 'Please check the email address. e.g. name@example.com',
  },
  consent_required: {
    ko: '익명 가공 및 카드 소개에 동의해 주세요.',
    en: 'Please agree before sending.',
  },
};

/**
 * 링크·이메일 스팸 판별. 한 줄 다짐(lib/interactions.ts)과 같은 취지의 패턴이다.
 * 제보 본문·한 마디에만 쓴다 — '이메일 주소' 칸은 이메일이 정상 입력이라 따로 본다.
 */
const URL_LIKE =
  /(https?:\/\/|www\.|\.(com|net|org|kr|io|ly|me|xyz|ru|cn|link|shop)\b|@[a-z0-9-]+\.[a-z]{2,})/i;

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

/** 한 줄 입력(한 마디·이메일 주소) 정리 — 줄바꿈과 연속 공백을 하나로. */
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

export function isStoryEmail(value: string): boolean {
  return STORY_EMAIL_PATTERN.test(value);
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

  // 이메일 주소 — 선택. 값이 있을 때만 길이와 형식을 본다.
  const contact = normalizeStoryLine(raw.contact);
  if (contact && (storyLength(contact) > STORY_EMAIL_MAX_LENGTH || !STORY_EMAIL_PATTERN.test(contact))) {
    return { ok: false, code: 'invalid_email', field: 'contact' };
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
