import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import Database from "better-sqlite3";

import { Prisma } from "@/generated/prisma/client";
import {
  CategoryVisibility,
  FlagTargetType,
  ModerationActionType,
  RoleKey,
} from "@/generated/prisma/enums";
import { ensureForumBootstrapped } from "@/lib/bootstrap";
import { prisma } from "@/lib/db";
import {
  createReply,
  createTopic,
  deletePost,
  editPost,
  getCategoryPage,
  getNotifications,
  getTopicPage,
  recalculateTrustLevel,
  recoverPost,
} from "@/lib/forum-core";
import { createPrivateThread, getThread } from "@/lib/messages";
import { performModerationAction } from "@/lib/moderation";

const root = path.resolve(__dirname, "..", "..");
const testDbPath = path.join(root, "test.db");
const initSqlPath = path.join(root, "prisma", "init.sql");

const currentUserInclude = {
  trustLevel: true,
  preferences: true,
  roles: {
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  },
  categoryMemberships: true,
  moderatedCategories: true,
} satisfies Prisma.UserInclude;

function initializeTestDatabase() {
  if (fs.existsSync(testDbPath)) {
    fs.rmSync(testDbPath, { force: true });
  }

  const db = new Database(testDbPath);
  db.exec(fs.readFileSync(initSqlPath, "utf8"));
  db.close();
}

async function clearData() {
  await prisma.auditLog.deleteMany();
  await prisma.staffNote.deleteMany();
  await prisma.moderationAction.deleteMany();
  await prisma.flag.deleteMany();
  await prisma.privateMessage.deleteMany();
  await prisma.messageParticipant.deleteMany();
  await prisma.privateMessageThread.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.bookmark.deleteMany();
  await prisma.reaction.deleteMany();
  await prisma.postRevision.deleteMany();
  await prisma.post.deleteMany();
  await prisma.topicTag.deleteMany();
  await prisma.topic.deleteMany();
  await prisma.categoryTagRule.deleteMany();
  await prisma.categoryModerator.deleteMany();
  await prisma.categoryMembership.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.category.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.session.deleteMany();
  await prisma.userTrustHistory.deleteMany();
  await prisma.userPreference.deleteMany();
  await prisma.userRole.deleteMany();
  await prisma.upload.deleteMany();
  await prisma.user.deleteMany();
}

async function resetDatabase() {
  await prisma.$disconnect();
  if (!fs.existsSync(testDbPath)) {
    initializeTestDatabase();
  }
  await clearData();
  await ensureForumBootstrapped();
}

async function roleId(key: RoleKey) {
  const role = await prisma.role.findUniqueOrThrow({ where: { key } });
  return role.id;
}

async function createUser(options: {
  username: string;
  email: string;
  roles?: RoleKey[];
  trustLevelLevel?: number;
  verified?: boolean;
  postsReadCount?: number;
  postsCreatedCount?: number;
  topicsCreatedCount?: number;
  likesReceivedCount?: number;
  likesGivenCount?: number;
}) {
  const passwordHash = await bcrypt.hash("password123", 10);
  const roles = options.roles ?? [RoleKey.MEMBER];

  return prisma.user.create({
    data: {
      username: options.username,
      email: options.email,
      displayName: options.username,
      passwordHash,
      emailVerifiedAt: options.verified === false ? null : new Date(),
      trustLevelLevel: options.trustLevelLevel ?? 1,
      postsReadCount: options.postsReadCount ?? 0,
      postsCreatedCount: options.postsCreatedCount ?? 0,
      topicsCreatedCount: options.topicsCreatedCount ?? 0,
      likesReceivedCount: options.likesReceivedCount ?? 0,
      likesGivenCount: options.likesGivenCount ?? 0,
      preferences: { create: {} },
      roles: {
        create: await Promise.all(
          roles.map(async (key) => ({
            roleId: await roleId(key),
          })),
        ),
      },
    },
  });
}

async function loadCurrentUser(userId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: currentUserInclude,
  });
}

