import {
  AuditEntityType,
  BookmarkTargetType,
  FlagTargetType,
  NotificationType,
  SubscriptionLevel,
  SubscriptionTargetType,
  TopicState,
} from "@/generated/prisma/enums";
import { type Prisma } from "@/generated/prisma/client";
import { type CurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { ensureForumBootstrapped } from "@/lib/bootstrap";
import { prisma } from "@/lib/db";
import {
  canPostInCategory,
  canViewCategory,
  canModerateCategory,
} from "@/lib/permissions";
import { extractMentions } from "@/lib/markdown";
import {
  createPostSchema,
  createTopicSchema,
  editPostSchema,
  flagSchema,
  notificationPreferenceSchema,
} from "@/lib/validators";
import { slugify, uniqueSlug } from "@/lib/utils";

const categoryCardInclude = {
  _count: {
    select: {
      topics: true,
    },
  },
} satisfies Prisma.CategoryInclude;

const topicListInclude = {
  category: true,
  author: true,
  tags: {
    include: {
      tag: true,
    },
  },
  posts: {
    where: {
      isTopicStarter: true,
    },
    orderBy: {
      position: "asc" as const,
    },
    take: 1,
  },
} satisfies Prisma.TopicInclude;

function countLinks(value: string) {
  return (value.match(/https?:\/\//g) ?? []).length;
}

async function getSettingsMap() {
  const settings = await prisma.siteSetting.findMany();
  return new Map(settings.map((setting) => [setting.key, setting.value]));
}

async function createUniqueTopicSlug(title: string) {
  const base = slugify(title) || "topic";

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = uniqueSlug(base, attempt === 0 ? undefined : String(attempt + 1));
    const existing = await prisma.topic.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }
  }

  return `${base}-${Date.now()}`;
}

function calculateDaysSince(date: Date) {
  return Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000));
}

export function deriveTrustLevel(
  levels: Array<{
    level: number;
    minDaysOnSite: number;
    minPostsRead: number;
    minLikesReceived: number;
    minLikesGiven: number;
    minTopicsCreated: number;
    minPostsCreated: number;
  }>,
  stats: {
    createdAt: Date;
    postsReadCount: number;
    likesReceivedCount: number;
    likesGivenCount: number;
    topicsCreatedCount: number;
    postsCreatedCount: number;
  },
) {
  return levels
    .sort((left, right) => left.level - right.level)
    .reduce((activeLevel, level) => {
      const qualifies =
        calculateDaysSince(stats.createdAt) >= level.minDaysOnSite &&
        stats.postsReadCount >= level.minPostsRead &&
        stats.likesReceivedCount >= level.minLikesReceived &&
        stats.likesGivenCount >= level.minLikesGiven &&
        stats.topicsCreatedCount >= level.minTopicsCreated &&
        stats.postsCreatedCount >= level.minPostsCreated;

      return qualifies ? level.level : activeLevel;
    }, 0);
}

export async function recalculateTrustLevel(userId: string, actorId?: string) {
  await ensureForumBootstrapped();
  const [user, levels] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.trustLevel.findMany({ orderBy: { level: "asc" } }),
  ]);

  const nextLevel = deriveTrustLevel(levels, {
    createdAt: user.createdAt,
    postsReadCount: user.postsReadCount,
    likesReceivedCount: user.likesReceivedCount,
    likesGivenCount: user.likesGivenCount,
    topicsCreatedCount: user.topicsCreatedCount,
    postsCreatedCount: user.postsCreatedCount,
  });

  if (nextLevel === user.trustLevelLevel) {
    return nextLevel;
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { trustLevelLevel: nextLevel },
    });

    await tx.userTrustHistory.create({
      data: {
        userId,
        fromLevel: user.trustLevelLevel,
        toLevel: nextLevel,
        changedById: actorId,
        automatic: !actorId,
        reason: actorId
          ? "Updated by staff."
          : "Automatically recalculated from participation.",
      },
    });
  });

  return nextLevel;
}

