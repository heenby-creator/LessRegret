import { NextRequest, NextResponse } from 'next/server';
import { addEmpathy, getInteractions, takeRateLimit } from '@/lib/db';
import { isCardId } from '@/lib/interactions';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 같은 IP 가 같은 카드에 다시 눌러도 12시간 안에는 한 번만 센다. */
const SAME_CARD_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!isCardId(params.id)) {
    return NextResponse.json({ error: 'invalid_card' }, { status: 400 });
  }

  const ip = clientIp(request);

  // 한 IP 가 여러 카드를 연타하는 경우를 막는 느슨한 상한.
  if (!takeRateLimit(`empathy-burst:${ip}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  if (!takeRateLimit(`empathy:${ip}:${params.id}`, 1, SAME_CARD_COOLDOWN_MS)) {
    const current = await getInteractions(params.id, 'ko', 0);
    return NextResponse.json(
      { empathyCount: current.empathyCount, storage: current.storage, already: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const result = await addEmpathy(params.id);
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'local';
}