async function createCategory(options: {
  slug: string;
  visibility?: CategoryVisibility;
  minTrustLevelToPost?: number;
}) {
  return prisma.category.create({
    data: {
      name: options.slug,
      slug: options.slug,
      description: `${options.slug} description`,
      color: "#14532d",
      visibility: options.visibility ?? CategoryVisibility.PUBLIC,
      minTrustLevelToPost: options.minTrustLevelToPost ?? 0,
    },
  });
}

beforeAll(async () => {
  initializeTestDatabase();
});

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});

test("enforces category permission boundaries", async () => {
  const member = await createUser({
    username: "member1",
    email: "member1@example.com",
  });
  const outsider = await createUser({
    username: "outsider",
    email: "outsider@example.com",
  });

  const privateCategory = await createCategory({
    slug: "private-space",
    visibility: CategoryVisibility.PRIVATE,
  });

  await prisma.categoryMembership.create({
    data: {
      categoryId: privateCategory.id,
      userId: member.id,
    },
  });

  expect(await getCategoryPage("private-space", await loadCurrentUser(member.id))).not.toBeNull();
  expect(await getCategoryPage("private-space", await loadCurrentUser(outsider.id))).toBeNull();
  expect(await getCategoryPage("private-space", null)).toBeNull();
});

test("supports topic and post lifecycle operations", async () => {
  const author = await createUser({
    username: "author",
    email: "author@example.com",
    trustLevelLevel: 1,
  });
  const moderator = await createUser({
    username: "mod",
    email: "mod@example.com",
    roles: [RoleKey.MODERATOR, RoleKey.MEMBER],
    trustLevelLevel: 2,
  });
  const category = await createCategory({ slug: "general" });

  const topic = await createTopic(await loadCurrentUser(author.id), {
    categoryId: category.id,
    title: "Lifecycle topic",
    content: "Opening post with enough detail to pass validation.",
    tagIds: [],
  });

  const reply = await createReply(await loadCurrentUser(author.id), {
    topicId: topic.id,
    content: "A follow-up reply in the same topic.",
  });

  await editPost(await loadCurrentUser(author.id), {
    postId: reply.id,
    content: "An edited reply with a bit more clarity.",
    reason: "clarified",
  });

  await deletePost(await loadCurrentUser(author.id), reply.id);
  const deletedPost = await prisma.post.findUniqueOrThrow({ where: { id: reply.id } });
  expect(deletedPost.deletedAt).not.toBeNull();

  await recoverPost(await loadCurrentUser(moderator.id), reply.id);
  const topicPage = await getTopicPage(topic.slug, await loadCurrentUser(author.id));
  expect(topicPage?.topic.posts.some((post) => post.id === reply.id && !post.deletedAt)).toBe(true);
});

test("generates reply and mention notifications", async () => {
  const admin = await createUser({
    username: "admin",
    email: "admin@example.com",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.MEMBER],
    trustLevelLevel: 3,
  });
  const moderator = await createUser({
    username: "moduser",
    email: "moduser@example.com",
    roles: [RoleKey.MODERATOR, RoleKey.MEMBER],
    trustLevelLevel: 2,
  });
  const member = await createUser({
    username: "sam",
    email: "sam@example.com",
  });
  const category = await createCategory({ slug: "notify" });

  const topic = await createTopic(await loadCurrentUser(admin.id), {
    categoryId: category.id,
    title: "Notification topic",
    content: "This is the first post with plenty of content.",
    tagIds: [],
  });
  const modReply = await createReply(await loadCurrentUser(moderator.id), {
    topicId: topic.id,
    content: "Moderator reply for context.",
  });

  await createReply(await loadCurrentUser(member.id), {
    topicId: topic.id,
    parentPostId: modReply.id,
    content: "Replying to the moderator and mentioning @admin for visibility.",
  });

  const adminNotifications = await getNotifications(await loadCurrentUser(admin.id));
  const modNotifications = await getNotifications(await loadCurrentUser(moderator.id));

  expect(adminNotifications.some((item) => item.type === "MENTION")).toBe(true);
  expect(modNotifications.some((item) => item.type === "REPLY")).toBe(true);
});

