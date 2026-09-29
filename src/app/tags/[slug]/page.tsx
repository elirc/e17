import { notFound } from "next/navigation";

import { TopicListItem } from "@/components/forum/topic-list-item";
import { getCurrentUser } from "@/lib/auth";
import { getTagPage } from "@/lib/forum-core";

export default async function TagPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const data = await getTagPage(slug, user);

  if (!data) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <div
          className="inline-flex rounded-full px-3 py-1 text-xs font-semibold text-white"
          style={{ backgroundColor: data.tag.color }}
        >
          Tag View
        </div>
        <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-950">#{data.tag.name}</h1>
        <p className="mt-2 text-slate-600">{data.tag.description || "Tagged conversations."}</p>
      </section>
      <section className="space-y-4">
        {data.topics.map((topic) => (
          <TopicListItem key={topic.id} topic={topic} />
        ))}
      </section>
    </div>
  );
}
