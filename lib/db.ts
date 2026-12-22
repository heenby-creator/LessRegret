/**
 * LessRegret 저장소 — 2단계 카드별 '나도 공감해요' 수·'오늘 나의 한 줄 다짐' 과
 * 3단계 '큐레이션 사연 제보함'(story_submissions).
 *
 * 1) DATABASE_URL 또는 POSTGRES_URL 이 있으면 Neon Postgres(@neondatabase/serverless)로 간다.
 *    스키마는 sql/schema.sql 과 같고, 첫 요청에서 IF NOT EXISTS 로 한 번 확인한다.
 * 2) 환경변수가 없는 로컬 미리보기/개발 환경(그리고 DB 가 응답하지 않을 때)은
 *    프로세스 안의 인메모리 저장소로 안전하게 넘어간다. 이때도 화면과 API 는 똑같이
 *    동작하고 500 을 내지 않는다. (서버를 다시 시작하면 초기화된다)
 *
 * 저장소 선택 결과는 모든 응답의 `storage` 필드('postgres' | 'memory')로 돌려준다.
 */
import { neon } from '@neondatabase/serverless';
import type { SubmissionStatus } from '@/lib/story';

export type StorageMode = 'postgres' | 'memory';

export interface StoredPledge {
  id: string;
  cardId: string;
  lang: string;
  text: string;
  createdAt: string;
}

export interface InteractionsPayload {
  empathyCount: number;
  pledges: StoredPledge[];
  storage: StorageMode;
}

/** 3단계 — 사연 제보 한 건. */
export interface StoredSubmission {
  id: string;
  lang: string;
  category: string;
  ageGroup: string;
  story: string;
  takeaway: string | null;
  contact: string | null;
  status: string;
  createdAt: string;
}

/** 저장 직전의 제보 값 — 검증·정리(lib/story.ts)를 마친 뒤에만 넘어온다. */
export interface NewSubmission {
  lang: string;
  category: string;
  ageGroup: string;
  story: string;
  takeaway: string;
  contact: string;
}

