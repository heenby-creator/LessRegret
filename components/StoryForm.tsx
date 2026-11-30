'use client';

import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Send } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';
import { CATEGORIES } from '@/lib/categories';
import {
  normalizeStoryLine,
  normalizeStoryText,
  parseSubmission,
  STORY_AGE_GROUPS,
  STORY_CONTACT_MAX_LENGTH,
  STORY_MAX_LENGTH,
  STORY_MIN_LENGTH,
  STORY_TAKEAWAY_MAX_LENGTH,
  storyLength,
  type SubmissionErrorCode,
  type SubmissionField,
} from '@/lib/story';

const COPY = {
  ko: {
    categoryLabel: '주제',
    note: '보내주신 사연은 채택되면 이름과 디테일을 익명으로 가공해 카드 한 장으로 소개됩니다.',
    categoryHint: '가장 가까운 것 하나를 골라 주세요',
    ageLabel: '당시 연령대',
    ageHint: '그 일이 있었던 때의 나이',
    storyLabel: '사연',
    storyHint: '그때의 상황과, 지금 생각하면 아쉬운 점을 편하게 적어 주세요',
    storyPlaceholder:
      '예: 서른여덟에 안정된 직장을 그만뒀습니다. 3년 뒤 남은 건 빚과 미안함이었지만, 그때 배운 것들은 지금도 제 일을 지탱합니다.',
    takeawayLabel: '그때로 돌아간다면, 해주고 싶은 한 마디',
    takeawayOptional: '선택',
    takeawayPlaceholder: '예: 두렵더라도 먼저 물어볼걸.',
    contactLabel: '연락처 또는 닉네임',
    contactOptional: '선택 · 공개되지 않으며 채택 안내용으로만 쓰입니다',
    contactPlaceholder: '예: @닉네임, 이메일 주소, 전화번호',
    consent:
      '사연이 익명으로 가공되어 카드로 소개되는 것에 동의합니다',
    consentNote: '이름·연락처는 카드에 쓰이지 않아요.',
    consentRequired: '필수',
    submit: '사연 보내기',
    submitting: '보내는 중…',
    counter: (n: number) => `${n} / ${STORY_MAX_LENGTH}자`,
    counterShort: (n: number) => `${STORY_MIN_LENGTH}자 이상 (${n}자)`,
    counterOver: (n: number) => `${STORY_MAX_LENGTH}자까지 (${n}자)`,
    counterOptional: (n: number, max: number) => `${n} / ${max}자`,
    errors: {
      invalid_category: '주제를 하나 골라 주세요.',
      invalid_age: '당시 연령대를 골라 주세요.',
      story_empty: '사연을 적어 주세요.',
      story_too_short: `${STORY_MIN_LENGTH}자 이상 적어 주세요. 지금은 조금 짧아요.`,
      story_too_long: `${STORY_MAX_LENGTH}자까지 적을 수 있어요.`,
      story_link: '링크나 이메일 주소는 본문에 남길 수 없어요.',
      takeaway_too_long: `한 마디는 ${STORY_TAKEAWAY_MAX_LENGTH}자까지 적을 수 있어요.`,
      takeaway_link: '한 마디에는 링크를 남길 수 없어요.',
      contact_too_long: `연락처는 ${STORY_CONTACT_MAX_LENGTH}자까지 적을 수 있어요.`,
      contact_link: '연락처에는 링크 주소를 남길 수 없어요.',
      consent_required: '익명 가공 및 카드 소개에 동의해 주세요.',
      rate_limited: '잠시 뒤에 다시 보내 주세요. 이미 몇 편을 보내셨어요.',
      network: '보내지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    } as Record<SubmissionErrorCode | 'rate_limited' | 'network', string>,
    doneEyebrow: '도착했어요',
    doneHeading: '사연이 잘 도착했어요',
    doneBody:
      '한 사람의 후회가 다른 누군가의 하루를 조금 가볍게 만들 수 있어요. 남겨 주셔서 고맙습니다.',
    doneNote:
      '채택되면 남겨 주신 연락처로만 먼저 알려 드릴게요. 연락처를 남기지 않으셨어도 괜찮아요.',
    doneHome: '홈으로 돌아가기',
    doneAgain: '다른 사연 하나 더 남기기',
  },
  en: {
    categoryLabel: 'Chapter',
    note: 'If your story is chosen, names and identifying details are left out before it becomes a card.',
    categoryHint: 'Pick the one that fits closest',
    ageLabel: 'Your age back then',
    ageHint: 'How old you were when it happened',
    storyLabel: 'Your story',
    storyHint: 'What happened, and what you would see differently now',
    storyPlaceholder:
      'e.g. I left a steady job at thirty-eight to start my own company. Three years later all I had was debt — and lessons that still hold up my work today.',
    takeawayLabel: 'If you could go back, the one thing you would say',
    takeawayOptional: 'Optional',
    takeawayPlaceholder: 'e.g. I wish I had asked first, even though I was afraid.',
    contactLabel: 'Contact or nickname',
    contactOptional: 'Optional · never published, used only to tell you if it is chosen',
    contactPlaceholder: 'e.g. @nickname, email address, phone number',
    consent: 'I agree that my story may be edited into an anonymous card',
    consentNote: 'Your name and contact never appear on a card.',
    consentRequired: 'Required',
    submit: 'Send my story',
    submitting: 'Sending…',
    counter: (n: number) => `${n} / ${STORY_MAX_LENGTH}`,
    counterShort: (n: number) => `At least ${STORY_MIN_LENGTH} (${n})`,
    counterOver: (n: number) => `Max ${STORY_MAX_LENGTH} (${n})`,
    counterOptional: (n: number, max: number) => `${n} / ${max}`,
    noLink: 'Links and email addresses cannot be included in the story.',
    errors: {
      invalid_category: 'Please choose a chapter.',
      invalid_age: 'Please choose your age back then.',
      story_empty: 'Please write your story.',
      story_too_short: `Please write at least ${STORY_MIN_LENGTH} characters — it is a little short right now.`,
      story_too_long: `Please keep it under ${STORY_MAX_LENGTH} characters.`,
      story_link: 'Links and email addresses cannot be included in the story.',
      takeaway_too_long: `Please keep that line under ${STORY_TAKEAWAY_MAX_LENGTH} characters.`,
      takeaway_link: 'Links cannot be included in that line.',
      contact_too_long: `Please keep your contact under ${STORY_CONTACT_MAX_LENGTH} characters.`,
      contact_link: 'Links cannot be included in your contact.',
      consent_required: 'Please agree before sending.',
      rate_limited: 'Please try again in a few minutes — a few stories were already sent.',
      network: 'We could not send it. Please try again shortly.',
    } as Record<SubmissionErrorCode | 'rate_limited' | 'network', string>,
    doneEyebrow: 'IT ARRIVED',
    doneHeading: 'Thank you — your story is with us',
    doneBody:
      'One person’s regret can make someone else’s day a little lighter. Thank you for trusting us with yours.',
    doneNote:
      'If we feature it, we will only reach out through the contact you left. If you did not leave one, that is fine too.',
    doneHome: 'Back to the cards',
    doneAgain: 'Share another story',
  },
} as const;

export default function StoryForm({ lang }: { lang: string }) {
  const isKo = lang !== 'en';
  const copy = isKo ? COPY.ko : COPY.en;

  const [category, setCategory] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [story, setStory] = useState('');
  const [takeaway, setTakeaway] = useState('');
  const [contact, setContact] = useState('');
  const [consented, setConsented] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<SubmissionField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const storyRef = useRef<HTMLTextAreaElement | null>(null);
  const categoryRef = useRef<HTMLDivElement | null>(null);
  const ageRef = useRef<HTMLDivElement | null>(null);
  const takeawayRef = useRef<HTMLInputElement | null>(null);
  const contactRef = useRef<HTMLInputElement | null>(null);
  const consentRef = useRef<HTMLInputElement | null>(null);

  const storyChars = storyLength(story);
  const takeawayChars = storyLength(takeaway);
  const contactChars = storyLength(contact);

  const focusField = useCallback((field: SubmissionField) => {
    const target =
      field === 'category'
        ? categoryRef.current
        : field === 'ageGroup'
        ? ageRef.current
        : field === 'story'
        ? storyRef.current
        : field === 'takeaway'
        ? takeawayRef.current
        : field === 'contact'
        ? contactRef.current
        : consentRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // 버튼 칩은 컨테이너로 스크롤만 하고, 입력 칸은 포커스까지 준다.
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      target.focus({ preventScroll: true });
    }
  }, []);

  const clearError = (field: SubmissionField) => {
    if (!errors[field]) return;
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const parsed = parseSubmission({
      lang: isKo ? 'ko' : 'en',
      category,
      ageGroup,
      story: normalizeStoryText(story),
      takeaway: normalizeStoryLine(takeaway),
      contact: normalizeStoryLine(contact),
      consent: consented,
    });

    if (!parsed.ok) {
      setErrors({ [parsed.field]: copy.errors[parsed.code] });
      setFormError(null);
      focusField(parsed.field);
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError(null);

    try {
      const response = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: parsed.value.lang,
          category: parsed.value.category,
          ageGroup: parsed.value.ageGroup,
          story: parsed.value.story,
          takeaway: parsed.value.takeaway,
          contact: parsed.value.contact,
          consent: true,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        field?: SubmissionField;
      };

      if (!response.ok) {
        if (response.status === 429) {
          setFormError(copy.errors.rate_limited);
        } else if (data.error && data.field) {
          setErrors({ [data.field]: copy.errors[data.error as SubmissionErrorCode] ?? copy.errors.network });
          focusField(data.field);
        } else {
          setFormError(copy.errors.network);
        }
        return;
      }

      trackEvent('story_submit', {
        category: parsed.value.category,
        age_group: parsed.value.ageGroup,
        lang: parsed.value.lang,
        has_takeaway: parsed.value.takeaway ? 'yes' : 'no',
      });

      setDone(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setFormError(copy.errors.network);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setCategory('');
    setAgeGroup('');
    setStory('');
    setTakeaway('');
    setContact('');
    setConsented(false);
    setErrors({});
    setFormError(null);
    setDone(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (done) {
    return (
      <div className="animate-card-in rounded-2xl border border-borderSoft bg-paperMuted/45 px-5 py-10 text-center sm:px-8">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accentGold/15">
          <Check className="h-5 w-5 text-accentGold" strokeWidth={2.2} />
        </span>
        <p className="mt-5 text-[10px] font-semibold tracking-[0.16em] text-accentGold">
          {copy.doneEyebrow}
        </p>
        <h2 className="mt-2 font-serif text-[19px] font-semibold leading-snug text-ink">
          {copy.doneHeading}
        </h2>
        <p className="mx-auto mt-3 max-w-[19rem] font-serif text-[13.5px] leading-[1.85] text-ink/80">
          {copy.doneBody}
        </p>
        <p className="mx-auto mt-3 max-w-[19rem] text-[11.5px] leading-relaxed text-inkMuted">
          {copy.doneNote}
        </p>

        <div className="mt-7 flex flex-col items-center gap-2">
          <Link
            href={`/${lang}`}
            className="inline-flex w-full max-w-[16rem] items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[12.5px] font-medium text-paper transition-colors hover:bg-ink/90"
          >
            {copy.doneHome}
          </Link>
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex w-full max-w-[16rem] items-center justify-center gap-1.5 rounded-full border border-borderSoft px-5 py-2.5 text-[12.5px] text-inkMuted transition-colors hover:border-ink/25 hover:text-ink"
          >
            {copy.doneAgain}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-6">
      {/* ── 주제 ── */}
      <fieldset>
        <legend className="flex w-full items-baseline justify-between gap-3">
          <span className="font-serif text-[14.5px] text-ink">{copy.categoryLabel}</span>
          <span className="text-[10.5px] text-inkFaint">{copy.categoryHint}</span>
        </legend>
        <div
          ref={categoryRef}
          role="group"
          aria-label={copy.categoryLabel}
          className="mt-2.5 flex flex-wrap gap-1.5"
        >
          {CATEGORIES.map((cat) => {
            const selected = category === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setCategory(cat.slug);
                  clearError('category');
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] transition-colors ${
                  selected
                    ? 'border-ink bg-ink text-paper'
                    : 'border-borderSoft bg-paper text-inkMuted hover:border-ink/25 hover:text-ink'
                }`}
              >
                <span
                  aria-hidden
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: cat.accent, opacity: selected ? 0.95 : 0.7 }}
                />
                {isKo ? cat.ko : cat.en}
              </button>
            );
          })}
        </div>
        {errors.category && <FieldError>{errors.category}</FieldError>}
      </fieldset>

      {/* ── 당시 연령대 ── */}
      <fieldset className="mt-7">
        <legend className="flex w-full items-baseline justify-between gap-3">
          <span className="font-serif text-[14.5px] text-ink">{copy.ageLabel}</span>
          <span className="text-[10.5px] text-inkFaint">{copy.ageHint}</span>
        </legend>
        <div ref={ageRef} role="group" aria-label={copy.ageLabel} className="mt-2.5 flex flex-wrap gap-1.5">
          {STORY_AGE_GROUPS.map((group) => {
            const selected = ageGroup === group.value;
            return (
              <button
                key={group.value}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setAgeGroup(group.value);
                  clearError('ageGroup');
                }}
                className={`rounded-full border px-3 py-1.5 text-[12.5px] transition-colors ${
                  selected
                    ? 'border-ink bg-ink text-paper'
                    : 'border-borderSoft bg-paper text-inkMuted hover:border-ink/25 hover:text-ink'
                }`}
              >
                {isKo ? group.ko : group.en}
              </button>
            );
          })}
        </div>
        {errors.ageGroup && <FieldError>{errors.ageGroup}</FieldError>}
      </fieldset>

      {/* ── 사연 ── */}
      <div className="mt-7">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="story" className="font-serif text-[14.5px] text-ink">
            {copy.storyLabel}
          </label>
          <span
            className={`text-[10.5px] tabular-nums ${
              storyChars > STORY_MAX_LENGTH
                ? 'text-[#A6543F]'
                : storyChars > 0 && storyChars < STORY_MIN_LENGTH
                ? 'text-accentGold'
                : 'text-inkFaint'
            }`}
          >
            {storyChars > STORY_MAX_LENGTH
              ? copy.counterOver(storyChars)
              : storyChars > 0 && storyChars < STORY_MIN_LENGTH
              ? copy.counterShort(storyChars)
              : copy.counter(storyChars)}
          </span>
        </div>
        <p className="mt-1 text-[11.5px] leading-relaxed text-inkMuted">{copy.storyHint}</p>
        <textarea
          id="story"
          ref={storyRef}
          value={story}
          onChange={(event) => {
            setStory(event.target.value);
            clearError('story');
          }}
          rows={7}
          placeholder={copy.storyPlaceholder}
          aria-invalid={Boolean(errors.story)}
          className="mt-2.5 w-full resize-y rounded-xl border border-borderSoft bg-paper px-3.5 py-3 font-serif text-[13.5px] leading-[1.9] text-ink placeholder:text-inkFaint/80 focus:border-accentGold/70 focus:outline-none focus:ring-2 focus:ring-accentGold/15"
        />
        {errors.story && <FieldError>{errors.story}</FieldError>}
      </div>

      {/* ── 그때로 돌아간다면 ── */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="takeaway" className="font-serif text-[13.5px] text-ink">
            {copy.takeawayLabel}
          </label>
          <span className="shrink-0 text-[10.5px] tabular-nums text-inkFaint">
            {takeawayChars > 0
              ? copy.counterOptional(takeawayChars, STORY_TAKEAWAY_MAX_LENGTH)
              : copy.takeawayOptional}
          </span>
        </div>
        <input
          id="takeaway"
          ref={takeawayRef}
          type="text"
          value={takeaway}
          onChange={(event) => {
            setTakeaway(event.target.value);
            clearError('takeaway');
          }}
          maxLength={STORY_TAKEAWAY_MAX_LENGTH}
          placeholder={copy.takeawayPlaceholder}
          aria-invalid={Boolean(errors.takeaway)}
          className="mt-2 w-full rounded-xl border border-borderSoft bg-paper px-3.5 py-2.5 font-serif text-[13px] text-ink placeholder:text-inkFaint/80 focus:border-accentGold/70 focus:outline-none focus:ring-2 focus:ring-accentGold/15"
        />
        {errors.takeaway && <FieldError>{errors.takeaway}</FieldError>}
      </div>

      {/* ── 연락처 또는 닉네임 ── */}
      <div className="mt-6">
        <div className="flex flex-col gap-0.5">
          <label htmlFor="contact" className="font-serif text-[13.5px] text-ink">
            {copy.contactLabel}
          </label>
          <span className="text-[10.5px] leading-relaxed text-inkFaint">{copy.contactOptional}</span>
        </div>
        <input
          id="contact"
          ref={contactRef}
          type="text"
          inputMode="text"
          autoComplete="off"
          value={contact}
          onChange={(event) => {
            setContact(event.target.value);
            clearError('contact');
          }}
          maxLength={STORY_CONTACT_MAX_LENGTH}
          placeholder={copy.contactPlaceholder}
          aria-invalid={Boolean(errors.contact)}
          className="mt-2 w-full rounded-xl border border-borderSoft bg-paper px-3.5 py-2.5 text-[13px] text-ink placeholder:text-inkFaint/80 focus:border-accentGold/70 focus:outline-none focus:ring-2 focus:ring-accentGold/15"
        />
        {errors.contact && <FieldError>{errors.contact}</FieldError>}
      </div>

      {/* ── 동의 ── */}
      <div className="mt-7 rounded-xl border border-borderSoft bg-paperMuted/45 px-4 py-3.5">
        <label htmlFor="consent" className="flex cursor-pointer items-start gap-2.5">
          <input
            id="consent"
            ref={consentRef}
            type="checkbox"
            checked={consented}
            onChange={(event) => {
              setConsented(event.target.checked);
              clearError('consent');
            }}
            aria-invalid={Boolean(errors.consent)}
            className="mt-[3px] h-4 w-4 shrink-0 cursor-pointer rounded border-borderSoft accent-[#1A1816]"
          />
          <span className="text-[12.5px] leading-relaxed text-ink">
            {copy.consent}
            <span className="ml-1 text-[10.5px] text-accentGold">({copy.consentRequired})</span>
            <span className="mt-2 block text-[10.5px] text-inkFaint">{copy.consentNote}</span>
          </span>
        </label>
        {errors.consent && <FieldError>{errors.consent}</FieldError>}
      </div>

      {formError && (
        <p role="status" className="mt-3 text-[11.5px] text-[#A6543F]">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-3 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90 active:scale-[0.995] disabled:cursor-not-allowed disabled:bg-ink/60"
      >
        {submitting ? (
          copy.submitting
        ) : (
          <>
            <Send className="h-3.5 w-3.5" />
            {copy.submit}
          </>
        )}
      </button>

      <p className="mt-3 text-center text-[10.5px] leading-relaxed text-inkFaint">{copy.note}</p>
    </form>
  );
}

function FieldError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-1.5 text-[11px] leading-relaxed text-[#A6543F]">
      {children}
    </p>
  );
}