async function createNotification(input: {
  userId: string;
  actorId?: string;
  topicId?: string;
  postId?: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  dedupeKey?: string;
}) {
  if (input.dedupeKey) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: input.userId,
        dedupeKey: input.dedupeKey,
      },
    });

    if (existing) {
      return existing;
    }
  }

  return prisma.notification.create({
    data: input,
  });
}

async function notifyPostParticipants(params: {
  actor: CurrentUser;
  topicId: string;
  postId: string;
  content: string;
  parentPostId?: string | null;
}) {
  const topic = await prisma.topic.findUniqueOrThrow({
    where: { id: params.topicId },
    include: {
      author: {
        include: { preferences: true },
      },
    },
  });

  const recipients = new Map<
    string,
    { type: NotificationType; title: string; body: string }
  >();

  if (
    topic.authorId !== params.actor.id &&
    topic.author.preferences?.notifyOnReply !== false
  ) {
    recipients.set(topic.authorId, {
      type: NotificationType.REPLY,
      title: `New reply in ${topic.title}`,
      body: `${params.actor.displayName ?? params.actor.username} replied to a topic you're in.`,
    });
  }

  if (params.parentPostId) {
    const parent = await prisma.post.findUnique({
      where: { id: params.parentPostId },
      include: {
        author: {
          include: { preferences: true },
        },
      },
    });

    if (
      parent &&
      parent.authorId !== params.actor.id &&
      parent.author.preferences?.notifyOnReply !== false
    ) {
      recipients.set(parent.authorId, {
        type: NotificationType.REPLY,
        title: `Someone replied to your post in ${topic.title}`,
        body: `${params.actor.displayName ?? params.actor.username} replied to your post.`,
      });
    }
  }

  const mentionedUsernames = extractMentions(params.content);
  if (mentionedUsernames.length > 0) {
    const users = await prisma.user.findMany({
      where: {
        username: {
          in: mentionedUsernames,
        },
      },
      include: {
        preferences: true,
      },
    });

    for (const user of users) {
      if (user.id === params.actor.id || user.preferences?.notifyOnMention === false) {
        continue;
      }

      recipients.set(user.id, {
        type: NotificationType.MENTION,
        title: `You were mentioned in ${topic.title}`,
        body: `${params.actor.displayName ?? params.actor.username} mentioned you.`,
      });
    }
  }

  const watchers = await prisma.subscription.findMany({
    where: {
      targetType: SubscriptionTargetType.TOPIC,
      targetId: params.topicId,
      level: SubscriptionLevel.WATCHING,
    },
  });

  for (const watcher of watchers) {
    if (watcher.userId === params.actor.id) {
      continue;
    }

    recipients.set(watcher.userId, {
      type: NotificationType.REPLY,
      title: `Watched topic updated: ${topic.title}`,
      body: `${params.actor.displayName ?? params.actor.username} posted a new reply.`,
    });
  }

  for (const [userId, payload] of recipients.entries()) {
    await createNotification({
      userId,
      actorId: params.actor.id,
      topicId: params.topicId,
      postId: params.postId,
      type: payload.type,
      title: payload.title,
      body: payload.body,
      link: `/t/${topic.slug}#post-${params.postId}`,
      dedupeKey: `${payload.type}:${params.postId}:${userId}`,
    });
  }
}

async function validateTopicTags(categoryId: string, tagIds: string[]) {
  const rules = await prisma.categoryTagRule.findMany({
    where: { categoryId },
  });

  const required = rules.filter((rule) => rule.isRequired).map((rule) => rule.tagId);
  const allowed = rules.map((rule) => rule.tagId);

  if (rules.length > 0) {
    for (const tagId of tagIds) {
      if (!allowed.includes(tagId)) {
        throw new Error("One or more selected tags are not allowed in this category.");
      }
    }
  }

  for (const tagId of required) {
    if (!tagIds.includes(tagId)) {
      throw new Error("This category requires specific tags before posting.");
    }
  }
}

