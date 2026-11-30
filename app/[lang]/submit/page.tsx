import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import StoryForm from '@/components/StoryForm';
import { SITE_URL } from '@/lib/categories';
import { STORY_MAX_LENGTH, STORY_MIN_LENGTH } from '@/lib/story';

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const isKo = params.lang !== 'en';
  const title = isKo ? '사연 보내기' : 'Share your story';
  const description = isKo
    ? `당신의 후회 사연을 들려주세요. 채택된 사연은 익명으로 다듬어 카드 한 장이 됩니다. (${STORY_MIN_LENGTH}~${STORY_MAX_LENGTH}자)`
    : `Tell us a regret you learned from. Chosen stories become a card, with names and details left out. (${STORY_MIN_LENGTH}–${STORY_MAX_LENGTH} characters)`;

  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${params.lang}/submit`,
      languages: {
        ko: `${SITE_URL}/ko/submit`,
        en: `${SITE_URL}/en/submit`,
      },
    },
    openGraph: {
      type: 'website',
      title,
      description,
      url: `${SITE_URL}/${params.lang}/submit`,
      siteName: 'Less Regret',
      locale: isKo ? 'ko_KR' : 'en_US',
    },
  };
}

export default function SubmitPage({ params }: { params: { lang: string } }) {
  const isKo = params.lang !== 'en';

  return (
    <article className="mx-auto w-full max-w-xl px-5 pb-14 pt-6">
      <Link
        href={`/${params.lang}`}
        className="inline-flex items-center gap-1.5 text-[11.5px] text-inkMuted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {isKo ? '카드 덱으로' : 'Back to the deck'}
      </Link>

      <header className="mt-5">
        <p className="text-[10px] font-semibold tracking-[0.16em] text-accentGold">
          {isKo ? '당신의 이야기' : 'YOUR STORY'}
        </p>
        <h1 className="mt-2 font-serif text-[21px] font-semibold leading-[1.42] text-ink">
          {isKo ? (
            '당신의 후회 사연을 들려주세요'
          ) : (
            <>
              Tell us a regret
              <br />
              you learned from
            </>
          )}
        </h1>
        <p className="mt-3 font-serif text-[13px] leading-[1.85] text-ink/80">
          {isKo
            ? '카드는 먼저 살아본 사람들의 목소리로 채워집니다. 당신의 한 가지 후회가 누군가의 오늘을 조금 가볍게 만들 수 있어요.'
            : 'Every card begins with a voice of someone who lived it first. One regret of yours can make someone else’s day a little lighter.'}
        </p>
      </header>

      <StoryForm lang={isKo ? 'ko' : 'en'} />
    </article>
  );
}
