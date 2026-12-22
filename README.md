# Less Regret — 후회가 적은 삶

100장의 카드로 만나는 인생 후회 데이터. 카드 앞면은 후킹, 뒷면은 스토리·인용·오늘의 실천.
한국어(`/ko`)와 영어(`/en`)를 완전히 분리해 렌더링한다.

## 스택

- Next.js 14 (App Router) · TypeScript · Tailwind CSS
- 정적 생성(SSG): 카드 100장 × 2개 언어 = 200개 카드 페이지

## 시작하기

```bash
npm install
npm run dev      # http://localhost:3000 → /ko 또는 /en 으로 이동
npm run build    # 카드 데이터 검증(prebuild) + 정적 페이지 생성
npm start
```

## 구조

```
app/
  [lang]/layout.tsx          루트 레이아웃 — <html lang> 서버 렌더링 · 헤더·푸터·메타데이터
  [lang]/page.tsx            카드 덱 (히어로 + CardDeck)
  [lang]/card/[id]/page.tsx  카드 상세 (스토리·인용·출처·이전/다음 + 공감·한 줄 다짐)
  [lang]/submit/page.tsx     사연 제보함 (3단계) — 주제·연령대·사연·한 마디·이메일 주소·동의
  api/cards/[id]/interactions/route.ts  GET 공감 수 + 최근 다짐(언어별 20개)
  api/cards/[id]/empathy/route.ts       POST 공감 +1
  api/cards/[id]/pledges/route.ts       POST 한 줄 다짐 등록
  api/submissions/route.ts               POST 사연 제보 접수
  [lang]/opengraph-image.tsx          홈 공유 이미지 (1200×630)
  [lang]/card/[id]/opengraph-image.tsx 카드 공유 이미지 (사진이 있는 카드는 사진 포함)
  [lang]/not-found.tsx       404
  icon.tsx · apple-icon.tsx · favicon.ico   파비콘
  sitemap.ts                 ko/en + 카드 200개 = 202 URL
  robots.ts
components/
  CardDeck.tsx               6대 카테고리 탭 · 1탭 연령 필터 · 2단계 카드(앞면 고정비율/뒷면 자연높이) · 카톡·링크 공유 · PC 덱/그리드 보기
  CardInteractions.tsx       카드 하단 '나도 공감해요' + '오늘 나의 한 줄 다짐' · 덱 뒷면의 얇은 공감 줄(EmpathyStrip)
  StoryForm.tsx              사연 제보 폼(클라이언트) — 칩·글자 수·동의·감사 화면
  StoryInvite.tsx            홈 덱 아래에서 사연 제보함으로 가는 배너
  SiteHeader.tsx             Less Regret 로고(0.18em 간격) + 언어 전환
lib/
  categories.ts              6대 카테고리 정의 (slug·한/영·톤)
  ages.ts                    1탭 연령 필터 정의 (targetAge 다섯 값 ↔ 칩 매핑)
  cards.ts                   카드 타입·조회 헬퍼·데이터 검증
  interactions.ts            공감·다짐의 공용 규칙(글자 수·정리·검증·상대 시간)
  story.ts                   사연 제보의 공용 규칙(카테고리·연령대 허용값·길이·정리·검증)
  db.ts                      Neon Postgres 연결 + 인메모리 fallback 저장소
  og.ts                      OG 이미지용 폰트 로더·색·헬퍼
assets/og-fonts/             OG 이미지용 Noto Serif KR 서브셋 (400·600)
data/
  cards.json                 100장 카드 원본 (id "01"~"100" — 카드 수는 이 파일이 기준)
scripts/
  check-cards.mjs            빌드 전 데이터 검증 (npm run check:cards)
sql/
  schema.sql                 card_empathies · card_pledges · story_submissions 테이블과 인덱스
public/images/               챕터별 점묘 배경(bg-career·money·family·health·self, 부부) + 육필 편지 원본
```

## 카카오톡 공유 · 카드 넘김 방식

