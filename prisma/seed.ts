import "dotenv/config";
import bcrypt from "bcryptjs";

import { RoleKey, CategoryVisibility, TopicState, FlagTargetType } from "../src/generated/prisma/enums";
import { ensureForumBootstrapped } from "../src/lib/bootstrap";
import { prisma } from "../src/lib/db";

async function main() {
  await ensureForumBootstrapped();

  const passwordHash = await bcrypt.hash("password123", 12);

  const [adminRole, moderatorRole, memberRole] = await Promise.all([
    prisma.role.findUniqueOrThrow({ where: { key: RoleKey.INSTANCE_ADMIN } }),
    prisma.role.findUniqueOrThrow({ where: { key: RoleKey.MODERATOR } }),
    prisma.role.findUniqueOrThrow({ where: { key: RoleKey.MEMBER } }),
  ]);

  const admin = await prisma.user.upsert({
    where: { email: "admin@pulse.local" },
    update: {},
    create: {
      username: "admin",
      email: "admin@pulse.local",
      displayName: "Avery Admin",
      passwordHash,
      emailVerifiedAt: new Date(),
      bio: "Runs the instance and tunes the policy surface.",
      trustLevelLevel: 3,
      preferences: { create: {} },
      roles: {
        create: [{ roleId: adminRole.id }, { roleId: memberRole.id }],
      },
    },
  });

  const moderator = await prisma.user.upsert({
    where: { email: "mod@pulse.local" },
    update: {},
    create: {
      username: "mod_jules",
      email: "mod@pulse.local",
      displayName: "Jules Moderator",
      passwordHash,
      emailVerifiedAt: new Date(),
      bio: "Keeps discussions tidy and flags resolved.",
      trustLevelLevel: 2,
      preferences: { create: {} },
      roles: {
        create: [{ roleId: moderatorRole.id }, { roleId: memberRole.id }],
      },
    },
  });

  const member = await prisma.user.upsert({
    where: { email: "member@pulse.local" },
    update: {},
    create: {
      username: "sam_member",
      email: "member@pulse.local",
      displayName: "Sam Member",
      passwordHash,
      emailVerifiedAt: new Date(),
      bio: "A regular participant who loves long-form discussions.",
      trustLevelLevel: 1,
      postsReadCount: 20,
      postsCreatedCount: 3,
      topicsCreatedCount: 1,
      likesReceivedCount: 2,
      likesGivenCount: 3,
      preferences: { create: {} },
      roles: {
        create: [{ roleId: memberRole.id }],
      },
    },
  });

  const lounge = await prisma.category.upsert({
    where: { slug: "community-lounge" },
    update: {},
    create: {
      name: "Community Lounge",
      slug: "community-lounge",
      description: "Open-ended discussion for the whole forum.",
      color: "#14532d",
      visibility: CategoryVisibility.PUBLIC,
      createdById: admin.id,
      sortOrder: 1,
    },
  });

  const staffRoom = await prisma.category.upsert({
    where: { slug: "staff-room" },
    update: {},
    create: {
      name: "Staff Room",
      slug: "staff-room",
      description: "Private moderation and ops discussion.",
      color: "#7c2d12",
      visibility: CategoryVisibility.PRIVATE,
      createdById: admin.id,
      sortOrder: 2,
      minTrustLevelToPost: 2,
    },
  });

  await prisma.categoryMembership.upsert({
    where: {
      categoryId_userId: {
        categoryId: staffRoom.id,
        userId: moderator.id,
      },
    },
    update: {},
    create: {
      categoryId: staffRoom.id,
      userId: moderator.id,
    },
  });

  await prisma.categoryModerator.upsert({
    where: {
      categoryId_userId: {
        categoryId: lounge.id,
        userId: moderator.id,
      },
    },
    update: {},
    create: {
      categoryId: lounge.id,
      userId: moderator.id,
    },
  });

  const [announcementTag, supportTag] = await Promise.all([
    prisma.tag.upsert({
      where: { slug: "announcement" },
      update: {},
      create: {
        name: "announcement",
        slug: "announcement",
        description: "Important updates from staff.",
        color: "#1d4ed8",
        createdById: admin.id,
      },
    }),
    prisma.tag.upsert({
      where: { slug: "support" },
      update: {},
      create: {
        name: "support",
        slug: "support",
        description: "Help and troubleshooting.",
        color: "#b45309",
        createdById: admin.id,
      },
    }),
  ]);

  await prisma.categoryTagRule.upsert({
    where: {
      categoryId_tagId: {
        categoryId: lounge.id,
        tagId: supportTag.id,
      },
    },
    update: {},
    create: {
      categoryId: lounge.id,
      tagId: supportTag.id,
      isRequired: false,
    },
  });

  const welcomeTopic = await prisma.topic.upsert({
    where: { slug: "welcome-to-pulse" },
    update: {},
    create: {
      title: "Welcome to Pulse",
      slug: "welcome-to-pulse",
      categoryId: lounge.id,
      authorId: admin.id,
      state: TopicState.OPEN,
      pinned: true,
      replyCount: 1,
      viewCount: 42,
      likeCount: 3,
      lastPostedAt: new Date(),
      tags: {
        create: [{ tagId: announcementTag.id }],
      },
    },
  });

  const firstPost = await prisma.post.upsert({
    where: { id: "seed-welcome-post" },
    update: {},
    create: {
      id: "seed-welcome-post",
      topicId: welcomeTopic.id,
      authorId: admin.id,
      contentMarkdown:
        "Welcome to Pulse Forum. Use categories for structure, tags for discovery, and flags when you need moderation help.",
      position: 1,
      isTopicStarter: true,
    },
  });

  const reply = await prisma.post.upsert({
    where: { id: "seed-welcome-reply" },
    update: {},
    create: {
      id: "seed-welcome-reply",
      topicId: welcomeTopic.id,
      authorId: member.id,
      contentMarkdown:
        "Excited to be here. @admin the lightweight reply references feel like a nice middle ground.",
      position: 2,
      parentPostId: firstPost.id,
    },
  });

  await prisma.reaction.upsert({
    where: {
      userId_postId_type: {
        userId: moderator.id,
        postId: reply.id,
        type: "LIKE",
      },
    },
    update: {},
    create: {
      userId: moderator.id,
      postId: reply.id,
    },
  });

  await prisma.notification.create({
    data: {
      userId: admin.id,
      actorId: member.id,
      topicId: welcomeTopic.id,
      postId: reply.id,
      type: "MENTION",
      title: "You were mentioned in Welcome to Pulse",
      body: "Sam Member mentioned you in a reply.",
      link: `/t/${welcomeTopic.slug}#post-${reply.id}`,
      dedupeKey: `seed-mention:${reply.id}:${admin.id}`,
    },
  }).catch(() => null);

  const thread = await prisma.privateMessageThread.create({
    data: {
      subject: "Moderator check-in",
      type: "DIRECT",
      createdById: moderator.id,
      participants: {
        create: [
          { userId: moderator.id, isOwner: true },
          { userId: member.id },
        ],
      },
      messages: {
        create: {
          senderId: moderator.id,
          body: "Thanks for helping test the new messaging flow.",
        },
      },
    },
  }).catch(async () =>
    prisma.privateMessageThread.findFirstOrThrow({
      where: { subject: "Moderator check-in" },
    }),
  );

  await prisma.flag.create({
    data: {
      reporterId: admin.id,
      postId: reply.id,
      topicId: welcomeTopic.id,
      targetType: FlagTargetType.POST,
      reasonCode: "tone_review",
      details: "Seeded moderation example for the queue.",
    },
  }).catch(() => null);

  console.log("Seed complete.");
  console.log("Admin login: admin@pulse.local / password123");
  console.log("Moderator login: mod@pulse.local / password123");
  console.log("Member login: member@pulse.local / password123");
  console.log(`Sample thread id: ${thread.id}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
