import { NextRequest, NextResponse } from 'next/server';
import { getInteractions } from '@/lib/db';
import { isCardId, normalizeLang, PLEDGE_RECENT_LIMIT } from '@/lib/interactions';

/** 카드 페이지는 SSG 그대로 두고, 인터랙션만 매 요청 새로 읽는다. */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  if (!isCardId(params.id)) {
    return NextResponse.json({ error: 'invalid_card' }, { status: 400 });
  }

  const lang = normalizeLang(request.nextUrl.searchParams.get('lang'));
  const data = await getInteractions(params.id, lang, PLEDGE_RECENT_LIMIT);

  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}