- 공식 Kakao JS SDK v2(`https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js`)를 `app/[lang]/layout.tsx` 에서 `next/script strategy="afterInteractive"` 로 싣고, `CardDeck` 가 마운트될 때 `Kakao.init()` 까지 끝내 둔다. 그래서 첫 탭에서 곧바로 공유 창이 열린다.
- 카드 뒷면 하단은 **[카톡 공유]**(피드 카드 1뭉치 — 제목·인용 한 줄·카드 OG 이미지·[카드 읽기] 버튼)와 **[링크 공유]**(`navigator.share` → 실패 시 클립보드 복사) 두 개다. 모바일 360px 에서는 `앞면·전체 보기` 한 줄, 두 공유 버튼이 반씩 나누는 두 번째 줄로 놓인다.
- SDK 로드 실패·미등록 도메인·예외가 나면 카톡 공유는 링크 공유로 자동 폴백한다.
- JavaScript 키는 웹에 노출되는 공개 키다: `NEXT_PUBLIC_KAKAO_JS_KEY` 환경변수로 바꿀 수 있고, 없으면 코드 기본값(`6db01a6a14725138a28bf18da4c1c44a`)을 쓴다.
- **카카오 디벨로퍼스 > 내 앱 > 플랫폼 > Web 에 `https://www.lessregret.life`(과 Vercel 프리뷰 도메인)을 등록해야** 실제 카톡 공유 창이 뜬다. 이 등록이 빠지면 SDK 가 오류를 내고 링크 공유로 폴백된다.
- 카드는 3D 플립(`rotateY` + `preserve-3d`)을 쓰지 않는다. 3D 레이어 안의 내부 스크롤 박스가 모바일 터치에서 먹통이 되어, 앞면은 고정 비율, 뒷면은 본문 높이만큼 늘어나는 일반 문서 흐름으로 두고 스크롤은 브라우저 전체 화면이 맡는다(전환은 짧은 페이드업).

## Google Analytics 4

- 측정 ID: `G-SE97ZKG31K` (`lib/analytics.ts` 의 `GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GA_ID` 환경변수로 교체 가능).
- `app/[lang]/layout.tsx` 에서 `next/script strategy="afterInteractive"` 로 `gtag.js` 와 `gtag('config', …)` 를 모든 언어·카드 페이지에 싣는다.
- 맞춤 이벤트는 `trackEvent(name, params)` 한 곳을 거친다(`typeof window` · `window.gtag` 가드). gtag 이 없거나 차단돼도 화면 동작은 그대로다.
  - `card_expand` (`card_id`, `category`, `lang`) — 카드 펼치기(앞면 탭·Enter/Space·그리드에서 열기)
  - `share_kakao` · `share_link` (`card_id`, `lang`) — 카톡 공유 / 링크 공유
  - `filter_category` (`category`, `lang`) — 카테고리 필터(전체 포함)
  - `filter_age` (`age`, `lang`) — 연령 필터 칩(`2030`·`3040`·`4050`·`5060`·`all`)
  - `empathy_click` (`card_id`, `lang`) — '나도 공감해요' 클릭
  - `pledge_submit` (`card_id`, `lang`) — 한 줄 다짐 등록 성공
  - `story_submit` (`category`, `age_group`, `lang`, `has_takeaway`) — 사연 제보 접수 성공(본문·이메일 주소는 보내지 않는다)
  - `switch_language` (`to_lang`) — 헤더 KO/EN 전환(실제로 바뀔 때만)
- 새 이벤트를 늘리면 `lib/analytics.ts` 의 `AnalyticsEventMap` 에 모양을 먼저 추가한다(타입이 파라미터를 검사한다).

## 공감 · 한 줄 다짐 (2단계 인터랙션)

- 카드 상세(`/[lang]/card/[id]`)의 '오늘의 실천' 아래에 **나도 공감해요**(`I relate to this`)와 **오늘 나의 한 줄 다짐**(`Today's one-line pledge`)이 들어간다. 덱 뒷면에는 얇은 공감 줄(`EmpathyStrip`)만 두고, 다짐 입력은 상세 페이지(`#pledge`)가 맡는다.
- 카드 페이지는 지금처럼 빌드 때 정적으로 만들어진다(SSG). `CardInteractions` 는 클라이언트 컴포넌트로, 마운트 후 `/api/cards/[id]/interactions` 를 불러 수와 다짐을 채운다.
- API
  - `GET /api/cards/[id]/interactions?lang=ko|en` → `{ empathyCount, pledges: [{ id, text, lang, createdAt }], storage }` (해당 언어의 최신 20개)
  - `POST /api/cards/[id]/empathy` → 공감 +1 (같은 IP·같은 카드는 12시간에 한 번만 증가, 브라우저는 `localStorage` 로 버튼 상태를 기억)
  - `POST /api/cards/[id]/pledges` → `{ lang, text }`. 앞뒤 공백·줄바꿈 정리 후 2~80자, 링크·이메일 차단, IP당 20초/1개·10분/5개 레이트리밋
