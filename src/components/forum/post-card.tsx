import { Avatar } from "@/components/avatar";
import { Markdown } from "@/lib/markdown";
import { formatRelativeTime } from "@/lib/utils";

export function PostCard({
  post,
  canModerate,
  liked,
  bookmarked,
  path,
  likeAction,
  bookmarkAction,
  deleteAction,
  recoverAction,
}: {
  post: {
    id: string;
    contentMarkdown: string;
    createdAt: Date;
    updatedAt: Date;
    hiddenAt: Date | null;
    deletedAt: Date | null;
    staffOnlyAt: Date | null;
    parentPost?: {
      id: string;
      contentMarkdown: string;
      author: { username: string; displayName: string | null };
    } | null;
    author: {
      username: string;
      displayName: string | null;
      avatarUrl?: string | null;
      trustLevelLevel?: number;
    };
    likeCount: number;
  };
  canModerate: boolean;
  liked: boolean;
  bookmarked: boolean;
  path: string;
  likeAction: (formData: FormData) => Promise<void>;
  bookmarkAction: (formData: FormData) => Promise<void>;
  deleteAction: (formData: FormData) => Promise<void>;
  recoverAction: (formData: FormData) => Promise<void>;
}) {
  return (
    <article
      id={`post-${post.id}`}
      className="rounded-[2rem] border border-black/10 bg-white p-5 shadow-sm shadow-emerald-950/5"
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar
            name={post.author.displayName || post.author.username}
            imageUrl={post.author.avatarUrl}
          />
          <div>
            <div className="font-semibold text-slate-900">
              {post.author.displayName || post.author.username}
            </div>
            <div className="text-xs text-slate-500">
              @{post.author.username} • {formatRelativeTime(post.createdAt)}
            </div>
          </div>
        </div>
        {post.deletedAt ? (
          <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
            Deleted
          </span>
        ) : null}
      </div>
      {post.parentPost ? (
        <div className="mb-4 rounded-[1.25rem] border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          Replying to {post.parentPost.author.displayName || post.parentPost.author.username}
        </div>
      ) : null}
      <Markdown content={post.contentMarkdown} />
      <div className="mt-5 flex flex-wrap gap-2">
        <form action={likeAction}>
          <input type="hidden" name="postId" value={post.id} />
          <input type="hidden" name="path" value={path} />
          <button className="rounded-full bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
            {liked ? "Unlike" : "Like"} ({post.likeCount})
          </button>
        </form>
        <form action={bookmarkAction}>
          <input type="hidden" name="targetId" value={post.id} />
          <input type="hidden" name="targetType" value="POST" />
          <input type="hidden" name="path" value={path} />
          <button className="rounded-full bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
            {bookmarked ? "Bookmarked" : "Bookmark"}
          </button>
        </form>
        {canModerate || !post.deletedAt ? (
          <form action={post.deletedAt ? recoverAction : deleteAction}>
            <input type="hidden" name="postId" value={post.id} />
            <input type="hidden" name="path" value={path} />
            <button className="rounded-full bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
              {post.deletedAt ? "Recover" : "Delete"}
            </button>
          </form>
        ) : null}
      </div>
    </article>
  );
}
