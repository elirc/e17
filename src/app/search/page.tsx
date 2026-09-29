import Link from "next/link";

import { TopicListItem } from "@/components/forum/topic-list-item";
import { searchForum } from "@/lib/forum-core";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const results = await searchForum({ q });

  return (
    <div className="space-y-8">
      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">Search</div>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          Find topics, people, and conversations
        </h1>
        <form className="mt-6">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search by keyword, author, or topic title"
            className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
          />
        </form>
      </section>

      <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">Topics</h2>
          {results.topics.map((topic) => (
            <TopicListItem key={topic.id} topic={topic} />
          ))}
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">Users</h2>
          {results.users.map((user) => (
            <Link
              key={user.id}
              href={`/u/${user.username}`}
              className="block rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
            >
              <div className="text-lg font-semibold">{user.displayName || user.username}</div>
              <div className="text-sm text-slate-500">@{user.username}</div>
              {user.bio ? <p className="mt-2 text-sm text-slate-600">{user.bio}</p> : null}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