- 저장소: `DATABASE_URL`(또는 `POSTGRES_URL`)이 있으면 Neon Postgres(`@neondatabase/serverless`)를 쓰고 `sql/schema.sql` 의 테이블을 첫 요청에서 `IF NOT EXISTS` 로 확인한다. 환경변수가 없거나 DB 가 응답하지 않으면 **인메모리 저장소로 자동 fallback** 해 500 없이 화면이 그대로 동작한다(서버 재시작 시 초기화). 응답의 `storage` 가 `postgres`/`memory` 중 무엇인지 알려준다.
- 활성화하려면 Vercel(또는 `.env.local`)에 `DATABASE_URL` 을 넣고 `sql/schema.sql` 을 한 번 실행하면 된다.

## 사연 제보함 (3단계)

- 진입: 홈(`/ko`, `/en`)의 카드 덱 아래, 푸터 위에 조용한 카드형 배너(`StoryInvite`)를 둔다 — `당신의 후회 사연도 들려주세요` / `Share a regret you learned from` → `/[lang]/submit`.
- 제보 페이지(`/[lang]/submit`): 주제 6개 중 택1 칩, 당시 연령대 8개(유년기·10대~70대 이상) 중 택1 칩, 사연 본문(15~500자·글자 수 표시), `그때로 돌아간다면 / 해주고 싶은 한 마디`(선택·120자), `이메일 주소`(선택·100자·비공개, 형식 검증), 익명 가공·카드 소개 동의(필수). 접수되면 감사 화면에서 `홈으로 돌아가기` / `다른 사연 하나 더 남기기`를 준다.
- API: `POST /api/submissions` — `{ lang, category, ageGroup, story, takeaway, contact, consent }`
  - `category` 는 6대 카테고리 키(`love`·`work`·`money`·`family`·`body`·`self`), `ageGroup` 은 `유년기`·`10대`·`20대`·`30대`·`40대`·`50대`·`60대`·`70대 이상` 중 하나. 그 밖의 값은 400(`invalid_category`·`invalid_age`).
  - 본문은 `<>` 와 제어문자를 지우고 문단 줄바꿈만 남긴 뒤 15~500자(코드포인트 기준)로 검사한다. 본문·한 마디의 링크·이메일 주소는 400(`story_link`·`takeaway_link`)으로 막고, 이메일 주소(`contact`) 칸은 선택이라 빈 값을 허용하고, 값이 있으면 100자 이하·표준 형식(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)만 받는다. 어긋나면 400(`invalid_email`, 한국어/영어 `message` 동봉).
  - IP당 10분에 3건 레이트리밋(`story_submit` 이벤트와 별개로 서버에서 강제). 성공 응답은 `{ ok, id, status, storage }`.
- 저장소는 2단계와 같다 — `DATABASE_URL` 이 있으면 Neon Postgres(`story_submissions`), 없으면 인메모리 fallback. `status` 는 접수 시 `pending` 이고 검수 후 `featured`/`archived` 로 바꾼다. 이메일 주소(`contact` 컬럼)는 사이트 어디에도 렌더하지 않는다(채택 안내용).

## OG 이미지 · 파비콘

- `ImageResponse`(next/og, nodejs 런타임)로 1200×630 PNG를 만든다. 카드 이미지는 `generateImageMetadata` 로 카드별 alt 를 붙인다.
- 한글이 깨지지 않도록 `assets/og-fonts/` 의 서브셋 폰트(KS X 1001 2,350자 + 라틴)를 쓴다. 폰트가 번들에 없으면 Google Fonts 원본을 받아 오고, 카드 사진이 번들에 없으면 공개 URL 에서 읽는다.
- 새 카드를 추가해도 폰트 서브셋 범위(일상 한글) 안이면 그대로 렌더된다. 아주 드문 글자가 필요하면 `pyftsubset` 으로 서브셋을 다시 만들 것.
- OG 이미지는 `/[lang]/opengraph-image`, `/[lang]/card/[id]/opengraph-image` 로 서비스되고, 카톡·X·페이스북 미리보기는 이 URL 의 `og:image` 를 쓴다.

## 카드 데이터 규칙