test("moderation actions update content and user state safely", async () => {
  const moderator = await createUser({
    username: "modsafe",
    email: "modsafe@example.com",
    roles: [RoleKey.MODERATOR, RoleKey.MEMBER],
    trustLevelLevel: 2,
  });
  const member = await createUser({
    username: "flaggeduser",
    email: "flaggeduser@example.com",
  });
  const category = await createCategory({ slug: "mods" });
  const topic = await createTopic(await loadCurrentUser(member.id), {
    categoryId: category.id,
    title: "Moderation topic",
    content: "Opening content for moderation test.",
    tagIds: [],
  });
  const reply = await createReply(await loadCurrentUser(member.id), {
    topicId: topic.id,
    content: "Reply that will get moderated.",
  });

  const flag = await prisma.flag.create({
    data: {
      reporterId: moderator.id,
      postId: reply.id,
      topicId: topic.id,
      targetType: FlagTargetType.POST,
      reasonCode: "review",
    },
  });

  await performModerationAction(await loadCurrentUser(moderator.id), {
    targetType: "post",
    targetId: reply.id,
    actionType: ModerationActionType.HIDE_POST,
    reason: "Hidden for review",
    flagId: flag.id,
  });

  await performModerationAction(await loadCurrentUser(moderator.id), {
    targetType: "user",
    targetId: member.id,
    actionType: ModerationActionType.SILENCE_USER,
    reason: "Cooling off period",
  });

  const updatedPost = await prisma.post.findUniqueOrThrow({ where: { id: reply.id } });
  const updatedFlag = await prisma.flag.findUniqueOrThrow({ where: { id: flag.id } });
  const updatedUser = await prisma.user.findUniqueOrThrow({ where: { id: member.id } });

  expect(updatedPost.hiddenAt).not.toBeNull();
  expect(updatedFlag.status).toBe("RESOLVED");
  expect(updatedUser.silencedUntil).not.toBeNull();
});

test("trust recalculation changes gated capabilities", async () => {
  const user = await createUser({
    username: "newbie",
    email: "newbie@example.com",
    trustLevelLevel: 0,
    verified: true,
  });
  const recipient = await createUser({
    username: "recipient",
    email: "recipient@example.com",
    trustLevelLevel: 1,
  });

  await expect(
    createPrivateThread(await loadCurrentUser(user.id), {
      participantIds: [recipient.id],
      subject: "hello",
      body: "Trying to message too early.",
    }),
  ).rejects.toThrow(/trust level/i);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      postsReadCount: 20,
      postsCreatedCount: 2,
      topicsCreatedCount: 1,
      likesReceivedCount: 2,
      likesGivenCount: 2,
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
  });

  await recalculateTrustLevel(user.id);
  const refreshed = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  expect(refreshed.trustLevelLevel).toBeGreaterThanOrEqual(1);

  await expect(
    createPrivateThread(await loadCurrentUser(user.id), {
      participantIds: [recipient.id],
      subject: "hello",
      body: "Trying again after trust promotion.",
    }),
  ).resolves.toBeTruthy();
});

test("private messages stay visible only to participants", async () => {
  const alpha = await createUser({
    username: "alpha",
    email: "alpha@example.com",
    trustLevelLevel: 1,
  });
  const beta = await createUser({
    username: "beta",
    email: "beta@example.com",
    trustLevelLevel: 1,
  });
  const gamma = await createUser({
    username: "gamma",
    email: "gamma@example.com",
    trustLevelLevel: 1,
  });

  const thread = await createPrivateThread(await loadCurrentUser(alpha.id), {
    participantIds: [beta.id],
    subject: "PM visibility",
    body: "Only participants should read this.",
  });

  await expect(getThread(await loadCurrentUser(beta.id), thread.id)).resolves.toBeTruthy();
  await expect(getThread(await loadCurrentUser(gamma.id), thread.id)).rejects.toThrow(/access/i);
});