async function enforcePostingRules(
  user: CurrentUser,
  category: {
    id: string;
    visibility: "PUBLIC" | "MEMBERS" | "PRIVATE";
    minTrustLevelToPost: number;
  },
  content: string,
) {
  if (!canPostInCategory(user, category)) {
    throw new Error("You cannot post in this category.");
  }

  const settings = await getSettingsMap();
  const maxLinksForNewUsers = Number(settings.get("max_links_for_new_users") ?? 1);

  if (user.trustLevelLevel === 0 && countLinks(content) > maxLinksForNewUsers) {
    throw new Error("New users can only include a limited number of links.");
  }
}

export async function getHomepageData(user: CurrentUser | null) {
  await ensureForumBootstrapped();
  const categories = await prisma.category.findMany({
    include: categoryCardInclude,
    orderBy: [{ sortOrder: "asc" }, { lastTopicAt: "desc" }],
  });

  const visibleCategories = categories.filter((category) => canViewCategory(user, category));
  const visibleCategoryIds = visibleCategories.map((category) => category.id);

  const [latestTopics, trendingTopics, bookmarks, unreadCount] = await Promise.all([
    prisma.topic.findMany({
      where: {
        categoryId: { in: visibleCategoryIds },
        deletedAt: null,
        unlisted: false,
      },
      include: topicListInclude,
      orderBy: [{ pinned: "desc" }, { lastPostedAt: "desc" }],
      take: 8,
    }),
    prisma.topic.findMany({
      where: {
        categoryId: { in: visibleCategoryIds },
        deletedAt: null,
        unlisted: false,
      },
      include: topicListInclude,
      orderBy: [{ viewCount: "desc" }, { likeCount: "desc" }, { lastPostedAt: "desc" }],
      take: 6,
    }),
    user
      ? prisma.bookmark.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          take: 6,
        })
      : [],
    user
      ? prisma.notification.count({
          where: { userId: user.id, readAt: null },
        })
      : 0,
  ]);

  return {
    categories: visibleCategories,
    latestTopics,
    trendingTopics,
    bookmarks,
    unreadNotificationCount: unreadCount,
  };
}

export async function getCategoryPage(slug: string, user: CurrentUser | null) {
  await ensureForumBootstrapped();
  const category = await prisma.category.findUnique({
    where: { slug },
    include: {
      tagRules: {
        include: { tag: true },
      },
      moderators: {
        include: { user: true },
      },
    },
  });

  if (!category || !canViewCategory(user, category)) {
    return null;
  }

  const [topics, tags] = await Promise.all([
    prisma.topic.findMany({
      where: {
        categoryId: category.id,
        deletedAt: null,
      },
      include: topicListInclude,
      orderBy: [{ pinned: "desc" }, { lastPostedAt: "desc" }],
    }),
    prisma.tag.findMany({ orderBy: { name: "asc" } }),
  ]);

  return { category, topics, tags };
}

export async function getTagPage(slug: string, user: CurrentUser | null) {
  const tag = await prisma.tag.findUnique({ where: { slug } });

  if (!tag) {
    return null;
  }

  const topics = await prisma.topic.findMany({
    where: {
      deletedAt: null,
      tags: {
        some: { tagId: tag.id },
      },
    },
    include: topicListInclude,
    orderBy: { lastPostedAt: "desc" },
  });

  return {
    tag,
    topics: topics.filter((topic) => canViewCategory(user, topic.category)),
  };
}

