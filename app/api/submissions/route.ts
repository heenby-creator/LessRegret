import { NextRequest, NextResponse } from 'next/server';
import { insertSubmission, takeRateLimit } from '@/lib/db';
import {
  parseSubmission,
  STORY_RATE_LIMIT,
  STORY_RATE_WINDOW_MS,
  SUBMISSION_ERROR_MESSAGES,
} from '@/lib/story';

/**
 * 3단계 — 큐레이션 사연 제보 접수.
 *
 * 클라이언트(lib/story.ts 의 parseSubmission)와 같은 규칙으로 서버에서 한 번 더 검증한다.
 * 저장은 Neon Postgres 가 연결돼 있으면 실DB, 미연결(로컬 미리보기)이면 인메모리로 간다
 * — 응답의 `storage` 로 어느 쪽인지 돌려준다.
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 본문 최대 500자(한글 3바이트) + 나머지 필드를 넉넉히 담는 상한. */
const MAX_BODY_BYTES = 8 * 1024;

export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return NextResponse.json({ error: 'invalid_content_type' }, { status: 415 });
  }
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'too_large' }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsed = parseSubmission(body);
  if (!parsed.ok) {
    const lang = (body as { lang?: unknown })?.lang === 'en' ? 'en' : 'ko';
    return NextResponse.json(
      {
        error: parsed.code,
        field: parsed.field,
        message: SUBMISSION_ERROR_MESSAGES[parsed.code][lang],
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const ip = clientIp(request);
  if (!takeRateLimit(`submission-ip:${ip}`, STORY_RATE_LIMIT, STORY_RATE_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'rate_limited' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const result = await insertSubmission(parsed.value);

  return NextResponse.json(
    { ok: true, id: result.submission.id, status: result.submission.status, storage: result.storage },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'local';
}
