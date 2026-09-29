import Link from "next/link";
import { notFound } from "next/navigation";

import { createTopicAction } from "@/app/actions";
import { Composer } from "@/components/forum/composer";
import { TopicListItem } from "@/components/forum/topic-list-item";
import { SubmitButton } from "@/components/ui/submit-button";
import { getCurrentUser } from "@/lib/auth";
import { getCategoryPage } from "@/lib/forum-core";
import { canPostInCategory } from "@/lib/permissions";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const data = await getCategoryPage(slug, user);

  if (!data) {
    notFound();
  }

  const canPost = user ? canPostInCategory(user, data.category) : false;

  return (
    <div className="space-y-8">
      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <div
          className="mb-4 inline-flex rounded-full px-3 py-1 text-xs font-semibold text-white"
          style={{ backgroundColor: data.category.color }}
        >
          {data.category.visibility.toLowerCase()}
        </div>
        <h1 className="text-4xl font-black tracking-tight text-slate-950">{data.category.name}</h1>
        <p className="mt-3 max-w-3xl text-base text-slate-600">{data.category.description}</p>
        <div className="mt-5 flex flex-wrap gap-3 text-sm text-slate-600">
          <span>Minimum trust to post: {data.category.minTrustLevelToPost}</span>
          <span>Required tags: {data.category.requireTagCount}</span>
          <span>Moderators: {data.category.moderators.length}</span>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">Topics</h2>
        {data.topics.map((topic) => (
          <TopicListItem key={topic.id} topic={topic} />
        ))}
      </section>

      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">Start a Topic</h2>
        {!user ? (
          <p className="mt-3 text-sm text-slate-600">
            <Link href="/login" className="font-semibold text-emerald-800">
              Log in
            </Link>{" "}
            to start a discussion.
          </p>
        ) : canPost ? (
          <form action={createTopicAction} className="mt-5 space-y-4">
            <input type="hidden" name="categoryId" value={data.category.id} />
            <input
              name="title"
              placeholder="Topic title"
              className="w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3"
            />
            <div className="flex flex-wrap gap-2">
              {data.tags.map((tag) => (
                <label
                  key={tag.id}
                  className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-slate-50 px-3 py-2 text-sm"
                >
                  <input type="checkbox" name="tagIds" value={tag.id} />
                  <span>#{tag.name}</span>
                </label>
              ))}
            </div>
            <Composer
              storageKey={`draft:new-topic:${data.category.slug}`}
              placeholder="Write the opening post in Markdown."
            />
            <SubmitButton className="rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
              Publish Topic
            </SubmitButton>
          </form>
        ) : (
          <p className="mt-3 text-sm text-slate-600">
            Your current account cannot post in this category yet.
          </p>
        )}
      </section>
    </div>
  );
}
