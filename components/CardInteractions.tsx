'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Heart, Send } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';
import {
  normalizePledgeText,
  PLEDGE_MAX_LENGTH,
  PLEDGE_MIN_LENGTH,
  relativeTime,
  validatePledgeText,
  type PledgeErrorCode,
} from '@/lib/interactions';

interface StoredPledge {
  id: string;
  text: string;
  lang: string;
  createdAt: string;
}

interface InteractionsResponse {
  empathyCount: number;
  pledges: StoredPledge[];
  storage: 'postgres' | 'memory';
}

const COPY = {
  ko: {
    eyebrow: '함께 읽기',
    heading: '이 카드에 마음이 닿았나요?',
    relate: '나도 공감해요',
    related: '공감했어요',
    countOne: (n: number) => `${n}명이 같은 마음이에요`,
    countZero: '첫 번째로 공감해 보세요',
    pledgeHeading: '오늘 나의 한 줄 다짐',
    pledgeHelper: '이 카드를 덮고, 오늘 지킬 수 있는 한 줄',
    placeholder: '예: 오늘 저녁, 엄마에게 먼저 전화한다',
    submit: '다짐 남기기',
    submitting: '남기는 중…',
    counter: (n: number) => `${n} / ${PLEDGE_MAX_LENGTH}자`,
    recent: '최근 다짐',
    anonymous: '익명',
    empty: '아직 다짐이 없어요. 오늘의 첫 다짐을 남겨 주세요.',
    loading: '불러오는 중…',
    loadError: '지금은 연결이 잠시 원활하지 않아요. 새로고침하면 다시 시도합니다.',
    errors: {
      empty: '한 줄 다짐을 적어 주세요.',
      too_short: `두 글자 이상 적어 주세요.`,
      too_long: `${PLEDGE_MAX_LENGTH}자까지 적을 수 있어요.`,
      link: '링크나 이메일 주소는 남길 수 없어요.',
      rate_limited: '잠시 뒤에 다시 남겨 주세요.',
      network: '남기지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    } as Record<string, string>,
  },
  en: {
    eyebrow: 'READ TOGETHER',
    heading: 'Did this card find you?',
    relate: 'I relate to this',
    related: 'You relate',
    countOne: (n: number) => (n === 1 ? '1 person feels the same' : `${n} people feel the same`),
    countZero: 'Be the first to relate',
    pledgeHeading: "Today's one-line pledge",
    pledgeHelper: 'One line you can keep after closing this card',
    placeholder: 'e.g. Call my mother first tonight',
    submit: 'Leave my pledge',
    submitting: 'Posting…',
    counter: (n: number) => `${n} / ${PLEDGE_MAX_LENGTH}`,
    recent: 'Recent pledges',
    anonymous: 'Anonymous',
    empty: 'No pledges yet — yours can be the first.',
    loading: 'Loading…',
    loadError: 'We could not connect just now. Reload to try again.',
    errors: {
      empty: 'Please write one line.',
      too_short: 'Please write at least two characters.',
      too_long: `Please keep it under ${PLEDGE_MAX_LENGTH} characters.`,
      link: 'Links and email addresses cannot be posted.',
      rate_limited: 'Please try again in a moment.',
      network: 'Could not post it. Please try again shortly.',
    } as Record<string, string>,
  },
} as const;

const empathyStorageKey = (cardId: string) => `lr:empathy:${cardId}`;

function readPressed(cardId: string): boolean {
  try {
    return window.localStorage.getItem(empathyStorageKey(cardId)) === '1';
  } catch {
    return false;
  }
}

function rememberPressed(cardId: string) {
  try {
    window.localStorage.setItem(empathyStorageKey(cardId), '1');
  } catch {
    /* 사생활 보호 모드 등 저장이 막힌 경우엔 이번 화면에서만 기억한다 */
  }
}

/** 공감 수·내 클릭 여부를 공유하는 훅 — 상세 페이지와 덱 뒷면이 같은 키를 쓴다. */
function useEmpathy(cardId: string, lang: string, initialCount: number | null) {
  const [count, setCount] = useState<number | null>(initialCount);
  const [pressed, setPressed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setPressed(readPressed(cardId));
  }, [cardId]);

  const press = useCallback(async () => {
    if (busy || pressed) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/cards/${cardId}/empathy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang }),
      });
      if (!response.ok && response.status !== 429) throw new Error('empathy failed');
      const data = (await response.json()) as { empathyCount?: number; already?: boolean };
      if (typeof data.empathyCount === 'number') setCount(data.empathyCount);
      if (response.ok) {
        setPressed(true);
        rememberPressed(cardId);
        trackEvent('empathy_click', { card_id: cardId, lang });
      } else {
        // 같은 IP 로 이미 눌렀던 경우(12시간) — 화면은 '공감했어요'로 두고 수만 맞춘다.
        if (data.already) setPressed(true);
        else setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, [busy, cardId, lang, pressed]);

  return { count, pressed, busy, failed, press };
}