const CONNECTION_STRING = (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
export const hasDatabase = CONNECTION_STRING.length > 0;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS card_empathies (
     card_id    TEXT        PRIMARY KEY,
     count      INTEGER     NOT NULL DEFAULT 0,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE TABLE IF NOT EXISTS card_pledges (
     id         BIGSERIAL   PRIMARY KEY,
     card_id    TEXT        NOT NULL,
     lang       TEXT        NOT NULL DEFAULT 'ko',
     text       TEXT        NOT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS card_pledges_card_lang_created_idx
     ON card_pledges (card_id, lang, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS story_submissions (
     id         BIGSERIAL   PRIMARY KEY,
     lang       TEXT        NOT NULL DEFAULT 'ko',
     category   TEXT        NOT NULL,
     age_group  TEXT        NOT NULL,
     story      TEXT        NOT NULL,
     takeaway   TEXT,
     contact    TEXT,
     status     TEXT        NOT NULL DEFAULT 'pending',
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS story_submissions_created_idx
     ON story_submissions (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS story_submissions_status_created_idx
     ON story_submissions (status, created_at DESC)`,
];

type SqlClient = ReturnType<typeof neon>;

/** Next.js 개발 모드의 HMR·서버리스 인스턴스 사이에서 살아남도록 globalThis 에 둔다. */
interface MemoryStore {
  empathies: Map<string, number>;
  pledges: { id: number; cardId: string; lang: string; text: string; createdAt: string }[];
  nextPledgeId: number;
  submissions: {
    id: number;
    lang: string;
    category: string;
    ageGroup: string;
    story: string;
    takeaway: string | null;
    contact: string | null;
    status: string;
    createdAt: string;
  }[];
  nextSubmissionId: number;
  /** 레이트리밋 기록: key → 요청 시각(ms) 목록 */
  rate: Map<string, number[]>;
}

const globalForStore = globalThis as unknown as {
  __lrInteractions?: MemoryStore;
  __lrSql?: SqlClient;
  __lrSchemaReady?: Promise<boolean>;
};

function memory(): MemoryStore {
  if (!globalForStore.__lrInteractions) {
    globalForStore.__lrInteractions = {
      empathies: new Map(),
      pledges: [],
      nextPledgeId: 1,
      submissions: [],
      nextSubmissionId: 1,
      rate: new Map(),
    };
  }
  return globalForStore.__lrInteractions;
}

function getSql(): SqlClient | null {
  if (!hasDatabase) return null;
  if (!globalForStore.__lrSql) {
    globalForStore.__lrSql = neon(CONNECTION_STRING);
  }
  return globalForStore.__lrSql;
}

/** 첫 DB 호출 전에 스키마를 한 번 확인한다. 실패하면 false — 호출부가 인메모리로 넘어간다. */
function ensureSchema(sql: SqlClient): Promise<boolean> {
  if (!globalForStore.__lrSchemaReady) {
    globalForStore.__lrSchemaReady = (async () => {
      try {
        for (const statement of SCHEMA_STATEMENTS) {
          await sql.query(statement);
        }
        return true;
      } catch (error) {
        console.warn('[lessregret] Postgres 스키마 준비 실패 — 인메모리 저장소로 동작합니다.', error);
        return false;
      }
    })();
  }
  return globalForStore.__lrSchemaReady;
}

function iso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? new Date().toISOString() : new Date(parsed).toISOString();
  }
  return new Date().toISOString();
}

/* ── 인메모리 구현 ───────────────────────────────────────────── */

function memoryInteractions(cardId: string, lang: string, limit: number): InteractionsPayload {
  const store = memory();
  const pledges = store.pledges
    .filter((p) => p.cardId === cardId && p.lang === lang)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id))
    .slice(0, limit)
    .map((p) => ({ id: String(p.id), cardId: p.cardId, lang: p.lang, text: p.text, createdAt: p.createdAt }));

  return {
    empathyCount: store.empathies.get(cardId) ?? 0,
    pledges,
    storage: 'memory',
  };
}

/* ── 공개 API ────────────────────────────────────────────────── */

/** 카드의 공감 수 + 최근 한 줄 다짐(최신 limit 개, 해당 언어만). */
export async function getInteractions(
  cardId: string,
  lang: string,
  limit = 20
): Promise<InteractionsPayload> {
  const sql = getSql();
  if (!sql || !(await ensureSchema(sql))) {
    return memoryInteractions(cardId, lang, limit);
  }

  try {
    const empathyRows = (await sql`
      SELECT count FROM card_empathies WHERE card_id = ${cardId}
    `) as { count: number }[];

    const pledgeRows = (await sql`
      SELECT id, card_id, lang, text, created_at
        FROM card_pledges
       WHERE card_id = ${cardId} AND lang = ${lang}
       ORDER BY created_at DESC, id DESC
       LIMIT ${limit}
    `) as { id: string | number; card_id: string; lang: string; text: string; created_at: unknown }[];

    return {
      empathyCount: Number(empathyRows[0]?.count ?? 0),
      pledges: pledgeRows.map((row) => ({
        id: String(row.id),
        cardId: row.card_id,
        lang: row.lang,
        text: row.text,
        createdAt: iso(row.created_at),
      })),
      storage: 'postgres',
    };
  } catch (error) {
    console.warn('[lessregret] 공감·다짐 조회 실패 — 인메모리 저장소로 응답합니다.', error);
    return memoryInteractions(cardId, lang, limit);
  }
}

/** 공감 수를 1 올리고 새 값을 돌려준다. */
export async function addEmpathy(cardId: string): Promise<{ empathyCount: number; storage: StorageMode }> {
  const sql = getSql();
  if (!sql || !(await ensureSchema(sql))) {
    const store = memory();
    const next = (store.empathies.get(cardId) ?? 0) + 1;
    store.empathies.set(cardId, next);
    return { empathyCount: next, storage: 'memory' };
  }

  try {
    const rows = (await sql`
      INSERT INTO card_empathies (card_id, count, updated_at)
      VALUES (${cardId}, 1, NOW())
      ON CONFLICT (card_id)
      DO UPDATE SET count = card_empathies.count + 1, updated_at = NOW()
      RETURNING count
    `) as { count: number }[];
    return { empathyCount: Number(rows[0]?.count ?? 1), storage: 'postgres' };
  } catch (error) {
    console.warn('[lessregret] 공감 저장 실패 — 인메모리 저장소로 기록합니다.', error);
    const store = memory();
    const next = (store.empathies.get(cardId) ?? 0) + 1;
    store.empathies.set(cardId, next);
    return { empathyCount: next, storage: 'memory' };
  }
}

/** 한 줄 다짐을 저장한다. text 는 호출 전에 검증·정리된 값이어야 한다. */
export async function addPledge(
  cardId: string,
  lang: string,
  text: string
): Promise<{ pledge: StoredPledge; storage: StorageMode }> {
  const sql = getSql();
  if (!sql || !(await ensureSchema(sql))) {
    const store = memory();
    const id = store.nextPledgeId++;
    const createdAt = new Date().toISOString();
    store.pledges.push({ id, cardId, lang, text, createdAt });
    return { pledge: { id: String(id), cardId, lang, text, createdAt }, storage: 'memory' };
  }

  try {
    const rows = (await sql`
      INSERT INTO card_pledges (card_id, lang, text)
      VALUES (${cardId}, ${lang}, ${text})
      RETURNING id, card_id, lang, text, created_at
    `) as { id: string | number; card_id: string; lang: string; text: string; created_at: unknown }[];

    const row = rows[0];
    if (!row) throw new Error('INSERT returned no row');

    return {
      pledge: {
        id: String(row.id),
        cardId: row.card_id,
        lang: row.lang,
        text: row.text,
        createdAt: iso(row.created_at),
      },
      storage: 'postgres',
    };
  } catch (error) {
    console.warn('[lessregret] 다짐 저장 실패 — 인메모리 저장소로 기록합니다.', error);
    const store = memory();
    const id = store.nextPledgeId++;
    const createdAt = new Date().toISOString();
    store.pledges.push({ id, cardId, lang, text, createdAt });
    return { pledge: { id: String(id), cardId, lang, text, createdAt }, storage: 'memory' };
  }
}

/* ── 3단계: 사연 제보 ────────────────────────────────────────── */

function memorySubmission(input: NewSubmission): { submission: StoredSubmission; storage: StorageMode } {
  const store = memory();
  const id = store.nextSubmissionId++;
  const createdAt = new Date().toISOString();
  const row = {
    id,
    lang: input.lang,
    category: input.category,
    ageGroup: input.ageGroup,
    story: input.story,
    takeaway: input.takeaway || null,
    contact: input.contact || null,
    status: 'pending',
    createdAt,
  };
  store.submissions.push(row);
  return {
    submission: { ...row, id: String(id) },
    storage: 'memory',
  };
}

/**
 * 사연 제보를 저장한다. 본문은 호출 전에 lib/story.ts 의 parseSubmission 으로
 * 검증·정리된 값이어야 한다(이 함수는 길이·형태를 다시 보지 않는다).
 */
export async function insertSubmission(
  input: NewSubmission
): Promise<{ submission: StoredSubmission; storage: StorageMode }> {
  const sql = getSql();
  if (!sql || !(await ensureSchema(sql))) {
    return memorySubmission(input);
  }

  try {
    const rows = (await sql`
      INSERT INTO story_submissions (lang, category, age_group, story, takeaway, contact)
      VALUES (${input.lang}, ${input.category}, ${input.ageGroup}, ${input.story},
              ${input.takeaway || null}, ${input.contact || null})
      RETURNING id, lang, category, age_group, story, takeaway, contact, status, created_at
    `) as {
      id: string | number;
      lang: string;
      category: string;
      age_group: string;
      story: string;
      takeaway: string | null;
      contact: string | null;
      status: string;
      created_at: unknown;
    }[];

    const row = rows[0];
    if (!row) throw new Error('INSERT returned no row');

    return {
      submission: {
        id: String(row.id),
        lang: row.lang,
        category: row.category,
        ageGroup: row.age_group,
        story: row.story,
        takeaway: row.takeaway,
        contact: row.contact,
        status: row.status,
        createdAt: iso(row.created_at),
      },
      storage: 'postgres',
    };
  } catch (error) {
    console.warn('[lessregret] 사연 제보 저장 실패 — 인메모리 저장소로 기록합니다.', error);
    return memorySubmission(input);
  }
}

/**
 * 쌓인 제보 수 (상태별). 운영 화면은 아직 없고, 검수·점검용 조회에 쓴다.
 */
export async function countSubmissions(status?: string): Promise<{ count: number; storage: StorageMode }> {
  const sql = getSql();
  if (!sql || !(await ensureSchema(sql))) {
    const store = memory();
    const count = status
      ? store.submissions.filter((s) => s.status === status).length
      : store.submissions.length;
    return { count, storage: 'memory' };
  }

  try {
    const rows = status
      ? ((await sql`
          SELECT COUNT(*)::int AS count FROM story_submissions WHERE status = ${status}
        `) as { count: number }[])
      : ((await sql`SELECT COUNT(*)::int AS count FROM story_submissions`) as { count: number }[]);
    return { count: Number(rows[0]?.count ?? 0), storage: 'postgres' };
  } catch (error) {
    console.warn('[lessregret] 사연 제보 수 조회 실패 — 인메모리 저장소로 응답합니다.', error);
    const store = memory();
    const count = status
      ? store.submissions.filter((s) => s.status === status).length
      : store.submissions.length;
    return { count, storage: 'memory' };
  }
}

/* ── 관리자: 사연 목록·상태 변경 ───────────────────────────── */

export interface ListSubmissionsResult {
  submissions: StoredSubmission[];
  storage: StorageMode;
}

export interface SubmissionCounts {
  total: number;
  pending: number;
  reviewed: number;
  published: number;
  archived: number;
}

/** 사연 목록 — 최신순(created_at DESC, id DESC). 최대 200건. */
export async function listSubmissions(options: {
  status?: SubmissionStatus | null;
  limit?: number;
} = {}): Promise<ListSubmissionsResult> {
  const limit = Math.min(Math.max(1, Math.floor(options.limit ?? 200)), 200);
  const status = options.status ?? null;
  const sql = getSql();
  if (!sql || !(await ensureSchema(sql))) {
    return { submissions: memoryListSubmissions(status, limit), storage: 'memory' };
  }

  try {
    const rows = status
      ? ((await sql`
          SELECT id, lang, category, age_group, story, takeaway, contact, status, created_at
            FROM story_submissions
           WHERE status = ${status}
           ORDER BY created_at DESC, id DESC
           LIMIT ${limit}
        `) as SubmissionRow[])
      : ((await sql`
          SELECT id, lang, category, age_group, story, takeaway, contact, status, created_at
            FROM story_submissions
           ORDER BY created_at DESC, id DESC
           LIMIT ${limit}
        `) as SubmissionRow[]);
    return { submissions: rows.map(submissionFromRow), storage: 'postgres' };
  } catch (error) {
    console.warn('[lessregret] 사연 목록 조회 실패 — 인메모리 저장소로 응답합니다.', error);
    return { submissions: memoryListSubmissions(status, limit), storage: 'memory' };
  }
}

/** 사연 한 건의 상태를 바꾼다. 없는 id 면 submission 은 null. */
export async function updateSubmissionStatus(
  id: string,
  status: SubmissionStatus
): Promise<{ submission: StoredSubmission | null; storage: StorageMode }> {
  const sql = getSql();
  const store = memory();
  if (!sql || !(await ensureSchema(sql))) {
    const row = store.submissions.find((s) => String(s.id) === String(id));
    if (!row) return { submission: null, storage: 'memory' };
    row.status = status;
    return { submission: { ...row, id: String(row.id) }, storage: 'memory' };
  }

  try {
    const rows = (await sql`
      UPDATE story_submissions
         SET status = ${status}
       WHERE id = ${id}::bigint
      RETURNING id, lang, category, age_group, story, takeaway, contact, status, created_at
    `) as SubmissionRow[];
    const row = rows[0];
    if (!row) return { submission: null, storage: 'postgres' };
    return { submission: submissionFromRow(row), storage: 'postgres' };
  } catch (error) {
    console.warn('[lessregret] 사연 상태 변경 실패 — 인메모리 저장소로 시도합니다.', error);
    const row = store.submissions.find((s) => String(s.id) === String(id));
    if (!row) return { submission: null, storage: 'memory' };
    row.status = status;
    return { submission: { ...row, id: String(row.id) }, storage: 'memory' };
  }
}

/** 상태별 사연 수 — 요약 칩에 쓴다. */
export async function countSubmissionsByStatus(): Promise<{
  counts: SubmissionCounts;
  storage: StorageMode;
}> {
  const sql = getSql();
  if (!sql || !(await ensureSchema(sql))) {
    return { counts: memorySubmissionCounts(), storage: 'memory' };
  }

  try {
    const rows = (await sql`
      SELECT status, COUNT(*)::int AS count FROM story_submissions GROUP BY status
    `) as { status: string; count: number }[];
    const counts: SubmissionCounts = { total: 0, pending: 0, reviewed: 0, published: 0, archived: 0 };
    for (const row of rows) {
      const count = Number(row.count ?? 0);
      counts.total += count;
      if (row.status in counts && row.status !== 'total') {
        counts[row.status as keyof SubmissionCounts] = count;
      }
    }
    return { counts, storage: 'postgres' };
  } catch (error) {
    console.warn('[lessregret] 사연 상태별 수 조회 실패 — 인메모리 저장소로 응답합니다.', error);
    return { counts: memorySubmissionCounts(), storage: 'memory' };
  }
}

interface SubmissionRow {
  id: string | number;
  lang: string;
  category: string;
  age_group: string;
  story: string;
  takeaway: string | null;
  contact: string | null;
  status: string;
  created_at: unknown;
}

function submissionFromRow(row: SubmissionRow): StoredSubmission {
  return {
    id: String(row.id),
    lang: row.lang,
    category: row.category,
    ageGroup: row.age_group,
    story: row.story,
    takeaway: row.takeaway,
    contact: row.contact,
    status: row.status,
    createdAt: iso(row.created_at),
  };
}

function memoryListSubmissions(status: SubmissionStatus | null, limit: number): StoredSubmission[] {
  const store = memory();
  return store.submissions
    .filter((s) => !status || s.status === status)
    .slice()
    .sort((a, b) => {
      const at = Date.parse(a.createdAt);
      const bt = Date.parse(b.createdAt);
      if (at !== bt) return bt - at;
      return b.id - a.id;
    })
    .slice(0, limit)
    .map((s) => ({ ...s, id: String(s.id) }));
}

function memorySubmissionCounts(): SubmissionCounts {
  const store = memory();
  const counts: SubmissionCounts = { total: store.submissions.length, pending: 0, reviewed: 0, published: 0, archived: 0 };
  for (const s of store.submissions) {
    if (s.status in counts && s.status !== 'total') {
      counts[s.status as keyof SubmissionCounts] += 1;
    }
  }
  return counts;
}

/* ── 간단한 레이트리밋 (인스턴스 단위) ─────────────────────────
 * IP 기준 요청 시각을 남겨 windowMs 안에 limit 회를 넘으면 막는다.
 * 서버리스 인스턴스마다 따로 세므로 '완전한' 방어는 아니고, 스팸 연타를 막는 최소 장치다.
 */
export function takeRateLimit(key: string, limit: number, windowMs: number): boolean {
  const store = memory();
  const now = Date.now();
  const recent = (store.rate.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    store.rate.set(key, recent);
    return false;
  }
  recent.push(now);
  store.rate.set(key, recent);
  if (store.rate.size > 5000) {
    // 오래된 키가 쌓이면 정리한다.
    store.rate.forEach((times, k) => {
      if (times.every((t) => now - t > windowMs)) store.rate.delete(k);
    });
  }
  return true;
}
