/**
 * 카드 이야기 본문.
 *
 * 106번 이후 카드는 `storyKo`·`storyEn`을 `\n\n`으로 정확히 3단락
 * (① 도입 사례 · ② 데이터·통계 또는 인용 근거 · ③ 사례자의 선택·마무리 행동)으로 나누어 둔다.
 * 3단락이면 2단락을 연한 배경 박스로 구분해, 바로 아래의 금색 세로선 인용구(blockquote)와
 * 시각적으로 겹치지 않게 한다. 3단락이 아닌 기존 카드(01~105)는 예전과 같은 단일 <p>로 그린다.
 *
 * `variant`: 'detail' = 카드 상세 페이지 본문 크기, 'deck' = 카드 덱 뒷면 크기.
 */
export function StoryBody({
  text,
  variant = 'detail',
}: {
  text: string;
  variant?: 'detail' | 'deck';
}) {
  const paragraphs = text
    .split('\n\n')
    .map((part) => part.trim())
    .filter(Boolean);

  if (paragraphs.length !== 3) {
    // 기존 105장(단일 문단)과 100% 호환 — 원래 쓰던 클래스 그대로.
    return (
      <p
        className={
          variant === 'detail'
            ? 'font-serif text-[15px] leading-[1.95] text-ink/85 whitespace-pre-line'
            : 'font-serif text-[13.5px] sm:text-[14px] leading-[1.85] text-ink/85 whitespace-pre-line'
        }
      >
        {text}
      </p>
    );
  }

  const [intro, evidence, ending] = paragraphs;

  if (variant === 'detail') {
    return (
      <div className="space-y-4">
        <p className="font-serif text-[15px] leading-[1.95] text-ink/85 whitespace-pre-line">
          {intro}
        </p>
        <p className="rounded-xl bg-paperMuted/55 border border-borderSoft/70 px-4 py-3 font-sans text-[13.5px] leading-[1.85] text-ink/85 whitespace-pre-line">
          {evidence}
        </p>
        <p className="font-serif text-[15px] leading-[1.95] text-ink/85 whitespace-pre-line">
          {ending}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <p className="font-serif text-[13.5px] sm:text-[14px] leading-[1.85] text-ink/85 whitespace-pre-line">
        {intro}
      </p>
      <p className="rounded-xl bg-paperMuted/55 border border-borderSoft/70 px-3.5 py-2.5 font-sans text-[12.5px] sm:text-[13px] leading-[1.8] text-ink/85 whitespace-pre-line">
        {evidence}
      </p>
      <p className="font-serif text-[13.5px] sm:text-[14px] leading-[1.85] text-ink/85 whitespace-pre-line">
        {ending}
      </p>
    </div>
  );
}
