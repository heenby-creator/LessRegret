'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Inbox, Lock, LogOut, Mail, RefreshCw } from 'lucide-react';
import { CATEGORY_BY_SLUG } from '@/lib/categories';
import {
  isSubmissionStatus,
  STORY_AGE_GROUPS,
  SUBMISSION_STATUSES,
  SUBMISSION_STATUS_LABELS,
  type SubmissionStatus,
} from '@/lib/story';

/**
 * 사연 관리자 화면(`/admin/submissions`).
 *
 * 인증은 쿠키(서버가 발급한 HttpOnly 서명 쿠키)로만 한다 — 이 컴포넌트는 토큰을 모른다.
 * 첫 진입에 `GET /api/admin/submissions` 로 세션을 확인해, 401 이면 비밀번호 카드를 보여 준다.
 */

interface AdminSubmission {
  id: string;
  lang: string;
  category: string;
  ageGroup: string;
  story: string;
  takeaway: string | null;
  contact: string | null;
  status: string;
  createdAt: string;
}

interface SubmissionCounts {
  total: number;
  pending: number;
  reviewed: number;
  published: number;
  archived: number;
}

type StatusFilter = 'all' | SubmissionStatus;
type View = 'checking' | 'login' | 'list';

const EMPTY_COUNTS: SubmissionCounts = { total: 0, pending: 0, reviewed: 0, published: 0, archived: 0 };

const STATUS_STYLES: Record<SubmissionStatus, string> = {
  pending: 'border-borderSoft bg-paperMuted text-inkMuted',
  reviewed: 'border-amber-200 bg-amber-50 text-amber-800',
  published: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  archived: 'border-stone-200 bg-stone-100 text-stone-500',
};

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  ...SUBMISSION_STATUSES.map((status) => ({ key: status, label: SUBMISSION_STATUS_LABELS[status] })),
];

const kstFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function formatKst(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return kstFormatter.format(date);
}

function categoryName(slug: string): string {
  return CATEGORY_BY_SLUG[slug]?.ko ?? slug;
}

function ageName(value: string): string {
  return STORY_AGE_GROUPS.find((group) => group.value === value)?.ko ?? value;
}

function statusLabel(status: string): string {
  return isSubmissionStatus(status) ? SUBMISSION_STATUS_LABELS[status] : status;
}

function statusStyle(status: string): string {
  return isSubmissionStatus(status) ? STATUS_STYLES[status] : 'border-borderSoft bg-paperMuted text-inkMuted';
}