export async function getTopicPage(slug: string, user: CurrentUser | null) {
  const topic = await prisma.topic.findUnique({
    where: { slug },
    include: {
      category: true,
      author: true,
      tags: {
        include: { tag: true },
      },
      posts: {
        include: {
          author: true,
          parentPost: {
            include: { author: true },
          },
          revisions: {
            orderBy: { createdAt: "desc" },
          },
          reactions: true,
        },
        orderBy: { position: "asc" },
      },
    },
  });

  if (!topic || !canViewCategory(user, topic.category)) {
    return null;
  }

  const canModerate = canModerateCategory(user, topic.categoryId);
  const visiblePosts = topic.posts.filter((post) =>
    canModerate ? true : !post.deletedAt && !post.hiddenAt && !post.staffOnlyAt,
  );

  await prisma.topic.update({
    where: { id: topic.id },
    data: { viewCount: { increment: 1 } },
  });

  if (user) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        postsReadCount: { increment: visiblePosts.length },
      },
    });
    await recalculateTrustLevel(user.id);
  }

  const [viewerReactionPostIds, viewerBookmarks] = user
    ? await Promise.all([
        prisma.reaction.findMany({
          where: {
            userId: user.id,
            postId: {
              in: visiblePosts.map((post) => post.id),
            },
          },
          select: { postId: true },
        }),
        prisma.bookmark.findMany({
          where: {
            userId: user.id,
            targetId: {
              in: [topic.id, ...visiblePosts.map((post) => post.id)],
            },
          },
        }),
      ])
    : [[], []];

  return {
    topic: {
      ...topic,
      posts: visiblePosts,
    },
    viewerCanModerate: canModerate,
    viewerReactionPostIds: viewerReactionPostIds.map((reaction) => reaction.postId),
    viewerBookmarks,
  };
}

export async function createTopic(user: CurrentUser, rawInput: Record<string, unknown>) {
  await ensureForumBootstrapped();
  const input = createTopicSchema.parse(rawInput);
  const category = await prisma.category.findUniqueOrThrow({
    where: { id: input.categoryId },
  });

  await enforcePostingRules(user, category, input.content);
  await validateTopicTags(category.id, input.tagIds);

  if (input.tagIds.length < category.requireTagCount) {
    throw new Error("This category requires more tags before posting.");
  }

  const slug = await createUniqueTopicSlug(input.title);
  const settings = await getSettingsMap();
  const reviewFirstPost =
    settings.get("first_post_requires_review") === "true" && user.postsCreatedCount === 0;

  const topic = await prisma.$transaction(async (tx) => {
    const createdTopic = await tx.topic.create({
      data: {
        categoryId: input.categoryId,
        authorId: user.id,
        title: input.title,
        slug,
        lastPostedAt: new Date(),
        tags: {
          create: input.tagIds.map((tagId) => ({ tagId })),
        },
      },
    });

    const firstPost = await tx.post.create({
      data: {
        topicId: createdTopic.id,
        authorId: user.id,
        contentMarkdown: input.content,
        position: 1,
        isTopicStarter: true,
      },
    });

    await tx.user.update({
      where: { id: user.id },
      data: {
        topicsCreatedCount: { increment: 1 },
        postsCreatedCount: { increment: 1 },
      },
    });

    await tx.category.update({
      where: { id: category.id },
      data: { lastTopicAt: new Date() },
    });

    if (reviewFirstPost) {
      await tx.flag.create({
        data: {
          reporterId: user.id,
          topicId: createdTopic.id,
          postId: firstPost.id,
          targetType: FlagTargetType.POST,
          reasonCode: "first_post_review",
          details: "Automatically queued because the author is new.",
        },
      });
    }

    return createdTopic;
  });

  await recalculateTrustLevel(user.id);
  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.TOPIC,
    entityId: topic.id,
    action: "topic.created",
    metadata: JSON.stringify({ categoryId: topic.categoryId }),
  });

  return topic;
}

export async function createReply(user: CurrentUser, rawInput: Record<string, unknown>) {
  const input = createPostSchema.parse(rawInput);
  const topic = await prisma.topic.findUniqueOrThrow({
    where: { id: input.topicId },
    include: { category: true },
  });

  if (topic.state !== TopicState.OPEN) {
    throw new Error("This topic is not open for new replies.");
  }

  await enforcePostingRules(user, topic.category, input.content);

  if (input.parentPostId) {
    const parent = await prisma.post.findUnique({
      where: { id: input.parentPostId },
      select: { topicId: true },
    });
    if (!parent) throw new Error("Parent post not found.");
    if (parent.topicId !== topic.id) throw new Error("Parent post belongs to another topic.");
  }

  const created = await prisma.$transaction(async (tx) => {
    const lastPost = await tx.post.findFirst({
      where: { topicId: topic.id },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    const post = await tx.post.create({
      data: {
        topicId: topic.id,
        authorId: user.id,
        parentPostId: input.parentPostId,
        contentMarkdown: input.content,
        position: (lastPost?.position ?? 0) + 1,
      },
    });

    await tx.topic.update({
      where: { id: topic.id },
      data: {
        replyCount: { increment: 1 },
        lastPostedAt: new Date(),
      },
    });

    await tx.user.update({
      where: { id: user.id },
      data: { postsCreatedCount: { increment: 1 } },
    });

    return post;
  });

  await notifyPostParticipants({
    actor: user,
    topicId: topic.id,
    postId: created.id,
    content: input.content,
    parentPostId: input.parentPostId,
  });

  await recalculateTrustLevel(user.id);
  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.POST,
    entityId: created.id,
    action: "post.created",
    metadata: JSON.stringify({ topicId: topic.id }),
  });

  return created;
}

