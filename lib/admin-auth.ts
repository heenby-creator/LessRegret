/**
 * 사연 관리자 페이지(`/admin/submissions`) 인증 — 서버 전용.
 *
 * - 비밀번호는 환경변수 `ADMIN_TOKEN` 하나만 쓴다. 비어 있거나 없으면 항상 닫힌 상태(fail-closed).
 * - 비밀번호는 `crypto.timingSafeEqual` 로 상수 시간 비교한다(길이 차이를 숨기려고 SHA-256 해시끼리 비교).
 * - 로그인 성공 시 쿠키에는 토큰 원문이 아니라 `<만료시각>.<HMAC-SHA256 서명>` 만 담는다.
 *   서명 키는 `ADMIN_TOKEN` 이므로, 토큰을 바꾸면 이전 쿠키는 모두 무효가 된다.
 * - 쿠키 속성: HttpOnly · SameSite=Lax · Secure(프로덕션) · Path=/ · Max-Age 12시간.
 */
import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE_NAME = 'lr_admin';
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;

/** 서버에 설정된 관리자 비밀번호(앞뒤 공백 제거). 없거나 비어 있으면 null. */
export function adminToken(): string | null {
  const token = (process.env.ADMIN_TOKEN || '').trim();
  return token.length > 0 ? token : null;
}

export function isAdminConfigured(): boolean {
  return adminToken() !== null;
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

/** 입력한 비밀번호가 ADMIN_TOKEN 과 같은지 — 상수 시간 비교. 미설정이면 항상 false. */
export function verifyAdminPassword(input: unknown): boolean {
  const token = adminToken();
  if (!token || typeof input !== 'string' || input.length === 0) return false;
  return crypto.timingSafeEqual(sha256(input), sha256(token));
}

function signExpiry(exp: number): string {
  const token = adminToken();
  if (!token) return '';
  return crypto
    .createHmac('sha256', token)
    .update(`lessregret-admin-session:v1:${exp}`)
    .digest('base64url');
}

/** 새 세션 쿠키 값(만료시각.서명)과 Max-Age(초). 미설정이면 null. */
export function createAdminSession(): { value: string; maxAge: number } | null {
  if (!isAdminConfigured()) return null;
  const exp = Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS;
  return { value: `${exp}.${signExpiry(exp)}`, maxAge: ADMIN_SESSION_TTL_SECONDS };
}

/** 쿠키 값의 서명·만료를 확인한다. 미설정·변조·만료 모두 false. */
export function verifyAdminSession(cookieValue: string | undefined | null): boolean {
  if (!cookieValue || !isAdminConfigured()) return false;
  const dot = cookieValue.indexOf('.');
  if (dot <= 0) return false;
  const expPart = cookieValue.slice(0, dot);
  const sigPart = cookieValue.slice(dot + 1);
  if (!/^\d+$/.test(expPart) || !sigPart) return false;

  const exp = Number(expPart);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(exp) || exp <= now) return false;

  const expected = signExpiry(exp);
  const given = Buffer.from(sigPart, 'utf8');
  const wanted = Buffer.from(expected, 'utf8');
  if (given.length !== wanted.length) return false;
  return crypto.timingSafeEqual(given, wanted);
}

/** 요청 쿠키로 관리자 인증 여부를 본다. */
export function isAdminRequest(request: NextRequest): boolean {
  return verifyAdminSession(request.cookies.get(ADMIN_COOKIE_NAME)?.value);
}

/** 쿠키 옵션 — 발급·삭제가 같은 속성을 쓰도록 한 곳에 둔다. */
export function adminCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

/** 레이트리밋·기록용 클라이언트 IP. */
export function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'local';
}