/**
 * 카드 상세 페이지 하단 — '나도 공감해요' + '오늘 나의 한 줄 다짐'.
 * 카드 페이지는 빌드 때 정적으로 만들어지고, 이 컴포넌트만 마운트 후 API 를 부른다.
 */
export default function CardInteractions({
  cardId,
  lang,
  accent = '#C2A382',
}: {
  cardId: string;
  lang: string;
  accent?: string;
}) {
  const isKo = lang !== 'en';
  const copy = isKo ? COPY.ko : COPY.en;

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pledges, setPledges] = useState<StoredPledge[]>([]);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [initialCount, setInitialCount] = useState<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const empathy = useEmpathy(cardId, lang, initialCount);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const response = await fetch(`/api/cards/${cardId}/interactions?lang=${lang}`, {
          signal,
          cache: 'no-store',
        });
        if (!response.ok) throw new Error('load failed');
        const data = (await response.json()) as InteractionsResponse;
        setPledges(data.pledges);
        setInitialCount(data.empathyCount);
        setStatus('ready');
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
        setStatus('error');
      }
    },
    [cardId, lang]
  );

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setPledges([]);
    setInitialCount(null);
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // 상대 시간('3분 전')은 마운트 후에만 계산하고, 1분마다 다시 센다.
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const count = empathy.count ?? initialCount;
  const length = Array.from(draft).length;
  const canSubmit = !submitting && length >= PLEDGE_MIN_LENGTH && length <= PLEDGE_MAX_LENGTH;
  const errorMessage = (code: PledgeErrorCode | 'rate_limited' | 'network') =>
    copy.errors[code] ?? copy.errors.network;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const text = normalizePledgeText(draft);
    const problem = validatePledgeText(text);
    if (problem) {
      setFormError(errorMessage(problem));
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const response = await fetch(`/api/cards/${cardId}/pledges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, text }),
      });
      const data = (await response.json()) as { pledge?: StoredPledge; error?: string };
      if (!response.ok || !data.pledge) {
        setFormError(
          response.status === 429 ? copy.errors.rate_limited : copy.errors[(data.error as string) ?? 'network']
        );
        return;
      }

      setPledges((current) => [data.pledge!, ...current].slice(0, 20));
      setFreshId(data.pledge.id);
      setDraft('');
      setNow(Date.now());
      trackEvent('pledge_submit', { card_id: cardId, lang });
      inputRef.current?.blur();
    } catch {
      setFormError(copy.errors.network);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="empathy" aria-labelledby={`empathy-heading-${cardId}`} className="mt-8">
      <div className="rounded-2xl border border-borderSoft bg-paperMuted/45 px-5 py-5">
        <p className="text-[10px] tracking-[0.16em] text-accentGold font-semibold">{copy.eyebrow}</p>
        <h2
          id={`empathy-heading-${cardId}`}
          className="mt-1.5 font-serif text-[16.5px] leading-snug text-ink"
        >
          {copy.heading}
        </h2>

        {/* ── 나도 공감해요 ── */}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            onClick={empathy.press}
            disabled={empathy.busy || empathy.pressed}
            aria-pressed={empathy.pressed}
            aria-label={copy.relate}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[12.5px] font-medium transition-all ${
              empathy.pressed
                ? 'border-transparent text-ink'
                : 'border-borderSoft bg-paper text-ink hover:-translate-y-[1px] hover:border-accentGold/60 active:translate-y-0 disabled:opacity-70'
            }`}
            style={empathy.pressed ? { backgroundColor: `${accent}26` } : undefined}
          >
            <Heart
              className="w-4 h-4"
              style={{
                color: accent,
                fill: empathy.pressed ? accent : 'transparent',
              }}
              strokeWidth={1.8}
            />
            {empathy.pressed ? copy.related : copy.relate}
            {typeof count === 'number' && count > 0 && (
              <span className="font-mono text-[11px] text-inkMuted tabular-nums">{count}</span>
            )}
          </button>

          <p className="text-[11.5px] text-inkMuted">
            {typeof count === 'number' && count > 0
              ? copy.countOne(count)
              : empathy.pressed
              ? copy.countOne(1)
              : copy.countZero}
          </p>
        </div>
        {empathy.failed && <p className="mt-2 text-[11px] text-[#A6543F]">{copy.errors.network}</p>}

        {/* ── 오늘 나의 한 줄 다짐 ── */}
        <div id="pledge" className="mt-5 border-t border-borderSoft pt-4 scroll-mt-24">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-serif text-[14.5px] text-ink">{copy.pledgeHeading}</h3>
            <span className="text-[10.5px] text-inkFaint tabular-nums">
              {copy.counter(length)}
            </span>
          </div>
          <p className="mt-1 text-[11.5px] text-inkMuted">{copy.pledgeHelper}</p>

          <form onSubmit={handleSubmit} className="mt-2.5">
            <label className="sr-only" htmlFor={`pledge-input-${cardId}`}>
              {copy.pledgeHeading}
            </label>
            <textarea
              id={`pledge-input-${cardId}`}
              ref={inputRef}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                if (formError) setFormError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  if (canSubmit) handleSubmit(event);
                }
              }}
              rows={2}
              maxLength={PLEDGE_MAX_LENGTH}
              placeholder={copy.placeholder}
              aria-invalid={Boolean(formError)}
              className="w-full resize-none rounded-xl border border-borderSoft bg-paper px-3.5 py-3 font-serif text-[13.5px] leading-relaxed text-ink placeholder:text-inkFaint/80 focus:border-accentGold/70 focus:outline-none focus:ring-2 focus:ring-accentGold/15"
            />

            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-[10.5px] text-inkFaint">
                {formError ? (
                  <span className="text-[#A6543F]">{formError}</span>
                ) : isKo ? (
                  '이름 없이 익명으로 남습니다'
                ) : (
                  'Posted anonymously'
                )}
              </p>
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[12px] font-medium text-paper transition-all hover:bg-ink/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:border disabled:border-borderSoft disabled:bg-transparent disabled:text-inkFaint"
              >
                {submitting ? (
                  copy.submitting
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    {copy.submit}
                  </>
                )}
              </button>
            </div>
          </form>

          {/* ── 최근 다짐 ── */}
          <div className="mt-5">
            <p className="text-[10px] tracking-[0.14em] text-inkFaint font-semibold">
              {copy.recent}
              {pledges.length > 0 && <span className="ml-1.5 font-mono">{pledges.length}</span>}
            </p>

            {status === 'loading' && (
              <div className="mt-2.5 space-y-2" aria-hidden>
                <div className="h-3 w-4/5 animate-pulse rounded bg-borderSoft/70" />
                <div className="h-3 w-3/5 animate-pulse rounded bg-borderSoft/70" />
              </div>
            )}

            {status === 'error' && (
              <p className="mt-2.5 text-[11.5px] text-inkMuted">{copy.loadError}</p>
            )}

            {status === 'ready' && pledges.length === 0 && (
              <p className="mt-2.5 font-serif text-[12.5px] leading-relaxed text-inkMuted">{copy.empty}</p>
            )}

            {pledges.length > 0 && (
              <ul className="mt-1 divide-y divide-borderSoft/70">
                {pledges.map((pledge) => (
                  <li key={pledge.id} className={`py-2.5 ${pledge.id === freshId ? 'animate-card-in' : ''}`}>
                    <p className="font-serif text-[13px] leading-[1.7] text-ink/90 break-words">
                      {pledge.text}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-inkFaint">
                      {now !== null && <span>{relativeTime(pledge.createdAt, lang, now)}</span>}
                      <span aria-hidden>·</span>
                      <span>{copy.anonymous}</span>
                      {pledge.id === freshId && (
                        <span className="inline-flex items-center gap-0.5 text-accentGold">
                          <Check className="w-3 h-3" />
                          {isKo ? '남겼어요' : 'Posted'}
                        </span>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** 덱 뒷면 하단의 얇은 공감 줄 — 상세 페이지로 가는 다짐 링크를 함께 둔다. */
export function EmpathyStrip({ cardId, lang }: { cardId: string; lang: string }) {
  const isKo = lang !== 'en';
  const [initialCount, setInitialCount] = useState<number | null>(null);
  const empathy = useEmpathy(cardId, lang, initialCount);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/cards/${cardId}/interactions?lang=${lang}`, { signal: controller.signal, cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: InteractionsResponse | null) => {
        if (data && typeof data.empathyCount === 'number') setInitialCount(data.empathyCount);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [cardId, lang]);

  const count = empathy.count ?? initialCount;

  return (
    <div className="flex items-center justify-between gap-2 border-t border-borderSoft/70 bg-paperMuted/40 px-4 py-2 sm:px-5">
      <button
        type="button"
        onClick={empathy.press}
        disabled={empathy.busy || empathy.pressed}
        aria-pressed={empathy.pressed}
        className="inline-flex items-center gap-1.5 text-[11.5px] text-inkMuted transition-colors hover:text-ink disabled:opacity-80"
      >
        <Heart
          className="w-3.5 h-3.5"
          style={{ color: '#C2A382', fill: empathy.pressed ? '#C2A382' : 'transparent' }}
          strokeWidth={1.8}
        />
        {empathy.pressed
          ? isKo
            ? '공감했어요'
            : 'You relate'
          : isKo
          ? '나도 공감해요'
          : 'I relate to this'}
        {typeof count === 'number' && count > 0 && (
          <span className="font-mono text-[10.5px] text-inkFaint tabular-nums">{count}</span>
        )}
      </button>

      <Link
        href={`/${lang}/card/${cardId}#pledge`}
        className="inline-flex items-center gap-1 text-[11.5px] text-accentGold hover:underline"
      >
        {isKo ? '한 줄 다짐' : 'One-line pledge'}
        <ArrowRight className="w-3 h-3" />
      </Link>
    </div>
  );
}
