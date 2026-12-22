import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/admin-auth';
import { countSubmissionsByStatus, listSubmissions } from '@/lib/db';
import { isSubmissionStatus, type SubmissionStatus } from '@/lib/story';

/**
 * 관리자 — 접수된 사연 목록.
 * 인증 쿠키가 없으면 401. `?status=pending|reviewed|published|archived` 로 거른다.
 * 응답: { submissions, counts, storage } — 캐시하지 않는다.
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers: NO_STORE });
  }

  const statusParam = request.nextUrl.searchParams.get('status');
  let status: SubmissionStatus | null = null;
  if (statusParam && statusParam !== 'all') {
    if (!isSubmissionStatus(statusParam)) {
      return NextResponse.json({ error: 'invalid_status' }, { status: 400, headers: NO_STORE });
    }
    status = statusParam;
  }

  const [list, countResult] = await Promise.all([
    listSubmissions({ status, limit: 200 }),
    countSubmissionsByStatus(),
  ]);

  return NextResponse.json(
    { submissions: list.submissions, counts: countResult.counts, storage: list.storage },
    { headers: NO_STORE }
  );
}