- `id`: 두 자리 숫자 `"01"`~`"99"`, 100장부터는 세 자리 `"100"` (`^\d{2,3}$`) — 01부터 빈틈없이 이어져야 함
- `categorySlug`: `love` · `work` · `money` · `family` · `body` · `self`
- `targetAge`: `20대·30대` · `30대·40대` · `40대·50대` · `50대·60대` · `전 연령` 중 하나. `lib/ages.ts` 의 1탭 연령 필터 칩이 이 값을 그대로 쓰고, `전 연령` 카드는 어느 칩에서나 함께 보인다. 검사 스크립트가 다섯 값 밖의 표기와 카드가 0장인 칩을 오류로 잡는다.
- `title` / `titleEn`: 두 줄 후킹 (`\n` 한 번). 교훈조 금지, 결핍·불안·갈등을 건드리는 문장
- `storyKo` / `storyEn`: 나이·상황·대화·후회의 디테일이 있는 미니 서사
- `quoteKo` / `quoteEn`: 전체 카드 채움 (빈 인용 없음)
- `oneLiner` / `oneLinerEn`: 오늘 바로 하는 실천 한 문장
- `actionTagsKo` / `actionTagsEn`: 3개씩, 영문판은 100% 영어
- `sourceShortKo` / `sourceShortEn`: 카드 앞면에 보이는 짧은 출처 (URL 노출 없음)
- `source` / `sourceEn` · `sourceUrl`: 뒷면·상세 페이지의 전체 출처와 원문 링크

`npm run check:cards` 가 위 규칙을 검사하며, `npm run build` 전에 자동 실행된다.

## 6대 카테고리

| slug | 한국어 | English | 장수 |
|---|---|---|---|
| love | 사랑·결혼 | Marriage & Love | 17 |
| work | 일·커리어 | Work & Career | 16 |
| money | 돈·자산 | Money & Wealth | 16 |
| family | 가족·친구 | Family & Friends | 17 |
| body | 몸·마음 | Body & Mind | 17 |
| self | 나·시간 | Self & Time | 17 |

## 연령대 (targetAge)

1탭 연령 필터의 칩은 카드에 적힌 다섯 값을 그대로 쓴다. `전 연령` 카드는 어느 칩에서나 함께 보인다.

| targetAge | 칩 (ko / en) | 카드 수 | 칩 선택 시 보이는 카드 |
|---|---|---|---|
| 20대·30대 | 20·30대 / 20s–30s | 29 | 44 (29 + 전 연령 15) |
| 30대·40대 | 30·40대 / 30s–40s | 27 | 42 |
| 40대·50대 | 40·50대 / 40s–50s | 22 | 37 |
| 50대·60대 | 50·60대 이상 / 50s–60s+ | 7 | 22 |
| 전 연령 | – | 15 | — |

`50대·60대`(칩 표기 `50·60대 이상` / `50s–60s+`)는 `돈·자산`·`일·커리어` 카드가 없어 그 조합은 빈 결과가 된다. 덱은 이때 “이 조합의 카드는 아직 없어요”와 전체 보기 버튼을 보여 준다.

58번 이후 카드는 공공누리(KOGL) 제1유형 전국 성인문해교육 시화전 수상작을 국가문해교육센터 출처 표기와 함께 수록한 것이다(59~67번 9장은 2026-11 추가). 68~72번 5장(일·커리어 2 · 돈·자산 2 · 몸·마음 1)은 2026-11-19 1회차 추가분이며, 3장은 20·30대 타깃이다. 73~77번 5장(일·커리어 2 · 돈·자산 2 · 몸·마음 1)은 2026-11-23 2회차 추가분으로, 73~76번 4장은 20·30대 타깃이고 77번은 30·40대다. 78~89번 12장(몸·마음 4 · 일·커리어 3 · 돈·자산 3 · 나·시간 2)은 2026-11-26 3회차 추가분으로, 8장이 20·30대 타깃이다. 90~100번 11장(몸·마음 3 · 나·시간 3 · 가족·친구 2 · 일·커리어 1 · 돈·자산 1 · 사랑·결혼 1)은 2026-11-26 4회차 추가분으로 100장을 채웠고, 7장이 20·30대 타깃이다.

## 배포 시 주의 (기존 저장소에서 올릴 때)

이전 버전의 아래 파일이 남아 있으면 빌드가 실패한다. **업로드 전에 삭제**한다.

