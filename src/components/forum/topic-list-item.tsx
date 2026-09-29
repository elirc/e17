import Link from "next/link";

import { TagPill } from "@/components/forum/tag-pill";
import { formatRelativeTime } from "@/lib/utils";

export function TopicListItem({
  topic,
}: {
  topic: {
    title: string;
    slug: string;
    replyCount: number;
    viewCount: number;
    likeCount: number;
    pinned: boolean;
    lastPostedAt: Date;
    category: { name: string; slug: string; color: string };
    author: { username: string; displayName: string | null };
    tags: Array<{ tag: { id: string; slug: string; name: string; color: string } }>;
  };
}) {
  return (
    <article className="rounded-[2rem] border border-black/10 bg-white/90 p-5 shadow-sm shadow-emerald-950/5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link
          href={`/c/${topic.category.slug}`}
          className="rounded-full px-3 py-1 text-xs font-semibold text-white"
          style={{ backgroundColor: topic.category.color }}
        >
          {topic.category.name}
        </Link>
        {topic.pinned ? (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            Pinned
          </span>
        ) : null}
        {topic.tags.map(({ tag }) => (
          <TagPill
            key={tag.id}
            slug={tag.slug}
            name={tag.name}
            color={tag.color}
          />
        ))}
      </div>
      <Link href={`/t/${topic.slug}`} className="block">
        <h3 className="text-lg font-semibold tracking-tight text-slate-950 transition hover:text-emerald-900">
          {topic.title}
        </h3>
      </Link>
      <p className="mt-2 text-sm text-slate-600">
        Started by {topic.author.displayName || topic.author.username} and updated{" "}
        {formatRelativeTime(topic.lastPostedAt)}.
      </p>
      <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium text-slate-500">
        <span>{topic.replyCount} replies</span>
        <span>{topic.viewCount} views</span>
        <span>{topic.likeCount} likes</span>
      </div>
    </article>
  );
}
