import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  adminCookieOptions,
  clientIp,
  createAdminSession,
  isAdminConfigured,
  verifyAdminPassword,
} from '@/lib/admin-auth';
import { takeRateLimit } from '@/lib/db';

/**
 * 관리자 로그인 — 비밀번호(환경변수 ADMIN_TOKEN)를 확인하고 서명된 세션 쿠키를 발급한다.
 * 미설정이면 503 으로 닫힌 상태를 알린다. 비밀번호·토큰은 응답·로그에 남기지 않는다.
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** 같은 IP 의 비밀번호 시도 제한 (10분에 10번) */
const LOGIN_RATE_LIMIT = 10;
const LOGIN_RATE_WINDOW_MS = 10 * 60 * 1000;

export async function POST(request: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: 'not_configured', message: '서버에 ADMIN_TOKEN 환경변수가 설정되지 않았습니다.' },
      { status: 503, headers: NO_STORE }
    );
  }

  const ip = clientIp(request);
  if (!takeRateLimit(`admin-login:${ip}`, LOGIN_RATE_LIMIT, LOGIN_RATE_WINDOW_MS)) {
    return NextResponse.json(
      { error: 'rate_limited', message: '시도가 너무 많습니다. 잠시 뒤에 다시 시도해 주세요.' },
      { status: 429, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400, headers: NO_STORE });
  }

  const password = (body as { password?: unknown } | null)?.password;
  if (!verifyAdminPassword(password)) {
    return NextResponse.json(
      { error: 'invalid_password', message: '비밀번호가 올바르지 않습니다.' },
      { status: 401, headers: NO_STORE }
    );
  }

  const session = createAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: 'not_configured', message: '서버에 ADMIN_TOKEN 환경변수가 설정되지 않았습니다.' },
      { status: 503, headers: NO_STORE }
    );
  }

  const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
  response.cookies.set(ADMIN_COOKIE_NAME, session.value, adminCookieOptions(session.maxAge));
  return response;
}
