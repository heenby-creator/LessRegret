import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/admin-auth';
import { updateSubmissionStatus } from '@/lib/db';
import { isSubmissionStatus, SUBMISSION_STATUSES } from '@/lib/story';

/**
 * 관리자 — 사연 한 건의 상태 변경.
 * 본문: { status: 'pending' | 'reviewed' | 'published' | 'archived' }
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers: NO_STORE });
  }

  const id = params.id;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400, headers: NO_STORE });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400, headers: NO_STORE });
  }

  const status = (body as { status?: unknown } | null)?.status;
  if (!isSubmissionStatus(status)) {
    return NextResponse.json(
      { error: 'invalid_status', allowed: SUBMISSION_STATUSES },
      { status: 400, headers: NO_STORE }
    );
  }

  const result = await updateSubmissionStatus(id, status);
  if (!result.submission) {
    return NextResponse.json({ error: 'not_found' }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json(
    { ok: true, submission: result.submission, storage: result.storage },
    { headers: NO_STORE }
  );
}