export async function editPost(user: CurrentUser, rawInput: Record<string, unknown>) {
  const input = editPostSchema.parse(rawInput);
  const post = await prisma.post.findUniqueOrThrow({
    where: { id: input.postId },
    include: {
      topic: {
        include: { category: true },
      },
    },
  });

  const canModerate = canModerateCategory(user, post.topic.categoryId);
  if (post.authorId !== user.id && !canModerate) {
    throw new Error("You cannot edit this post.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.postRevision.create({
      data: {
        postId: post.id,
        editorId: user.id,
        contentMarkdown: post.contentMarkdown,
        editReason: input.reason,
      },
    });

    await tx.post.update({
      where: { id: post.id },
      data: {
        contentMarkdown: input.content,
        editReason: input.reason,
      },
    });
  });

  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.POST,
    entityId: post.id,
    action: "post.edited",
    metadata: JSON.stringify({ reason: input.reason }),
  });
}

export async function deletePost(user: CurrentUser, postId: string) {
  const post = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    include: {
      topic: {
        include: { category: true },
      },
    },
  });

  const canModerate = canModerateCategory(user, post.topic.categoryId);
  if (post.authorId !== user.id && !canModerate) {
    throw new Error("You cannot delete this post.");
  }

  await prisma.post.update({
    where: { id: postId },
    data: {
      deletedAt: new Date(),
      deletedById: user.id,
    },
  });

  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.POST,
    entityId: postId,
    action: "post.deleted",
  });
}

export async function recoverPost(user: CurrentUser, postId: string) {
  const post = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    include: { topic: true },
  });

  if (!canModerateCategory(user, post.topic.categoryId)) {
    throw new Error("Only moderators can recover posts.");
  }

  await prisma.post.update({
    where: { id: postId },
    data: {
      deletedAt: null,
      deletedById: null,
      hiddenAt: null,
      hiddenById: null,
      hiddenReason: null,
    },
  });

  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.POST,
    entityId: postId,
    action: "post.recovered",
  });
}

export async function toggleReaction(user: CurrentUser, postId: string) {
  const post = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    include: {
      author: {
        include: { preferences: true },
      },
      topic: true,
    },
  });

  const existing = await prisma.reaction.findFirst({
    where: { userId: user.id, postId },
  });

  if (existing) {
    await prisma.$transaction(async (tx) => {
      await tx.reaction.delete({ where: { id: existing.id } });
      await tx.post.update({
        where: { id: postId },
        data: { likeCount: { decrement: 1 } },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { likesGivenCount: { decrement: 1 } },
      });
      await tx.user.update({
        where: { id: post.authorId },
        data: { likesReceivedCount: { decrement: 1 } },
      });
    });

    await recalculateTrustLevel(user.id);
    await recalculateTrustLevel(post.authorId);
    return { liked: false };
  }

  await prisma.$transaction(async (tx) => {
    await tx.reaction.create({
      data: { userId: user.id, postId },
    });
    await tx.post.update({
      where: { id: postId },
      data: { likeCount: { increment: 1 } },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { likesGivenCount: { increment: 1 } },
    });
    await tx.user.update({
      where: { id: post.authorId },
      data: { likesReceivedCount: { increment: 1 } },
    });
  });

  if (post.authorId !== user.id && post.author.preferences?.notifyOnLike !== false) {
    await createNotification({
      userId: post.authorId,
      actorId: user.id,
      postId,
      topicId: post.topicId,
      type: NotificationType.LIKE,
      title: "Someone liked your post",
      body: `${user.displayName ?? user.username} liked your post in ${post.topic.title}.`,
      link: `/t/${post.topic.slug}#post-${postId}`,
      dedupeKey: `like:${user.id}:${postId}`,
    });
  }

  await recalculateTrustLevel(user.id);
  await recalculateTrustLevel(post.authorId);
  return { liked: true };
}

