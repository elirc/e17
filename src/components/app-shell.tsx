import Link from "next/link";

import { type CurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/permissions";

export function AppShell({
  user,
  children,
}: {
  user: CurrentUser | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.18),_transparent_35%),linear-gradient(180deg,_#f7f6ef_0%,_#f2efe7_45%,_#ece8dc_100%)] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-black/5 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-[1.5rem] bg-emerald-900 text-lg font-black text-white">
              P
            </div>
            <div>
              <div className="font-mono text-xs uppercase tracking-[0.25em] text-emerald-700">
                Pulse Forum
              </div>
              <div className="text-lg font-semibold tracking-tight">Long-form community threads</div>
            </div>
          </Link>
          <nav className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <Link href="/search" className="rounded-full px-4 py-2 hover:bg-black/5">
              Search
            </Link>
            {user ? (
              <>
                <Link href="/notifications" className="rounded-full px-4 py-2 hover:bg-black/5">
                  Notifications
                </Link>
                <Link href="/messages" className="rounded-full px-4 py-2 hover:bg-black/5">
                  Messages
                </Link>
                <Link href={`/u/${user.username}`} className="rounded-full px-4 py-2 hover:bg-black/5">
                  {user.displayName || user.username}
                </Link>
                {isStaff(user) ? (
                  <>
                    <Link href="/moderation" className="rounded-full px-4 py-2 hover:bg-black/5">
                      Queue
                    </Link>
                    <Link href="/admin" className="rounded-full bg-emerald-900 px-4 py-2 text-white">
                      Admin
                    </Link>
                  </>
                ) : null}
              </>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-4 py-2 hover:bg-black/5">
                  Login
                </Link>
                <Link href="/register" className="rounded-full bg-emerald-900 px-4 py-2 text-white">
                  Join
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
