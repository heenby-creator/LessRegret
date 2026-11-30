/**
 * 카드 인터랙션(공감·한 줄 다짐)의 공용 규칙.
 * 서버(API 라우트)와 클라이언트(CardInteractions)가 같은 숫자·검증을 쓰도록 한 곳에 둔다.
 * (이 파일은 DB·Node 전용 모듈을 import 하지 않는다 — 클라이언트 번들에 들어간다)
 */

/** 한 줄 다짐 글자 수 (앞뒤 공백 제거 후) */
export const PLEDGE_MIN_LENGTH = 2;
export const PLEDGE_MAX_LENGTH = 80;

/** 카드 상세에서 보여줄 최근 다짐 개수 */
export const PLEDGE_RECENT_LIMIT = 20;

/** 카드 ID는 기존 카드 데이터와 같은 규칙(두 자리, 100번부터 세 자리)을 따른다. */
export const CARD_ID_RE = /^\d{2,3}$/;

export type PledgeErrorCode = 'too_short' | 'too_long' | 'link' | 'empty';

const URL_LIKE = /(https?:\/\/|www\.|\.(com|net|org|kr|io|ly|me|xyz|ru|cn|link|shop)\b|@[a-z0-9-]+\.[a-z]{2,})/i;

/**
 * 입력을 '한 줄'로 정리한다.
 * - 제어문자·줄바꿈을 공백으로, 연속 공백은 하나로
 * - `<` `>` 는 지운다 (저장·렌더 어디에서도 태그로 해석될 여지를 남기지 않는다)
 */
export function normalizePledgeText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 정리된 텍스트의 검증. 문제가 없으면 null. */
export function validatePledgeText(text: string): PledgeErrorCode | null {
  if (!text) return 'empty';
  const length = Array.from(text).length;
  if (length < PLEDGE_MIN_LENGTH) return 'too_short';
  if (length > PLEDGE_MAX_LENGTH) return 'too_long';
  if (URL_LIKE.test(text)) return 'link';
  return null;
}

export function isCardId(value: string): boolean {
  return CARD_ID_RE.test(value);
}

export function normalizeLang(value: string | null | undefined): 'ko' | 'en' {
  return value === 'en' ? 'en' : 'ko';
}

/** '방금 전'·'3분 전' 같은 상대 시간. 서버 렌더가 아니라 마운트 후에만 계산한다. */
export function relativeTime(isoString: string, lang: string, now = Date.now()): string {
  const then = Date.parse(isoString);
  if (Number.isNaN(then)) return '';
  const diffSec = Math.max(0, Math.round((now - then) / 1000));
  const isKo = lang !== 'en';

  if (diffSec < 45) return isKo ? '방금 전' : 'just now';
  const minutes = Math.round(diffSec / 60);
  if (minutes < 60) return isKo ? `${Math.max(1, minutes)}분 전` : `${Math.max(1, minutes)} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return isKo ? `${hours}시간 전` : `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return isKo ? `${days}일 전` : `${days} days ago`;

  const date = new Date(then);
  return isKo
    ? `${date.getMonth() + 1}월 ${date.getDate()}일`
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
