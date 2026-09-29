import { notFound } from "next/navigation";

import {
  createReplyAction,
  deletePostAction,
  flagContentAction,
  recoverPostAction,
  toggleBookmarkAction,
  toggleLikeAction,
} from "@/app/actions";
import { PostCard } from "@/components/forum/post-card";
import { TagPill } from "@/components/forum/tag-pill";
import { Composer } from "@/components/forum/composer";
import { SubmitButton } from "@/components/ui/submit-button";
import { getCurrentUser } from "@/lib/auth";
import { getTopicPage } from "@/lib/forum-core";

export default async function TopicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const data = await getTopicPage(slug, user);

  if (!data) {
    notFound();
  }

  const path = `/t/${data.topic.slug}`;
  const reactionSet = new Set(data.viewerReactionPostIds);
  const bookmarkSet = new Set(data.viewerBookmarks.map((bookmark) => bookmark.targetId));

  return (
    <div className="space-y-8">
      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold text-white"
            style={{ backgroundColor: data.topic.category.color }}
          >
            {data.topic.category.name}
          </span>
          {data.topic.tags.map(({ tag }) => (
            <TagPill key={tag.id} slug={tag.slug} name={tag.name} color={tag.color} />
          ))}
        </div>
        <h1 className="text-4xl font-black tracking-tight text-slate-950">{data.topic.title}</h1>
        <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-600">
          <span>{data.topic.replyCount} replies</span>
          <span>{data.topic.viewCount + 1} views</span>
          <span>{data.topic.pinned ? "Pinned" : "Open discussion"}</span>
        </div>
      </section>

      <section className="space-y-4">
        {data.topic.posts.map((post) => (
          <div key={post.id} className="space-y-3">
            <PostCard
              post={post}
              canModerate={data.viewerCanModerate}
              liked={reactionSet.has(post.id)}
              bookmarked={bookmarkSet.has(post.id)}
              path={path}
              likeAction={toggleLikeAction}
              bookmarkAction={toggleBookmarkAction}
              deleteAction={deletePostAction}
              recoverAction={recoverPostAction}
            />
            {user ? (
              <form action={flagContentAction} className="px-2">
                <input type="hidden" name="postId" value={post.id} />
                <input type="hidden" name="path" value={path} />
                <input type="hidden" name="reasonCode" value="community_flag" />
                <button className="text-xs font-semibold text-slate-500 hover:text-slate-800">
                  Flag post
                </button>
              </form>
            ) : null}
          </div>
        ))}
      </section>

      <section className="rounded-[2.5rem] border border-black/10 bg-white/90 p-6 shadow-sm shadow-emerald-950/5">
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">Reply to Topic</h2>
        {user ? (
          <form action={createReplyAction} className="mt-5 space-y-4">
            <input type="hidden" name="topicId" value={data.topic.id} />
            <Composer
              storageKey={`draft:reply:${data.topic.id}`}
              placeholder="Reply with context, evidence, and specifics."
              minRows={7}
            />
            <SubmitButton className="rounded-full bg-emerald-900 px-5 py-3 font-semibold text-white">
              Post Reply
            </SubmitButton>
          </form>
        ) : (
          <p className="mt-3 text-sm text-slate-600">Log in to join the discussion.</p>
        )}
      </section>
    </div>
  );
}