export async function toggleBookmark(
  user: CurrentUser,
  targetType: BookmarkTargetType,
  targetId: string,
) {
  const subjectKey = `${targetType}:${targetId}`;
  const existing = await prisma.bookmark.findFirst({
    where: { userId: user.id, subjectKey },
  });

  if (existing) {
    await prisma.bookmark.delete({ where: { id: existing.id } });
    return { bookmarked: false };
  }

  await prisma.bookmark.create({
    data: {
      userId: user.id,
      targetType,
      targetId,
      subjectKey,
    },
  });

  return { bookmarked: true };
}

export async function flagContent(user: CurrentUser, rawInput: Record<string, unknown>) {
  const input = flagSchema.parse(rawInput);
  const targetType = input.postId ? FlagTargetType.POST : FlagTargetType.TOPIC;

  const flag = await prisma.flag.create({
    data: {
      reporterId: user.id,
      postId: input.postId,
      topicId: input.topicId,
      targetType,
      reasonCode: input.reasonCode,
      details: input.details,
    },
  });

  await writeAuditLog({
    actorId: user.id,
    entityType: AuditEntityType.FLAG,
    entityId: flag.id,
    action: "flag.created",
    metadata: JSON.stringify(input),
  });

  return flag;
}

export async function getNotifications(user: CurrentUser) {
  return prisma.notification.findMany({
    where: { userId: user.id },
    include: {
      actor: true,
      topic: true,
      post: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function markNotification(user: CurrentUser, notificationId: string, read: boolean) {
  await prisma.notification.updateMany({
    where: { id: notificationId, userId: user.id },
    data: { readAt: read ? new Date() : null },
  });
}

export async function updateNotificationPreferences(
  user: CurrentUser,
  rawInput: Record<string, unknown>,
) {
  const input = notificationPreferenceSchema.parse(rawInput);
  return prisma.userPreference.upsert({
    where: { userId: user.id },
    update: input,
    create: {
      userId: user.id,
      ...input,
    },
  });
}

export async function searchForum(params: {
  q?: string;
  category?: string;
  tag?: string;
  author?: string;
}) {
  const query = params.q?.trim();

  const topics = await prisma.topic.findMany({
    where: {
      deletedAt: null,
      ...(params.category ? { category: { slug: params.category } } : {}),
      ...(params.author ? { author: { username: params.author } } : {}),
      ...(params.tag
        ? {
            tags: {
              some: {
                tag: { slug: params.tag },
              },
            },
          }
        : {}),
      ...(query
        ? {
            OR: [
              { title: { contains: query } },
              {
                posts: {
                  some: {
                    contentMarkdown: { contains: query },
                  },
                },
              },
            ],
          }
        : {}),
    },
    include: topicListInclude,
    orderBy: { lastPostedAt: "desc" },
    take: 30,
  });

  const users = query
    ? await prisma.user.findMany({
        where: {
          OR: [
            { username: { contains: query } },
            { displayName: { contains: query } },
          ],
        },
        take: 12,
        orderBy: { createdAt: "desc" },
      })
    : [];

  return { topics, users };
}

export async function getUserProfile(username: string) {
  return prisma.user.findUnique({
    where: { username },
    include: {
      trustLevel: true,
      roles: {
        include: { role: true },
      },
      authoredTopics: {
        include: {
          author: true,
          category: true,
          tags: {
            include: { tag: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      },
      posts: {
        include: { topic: true },
        orderBy: { createdAt: "desc" },
        take: 12,
      },
      staffNotesAbout: {
        include: { author: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
}
