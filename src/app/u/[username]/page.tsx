import { notFound } from "next/navigation";

import { Avatar } from "@/components/avatar";
import { TopicListItem } from "@/components/forum/topic-list-item";
import { Markdown } from "@/lib/markdown";
import { getCurrentUser } from "@/lib/auth";
import { getUserProfile } from "@/lib/forum-core";
import { isStaff } from "@/lib/permissions";

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const viewer = await getCurrentUser();
  const profile = await getUserProfile(username);

  if (!profile) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar
            name={profile.displayName || profile.username}
            imageUrl={profile.avatarUrl}
            size="lg"
          />
          <div>
            <h1 className="text-4xl font-black tracking-tight text-slate-950">
              {profile.displayName || profile.username}
            </h1>
            <p className="mt-2 text-slate-600">@{profile.username}</p>
            {profile.bio ? <p className="mt-3 max-w-3xl text-slate-600">{profile.bio}</p> : null}
            <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-600">
              <span>Trust level {profile.trustLevelLevel}</span>
              <span>{profile.postsCreatedCount} posts</span>
              <span>{profile.topicsCreatedCount} topics</span>
              <span>{profile.likesReceivedCount} likes received</span>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">Recent Topics</h2>
        {profile.authoredTopics.map((topic) => (
          <TopicListItem key={topic.id} topic={topic} />
        ))}
      </section>

      <section className="grid gap-8 lg:grid-cols-[1fr_0.9fr]">
        <div className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-slate-950">Recent Posts</h2>
          {profile.posts.map((post) => (
            <article
              key={post.id}
              className="rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
            >
              <div className="mb-3 text-sm text-slate-500">In {post.topic.title}</div>
              <Markdown content={post.contentMarkdown} />
            </article>
          ))}
        </div>
        {viewer && isStaff(viewer) ? (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Staff Notes</h2>
            {profile.staffNotesAbout.map((note) => (
              <article
                key={note.id}
                className="rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5"
              >
                <div className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
                  By {note.author.displayName || note.author.username}
                </div>
                <p className="text-sm text-slate-700">{note.body}</p>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