export default function AdminSubmissionsClient({ initialAuthed }: { initialAuthed: boolean }) {
  const [view, setView] = useState<View>(initialAuthed ? 'checking' : 'login');

  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [filter, setFilter] = useState<StatusFilter>('all');
  const [submissions, setSubmissions] = useState<AdminSubmission[]>([]);
  const [counts, setCounts] = useState<SubmissionCounts>(EMPTY_COUNTS);
  const [storage, setStorage] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadList = useCallback(async (statusFilter: StatusFilter) => {
    setLoadingList(true);
    setListError(null);
    try {
      const query = statusFilter === 'all' ? '' : `?status=${statusFilter}`;
      const response = await fetch(`/api/admin/submissions${query}`, { cache: 'no-store' });
      if (response.status === 401) {
        setView('login');
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        submissions?: AdminSubmission[];
        counts?: SubmissionCounts;
        storage?: string;
      } | null;
      if (!response.ok || !data) {
        setListError('목록을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
        return;
      }
      setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
      setCounts(data.counts ?? EMPTY_COUNTS);
      setStorage(data.storage ?? null);
      setView('list');
    } catch {
      setListError('목록을 불러오지 못했습니다. 네트워크를 확인해 주세요.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (initialAuthed) void loadList('all');
  }, [initialAuthed, loadList]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loggingIn) return;
    if (!password) {
      setLoginError('비밀번호를 입력해 주세요.');
      return;
    }
    setLoggingIn(true);
    setLoginError(null);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        setLoginError(data.message || '로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
        return;
      }
      setPassword('');
      setFilter('all');
      await loadList('all');
    } catch {
      setLoginError('로그인하지 못했습니다. 네트워크를 확인해 주세요.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      /* 쿠키가 남아 있어도 화면은 로그인으로 돌린다 — 다음 요청에서 서버가 다시 판단한다. */
    }
    setSubmissions([]);
    setCounts(EMPTY_COUNTS);
    setStorage(null);
    setFilter('all');
    setListError(null);
    setLoginError(null);
    setView('login');
  };

  const handleFilter = (next: StatusFilter) => {
    if (next === filter) return;
    setFilter(next);
    void loadList(next);
  };

  const handleStatusChange = async (id: string, next: SubmissionStatus) => {
    if (updatingId) return;
    setUpdatingId(id);
    setListError(null);
    try {
      const response = await fetch(`/api/admin/submissions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      if (response.status === 401) {
        setView('login');
        return;
      }
      if (!response.ok) {
        setListError('상태를 바꾸지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
        return;
      }
      await loadList(filter);
    } catch {
      setListError('상태를 바꾸지 못했습니다. 네트워크를 확인해 주세요.');
    } finally {
      setUpdatingId(null);
    }
  };

  /* ── 세션 확인 중 ── */
  if (view === 'checking') {
    return (
      <main className="flex min-h-screen items-center justify-center px-5">
        <div className="text-center">
          <p className="text-[12.5px] text-inkMuted">{listError ?? '불러오는 중…'}</p>
          {listError && (
            <button
              type="button"
              onClick={() => {
                setListError(null);
                void loadList('all');
              }}
              className="mt-3 rounded-full border border-borderSoft px-4 py-1.5 text-[12px] text-inkMuted transition-colors hover:border-ink/25 hover:text-ink"
            >
              다시 시도
            </button>
          )}
        </div>
      </main>
    );
  }

  /* ── 로그인 ── */
  if (view === 'login') {
    return (
      <main className="flex min-h-screen items-center justify-center px-5 py-12">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-[22rem] rounded-2xl border border-borderSoft bg-white/85 px-6 py-8 shadow-[0_1px_3px_rgba(26,24,22,0.05)] sm:px-7"
        >
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accentGold/15">
            <Lock className="h-5 w-5 text-accentGold" strokeWidth={2} />
          </span>
          <p className="mt-4 text-center text-[10px] font-semibold tracking-[0.16em] text-accentGold">
            LESS REGRET · ADMIN
          </p>
          <h1 className="mt-1.5 text-center font-serif text-[20px] font-semibold text-ink">사연 관리</h1>
          <p className="mt-2 text-center text-[12.5px] leading-relaxed text-inkMuted">
            관리자 비밀번호를 입력해 주세요.
          </p>

          <label className="mt-6 block">
            <span className="text-[12px] font-medium text-inkMuted">비밀번호</span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (loginError) setLoginError(null);
              }}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-borderSoft bg-paper px-3.5 py-2.5 text-[14px] text-ink outline-none transition-colors focus:border-ink/40 focus:ring-2 focus:ring-accentGold/20"
            />
          </label>

          {loginError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] leading-relaxed text-red-700"
            >
              {loginError}
            </p>
          )}

          <button
            type="submit"
            disabled={loggingIn}
            className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-ink px-5 py-2.5 text-[13px] font-medium text-paper transition-colors hover:bg-ink/90 disabled:opacity-60"
          >
            {loggingIn ? '확인 중…' : '들어가기'}
          </button>
        </form>
      </main>
    );
  }

  /* ── 목록 ── */
  const countFor = (key: StatusFilter) => (key === 'all' ? counts.total : counts[key]);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-20 pt-6 sm:px-5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-accentGold">LESS REGRET · ADMIN</p>
          <h1 className="mt-1.5 font-serif text-[21px] font-semibold leading-tight text-ink">사연 제보함</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-inkMuted">
            <span>
              접수된 사연 <span className="font-medium text-ink">{counts.total}</span>건
            </span>
            {storage === 'memory' && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] text-amber-800">
                인메모리 저장소 · DB 미연결
              </span>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void loadList(filter)}
            disabled={loadingList}
            className="inline-flex items-center gap-1 rounded-full border border-borderSoft bg-white px-2.5 py-1.5 text-[11.5px] text-inkMuted transition-colors hover:border-ink/25 hover:text-ink disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${loadingList ? 'animate-spin' : ''}`} />
            새로고침
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1 rounded-full border border-borderSoft bg-white px-2.5 py-1.5 text-[11.5px] text-inkMuted transition-colors hover:border-ink/25 hover:text-ink"
          >
            <LogOut className="h-3 w-3" />
            로그아웃
          </button>
        </div>
      </header>

      <div role="group" aria-label="상태 필터" className="mt-4 flex flex-wrap gap-1.5">
        {FILTERS.map((item) => {
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => handleFilter(item.key)}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] transition-colors ${
                active
                  ? 'border-ink bg-ink text-paper'
                  : 'border-borderSoft bg-white text-inkMuted hover:border-ink/25 hover:text-ink'
              }`}
            >
              {item.label}
              <span className={`text-[11px] tabular-nums ${active ? 'text-paper/70' : 'text-inkFaint'}`}>
                {countFor(item.key)}
              </span>
            </button>
          );
        })}
      </div>

      {listError && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-red-700"
        >
          {listError}
        </p>
      )}

      <div className={`mt-4 space-y-3 transition-opacity ${loadingList ? 'opacity-60' : 'opacity-100'}`}>
        {submissions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-borderSoft bg-white/60 px-5 py-14 text-center">
            <Inbox className="mx-auto h-6 w-6 text-inkFaint" />
            <p className="mt-3 text-[13px] text-inkMuted">
              {counts.total === 0 ? '아직 접수된 사연이 없습니다.' : '이 상태의 사연이 없습니다.'}
            </p>
          </div>
        ) : (
          submissions.map((submission) => {
            const updating = updatingId === submission.id;
            return (
              <article
                key={submission.id}
                className="rounded-2xl border border-borderSoft bg-white/85 p-4 shadow-[0_1px_2px_rgba(26,24,22,0.04)] sm:p-5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-[11px] text-paper">
                    #{submission.id}
                  </span>
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold tracking-wide ${
                      submission.lang === 'en'
                        ? 'border-sky-200 bg-sky-50 text-sky-800'
                        : 'border-borderSoft bg-paperMuted text-inkMuted'
                    }`}
                  >
                    {submission.lang === 'en' ? 'EN' : 'KO'}
                  </span>
                  <span className="text-[11.5px] text-inkMuted">
                    {categoryName(submission.category)} · {ageName(submission.ageGroup)}
                  </span>
                  <span
                    className={`ml-auto rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle(
                      submission.status
                    )}`}
                  >
                    {statusLabel(submission.status)}
                  </span>
                </div>

                <p className="mt-1.5 text-[11px] text-inkFaint">접수 {formatKst(submission.createdAt)}</p>

                <p className="mt-3 whitespace-pre-wrap break-words font-serif text-[14.5px] leading-[1.85] text-ink">
                  {submission.story}
                </p>

                {submission.takeaway && (
                  <div className="mt-3 rounded-xl border border-borderSoft bg-paperMuted/50 px-3.5 py-2.5">
                    <p className="text-[10.5px] font-semibold tracking-wide text-accentGold">한 줄 교훈</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink/85">
                      {submission.takeaway}
                    </p>
                  </div>
                )}

                {submission.contact && (
                  <p className="mt-3 flex items-center gap-1.5 text-[12px] text-inkMuted">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-inkFaint" />
                    <span className="break-all">{submission.contact}</span>
                  </p>
                )}

                <div className="mt-4 border-t border-borderSoft pt-3">
                  <p className="text-[10.5px] font-medium text-inkFaint">상태 변경</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {SUBMISSION_STATUSES.map((status) => {
                      const current = submission.status === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          disabled={current || updating}
                          onClick={() => void handleStatusChange(submission.id, status)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${
                            current
                              ? 'border-ink bg-ink text-paper'
                              : 'border-borderSoft bg-paper text-inkMuted hover:border-ink/30 hover:text-ink'
                          } ${updating && !current ? 'opacity-40' : ''} disabled:cursor-default`}
                        >
                          {current && <Check className="h-3 w-3" />}
                          {SUBMISSION_STATUS_LABELS[status]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      <p className="mt-6 text-center text-[11px] text-inkFaint">최신 200건까지 표시합니다.</p>
    </main>
  );
}
