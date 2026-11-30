-- LessRegret 2단계 인터랙션 — '나도 공감해요' · '오늘 나의 한 줄 다짐'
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
