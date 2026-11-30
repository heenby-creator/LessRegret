-- LessRegret 2~3단계 인터랙션 — '나도 공감해요' · '오늘 나의 한 줄 다짐' · '사연 제보함'
-- Neon Postgres 기준. Vercel Postgres/Neon 콘솔의 SQL Editor 나
--   psql "$DATABASE_URL" -f sql/schema.sql
-- 로 한 번 실행하면 된다. (앱은 첫 요청 때 같은 DDL 을 IF NOT EXISTS 로 한 번 더 확인한다)

-- 카드별 공감 수. 카드 한 장 = 한 행.
CREATE TABLE IF NOT EXISTS card_empathies (
  card_id    TEXT        PRIMARY KEY,
  count      INTEGER     NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 한 줄 다짐. 언어(ko/en)별로 나누어 저장하고, 카드·언어·최신순 인덱스로 20개씩 읽는다.
CREATE TABLE IF NOT EXISTS card_pledges (
  id         BIGSERIAL   PRIMARY KEY,
  card_id    TEXT        NOT NULL,
  lang       TEXT        NOT NULL DEFAULT 'ko',
  text       TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS card_pledges_card_lang_created_idx
  ON card_pledges (card_id, lang, created_at DESC);

-- 3단계 큐레이션 사연 제보함.
--   category  : 6대 카테고리 키(love/work/money/family/body/self)
--   age_group : '유년기' | '10대' | '20대' | '30대' | '40대' | '50대' | '60대' | '70대 이상'
--               (제보함 8단계. 카드 덱의 연령 필터와는 별개이며, 8단계 이전 접수분은
--                '20·30대'·'30·40대'·'40·50대'·'50·60대 이상'·'전 연령' 값으로 남아 있다)
--   contact   : 이메일 주소만 담는다(선택). 공개하지 않고 채택 안내에만 쓴다.
--   status    : pending(기본) → 검수 후 featured / archived
CREATE TABLE IF NOT EXISTS story_submissions (
  id         BIGSERIAL   PRIMARY KEY,
  lang       TEXT        NOT NULL DEFAULT 'ko',
  category   TEXT        NOT NULL,
  age_group  TEXT        NOT NULL,
  story      TEXT        NOT NULL,
  takeaway   TEXT,
  contact    TEXT,
  status     TEXT        NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS story_submissions_created_idx
  ON story_submissions (created_at DESC);

CREATE INDEX IF NOT EXISTS story_submissions_status_created_idx
  ON story_submissions (status, created_at DESC);
