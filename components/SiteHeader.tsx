import Link from 'next/link';
import LanguageSwitch from '@/components/LanguageSwitch';

interface SiteHeaderProps {
  lang: string;
}

export default function SiteHeader({ lang }: SiteHeaderProps) {
  const isKo = lang === 'ko';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-borderSoft bg-paper/85 backdrop-blur-sm">
      <div className="max-w-xl mx-auto w-full px-4 py-3 flex items-center justify-between gap-2">
        <Link
          href={`/${lang}`}
          className="group flex shrink-0 items-center gap-2 sm:gap-2.5"
          aria-label="Less Regret"
        >
          <span className="w-2.5 h-2.5 shrink-0 rounded-full bg-accentGold transition-transform group-hover:scale-125" />
          <span className="flex items-baseline gap-1.5 sm:gap-2.5 leading-none whitespace-nowrap">
            <span className="font-sans text-[20px] sm:text-[24px] font-semibold text-ink">
              <span>Less</span>
              <span className="ml-[0.18em]">Regret</span>
            </span>
            <span aria-hidden="true" className="text-[12px] sm:text-[14px] leading-none text-inkFaint">
              ·
            </span>
            <span className="text-[12px] sm:text-[14px] font-medium leading-none text-inkMuted whitespace-nowrap">
              {isKo ? '후회가 적은 삶' : 'Less Regret Life'}
            </span>
          </span>
        </Link>

        <LanguageSwitch lang={lang} />
      </div>
    </header>
  );
}
