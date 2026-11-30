import { NextRequest, NextResponse } from 'next/server';
import { addPledge, takeRateLimit } from '@/lib/db';
import {
  isCardId,
  normalizeLang,
  normalizePledgeText,
  PLEDGE_MAX_LENGTH,
  validatePledgeText,
} from '@/lib/interactions';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!isCardId(params.id)) {
    return NextResponse.json({ error: 'invalid_card' }, { status: 400 });
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return NextResponse.json({ error: 'invalid_content_type' }, { status: 415 });
  }
  if (Number(request.headers.get('content-length') || 0) > 2048) {
    return NextResponse.json({ error: 'too_large' }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const raw = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const lang = normalizeLang(typeof raw.lang === 'string' ? raw.lang : null);
  const text = normalizePledgeText(raw.text);
  const error = validatePledgeText(text);

  if (error) {
    return NextResponse.json({ error, maxLength: PLEDGE_MAX_LENGTH }, { status: 400 });
  }

  const ip = clientIp(request);
  // 같은 사람이 같은 카드에 연달아 쓰는 것(20초)과, 한 IP 의 도배(10분에 5개)를 막는다.
  if (
    !takeRateLimit(`pledge-card:${ip}:${params.id}`, 1, 20 * 1000) ||
    !takeRateLimit(`pledge-ip:${ip}`, 5, 10 * 60 * 1000)
  ) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const result = await addPledge(params.id, lang, text);
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'local';
}
