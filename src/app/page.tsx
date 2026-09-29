import Link from "next/link";

import { TopicListItem } from "@/components/forum/topic-list-item";
import { getCurrentUser } from "@/lib/auth";
import { getHomepageData } from "@/lib/forum-core";

export default async function HomePage() {
  const user = await getCurrentUser();
  const data = await getHomepageData(user);

  return (
    <div className="space-y-8">
      <section className="hero-grid overflow-hidden rounded-[2.5rem] border border-black/10 bg-white/70 px-6 py-10 shadow-sm shadow-emerald-950/5 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-5">
            <div className="font-mono text-xs uppercase tracking-[0.3em] text-emerald-700">
              Structured discussions for durable communities
            </div>
            <h1 className="max-w-3xl text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">
              Run a forum with real moderation, healthy trust systems, and long-lived threads.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              Pulse Forum brings categories, tags, private messages, notifications,
              trust levels, and staff workflows into one clean, modern platform.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={user ? "/search" : "/register"}
                className="rounded-full bg-emerald-900 px-5 py-3 text-sm font-semibold text-white"
              >
                {user ? "Explore Discussions" : "Create Account"}
              </Link>
              <Link
                href="/admin"
                className="rounded-full border border-black/10 bg-white px-5 py-3 text-sm font-semibold text-slate-800"
              >
                View Admin Surface
              </Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <div className="rounded-[2rem] bg-slate-950 p-5 text-white">
              <div className="text-sm text-white/70">Categories</div>
              <div className="mt-2 text-4xl font-black">{data.categories.length}</div>
            </div>
            <div className="rounded-[2rem] bg-white p-5 shadow-sm shadow-emerald-950/5">
              <div className="text-sm text-slate-500">Unread Notifications</div>
              <div className="mt-2 text-4xl font-black text-slate-950">
                {data.unreadNotificationCount}
              </div>
            </div>
            <div className="rounded-[2rem] bg-emerald-100 p-5 text-emerald-950">
              <div className="text-sm text-emerald-700">Saved Items</div>
              <div className="mt-2 text-4xl font-black">{data.bookmarks.length}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Categories</h2>
            <Link href="/search" className="text-sm font-semibold text-emerald-800">
              Search all
            </Link>
          </div>
          {data.categories.map((category) => (
            <Link
              key={category.id}
              href={`/c/${category.slug}`}
              className="block rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div
                    className="mb-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold text-white"
                    style={{ backgroundColor: category.color }}
                  >
                    {category.visibility.toLowerCase()}
                  </div>
                  <h3 className="text-lg font-semibold">{category.name}</h3>
                  <p className="mt-1 text-sm text-slate-600">{category.description}</p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-black text-slate-950">{category._count.topics}</div>
                  <div className="text-xs text-slate-500">topics</div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="space-y-8">
          <div className="space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Latest Topics</h2>
            <div className="space-y-4">
              {data.latestTopics.map((topic) => (
                <TopicListItem key={topic.id} topic={topic} />
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Trending Now</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {data.trendingTopics.map((topic) => (
                <TopicListItem key={topic.id} topic={topic} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
