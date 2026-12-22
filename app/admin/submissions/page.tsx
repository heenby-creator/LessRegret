import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import AdminSubmissionsClient from '@/components/AdminSubmissionsClient';
import { ADMIN_COOKIE_NAME, verifyAdminSession } from '@/lib/admin-auth';

export const metadata: Metadata = {
  title: '사연 관리',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

/**
 * 서버에서 세션 쿠키만 확인해 첫 화면을 고른다.
 * - 쿠키 없음/무효 → 로그인 카드를 HTML 에 바로 그린다(사연 데이터는 하나도 싣지 않는다).
 * - 쿠키 유효 → 클라이언트가 `/api/admin/submissions` 로 목록을 불러온다.
 */
export default function AdminSubmissionsPage() {
  const authed = verifyAdminSession(cookies().get(ADMIN_COOKIE_NAME)?.value);
  return <AdminSubmissionsClient initialAuthed={authed} />;
}
