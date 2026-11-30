import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/**
 * 3단계 사연 제보함으로 가는 홈 하단 배너.
 * 카드 덱을 다 본 뒤에 눈에 들어오도록, 덱과 같은 폭(max-w-xl)에 톤만 살짝 다른 카드로 둔다.
 */
export default function StoryInvite({ lang }: { lang: string }) {
  const isKo = lang !== 'en';

  return (
    <section className="mx-auto w-full max-w-xl px-4 pb-4 pt-1">
      <Link
        href={`/${lang}/submit`}
        className="group block rounded-2xl border border-borderSoft bg-paperMuted/50 px-5 py-4 transition-colors hover:border-accentGold/55 hover:bg-paperMuted/75 focus:outline-none focus-visible:ring-2 focus-visible:ring-accentGold"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-[9.5px] font-semibold tracking-[0.16em] text-accentGold">
            {isKo ? '당신의 차례' : 'YOUR TURN'}
          </p>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-accentGold">
            {isKo ? '사연 남기기' : 'Share'}
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
        <p className="mt-1.5 font-serif text-[14.5px] leading-snug text-ink">
          {isKo ? '당신의 후회 사연도 들려주세요' : 'Share a regret you learned from'}
        </p>
        <p className="mt-1.5 text-[11px] leading-relaxed text-inkMuted">
          {isKo
            ? '보내주신 사연은 익명으로 다듬어 카드 한 장이 됩니다.'
            : 'Chosen stories become a card, with names and details left out.'}
        </p>
      </Link>
    </section>
  );
}