- `lib/cards.ts`, `lib/i18n.ts`, `lib/site.ts`, `lib/types.ts` (옛 카드 검증 코드 — `A1` 같은 ID를 오류로 판정)
- `app/sitemap.ts`, `app/robots.ts` (옛 `lib/cards.ts` 를 불러다 씀) → 이번 버전 것으로 교체
- `app/page.tsx`, `app/not-found.tsx`, **`app/layout.tsx`** (옛 화면·옛 루트 레이아웃) → 이번 버전에는 없다. `<html>` 은 `app/[lang]/layout.tsx` 가 그린다
- `app/[lang]/card/[id]/opengraph-image.tsx` (옛 공유 이미지 — `lib/cards.ts` 의존)
- `components/Deck.tsx`, `components/ShareBar.tsx`, `components/SetHtmlLang.tsx`, **`components/HtmlLang.tsx`** (옛 카드 화면)
- 최상위 `cards.json` (새 버전은 `data/cards.json` 만 사용)

도메인: `NEXT_PUBLIC_SITE_URL` 환경변수로 canonical 주소의 기준을 바꿀 수 있다 (기본값 `https://www.lessregret.life`). 값이 non-www(`https://lessregret.life`)로 들어와도 `lib/categories.ts` 의 `SITE_URL` 이 www 로 정규화한다 — non-www 는 308 리다이렉트를 타서 카톡 썸네일이 빠지기 때문이다.

## 사연 관리자 페이지 (`/admin/submissions`)

`story_submissions`(Neon Postgres)에 접수된 사연을 직접 열람·관리하는 비공개 화면이다. 공개 페이지(`app/[lang]/*`)와 완전히 분리돼 있고, 검색엔진 색인을 막는다(`noindex, nofollow` · `robots.txt` 의 `Disallow: /admin`). 사이트 헤더·푸터·GA4 는 싣지 않는다.

- **환경변수 `ADMIN_TOKEN`** (서버 전용, Vercel 대시보드에서 설정 후 재배포)
  - 값이 없거나 비어 있으면 항상 닫힌 상태(fail-closed)다 — 로그인은 `503`, 목록 API 는 `401`.
  - 비밀번호는 `POST /api/admin/login` → `crypto.timingSafeEqual` 상수 시간 비교 → 서명된 세션 쿠키를 발급한다.
  - 쿠키(`lr_admin`): 토큰 원문 대신 `<만료시각>.<HMAC-SHA256 서명>` 이 들어가고, `HttpOnly · SameSite=Lax · Secure(프로덕션) · Path=/ · Max-Age 12시간`. `ADMIN_TOKEN` 을 바꾸면 이전 쿠키는 모두 무효가 된다.
  - `POST /api/admin/logout` 은 쿠키를 즉시 만료시킨다. 같은 IP 의 로그인 시도는 10분에 10번으로 제한한다.
  - URL 쿼리(`?token=…`) 인증은 쓰지 않는다.
- **API**: `GET /api/admin/submissions`(인증 필수, `?status=pending|reviewed|published|archived`, 응답 `{ submissions, counts, storage }`, `Cache-Control: no-store`, 최대 200건), `PATCH /api/admin/submissions/[id]`(`{ status }` 변경 — 허용 상태 `pending | reviewed | published | archived`).
- **화면**: 비밀번호 카드 → 로그인 후 전체/대기/검토중/반영완료/보관 필터 칩 + 새로고침·로그아웃 + 카드형 목록(id·접수 일시(KST)·언어·카테고리·연령대·사연 본문·한 줄 교훈·이메일·원탭 상태 변경). 로컬에 DB 가 없으면 인메모리 저장소로 동작하며, 화면에 `인메모리 저장소 · DB 미연결` 배지가 뜬다.
- **확인 방법**: `https://www.lessregret.life/admin/submissions` → 비로그인 시 `GET /api/admin/submissions` 는 `401`. 로그인 후에는 사연이 12시간 동안 보인다(같은 쿠키로 API 가 응답).

관련 파일: `lib/admin-auth.ts`, `lib/db.ts`(`listSubmissions`·`updateSubmissionStatus`·`countSubmissionsByStatus`), `lib/story.ts`(`SUBMISSION_STATUSES`), `app/admin/layout.tsx`, `app/admin/submissions/page.tsx`, `components/AdminSubmissionsClient.tsx`, `app/api/admin/*`, `middleware.ts`(`/admin` 은 언어 리다이렉트 제외), `app/robots.ts`.
