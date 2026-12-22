import { NextResponse } from 'next/server';
import { ADMIN_COOKIE_NAME, adminCookieOptions } from '@/lib/admin-auth';

/** 관리자 로그아웃 — 세션 쿠키를 만료시켜 지운다. */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST() {
  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  response.cookies.set(ADMIN_COOKIE_NAME, '', adminCookieOptions(0));
  return response;
}
