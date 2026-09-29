import { PermissionCode, RoleKey } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";

let bootstrapped = false;

const trustLevels = [
  {
    level: 0,
    name: "new",
    description: "Can read and reply with some anti-spam limits.",
    canPostLinks: false,
    canCreateTags: false,
    canSendMessages: false,
  },
  {
    level: 1,
    name: "basic",
    description: "Normal members who have started participating.",
    minDaysOnSite: 1,
    minPostsRead: 10,
    minPostsCreated: 1,
    canPostLinks: true,
    canCreateTags: false,
    canSendMessages: true,
  },
  {
    level: 2,
    name: "regular",
    description: "Trusted participants with more editing and tagging power.",
    minDaysOnSite: 7,
    minPostsRead: 50,
    minLikesReceived: 2,
    minPostsCreated: 5,
    minTopicsCreated: 1,
    canPostLinks: true,
    canCreateTags: true,
    canSendMessages: true,
    canUpload: true,
  },
  {
    level: 3,
    name: "leader",
    description: "Community regulars with elevated trust.",
    minDaysOnSite: 30,
    minPostsRead: 200,
    minLikesReceived: 10,
    minLikesGiven: 10,
    minPostsCreated: 20,
    minTopicsCreated: 3,
    canPostLinks: true,
    canCreateTags: true,
    canSendMessages: true,
    canUpload: true,
    canCreateWiki: true,
  },
];

const permissions = [
  {
    key: PermissionCode.MANAGE_USERS,
    label: "Manage users",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF],
  },
  {
    key: PermissionCode.MANAGE_SETTINGS,
    label: "Manage site settings",
    roles: [RoleKey.INSTANCE_ADMIN],
  },
  {
    key: PermissionCode.MANAGE_CATEGORIES,
    label: "Manage categories",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF],
  },
  {
    key: PermissionCode.MANAGE_TAGS,
    label: "Manage tags",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF, RoleKey.MODERATOR],
  },
  {
    key: PermissionCode.MANAGE_CONTENT,
    label: "Manage content",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF, RoleKey.MODERATOR],
  },
  {
    key: PermissionCode.MANAGE_MODERATION,
    label: "Manage moderation queue",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF, RoleKey.MODERATOR],
  },
  {
    key: PermissionCode.VIEW_AUDIT_LOGS,
    label: "View audit logs",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF],
  },
  {
    key: PermissionCode.SEND_PRIVATE_MESSAGES,
    label: "Send private messages",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF, RoleKey.MODERATOR, RoleKey.MEMBER],
  },
  {
    key: PermissionCode.CREATE_TAGS,
    label: "Create tags",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF, RoleKey.MODERATOR, RoleKey.MEMBER],
  },
  {
    key: PermissionCode.BYPASS_CATEGORY_RESTRICTIONS,
    label: "Bypass category restrictions",
    roles: [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF],
  },
];

const roles = [
  {
    key: RoleKey.INSTANCE_ADMIN,
    name: "Instance Admin",
    description: "Full system control.",
    isStaff: true,
  },
  {
    key: RoleKey.MODERATOR,
    name: "Moderator",
    description: "Content and user moderation access.",
    isStaff: true,
  },
  {
    key: RoleKey.STAFF,
    name: "Staff",
    description: "Internal management access.",
    isStaff: true,
  },
  {
    key: RoleKey.MEMBER,
    name: "Member",
    description: "Normal authenticated member.",
  },
  {
    key: RoleKey.GUEST,
    name: "Guest",
    description: "Read-only actor.",
  },
  {
    key: RoleKey.BOT,
    name: "Bot",
    description: "Automation actor.",
  },
];

const siteSettings = [
  { key: "site_name", value: "Pulse Forum" },
  { key: "allow_guest_read", value: "true" },
  { key: "allow_guest_post", value: "false" },
  { key: "max_links_for_new_users", value: "1" },
  { key: "first_post_requires_review", value: "true" },
];

export async function ensureForumBootstrapped() {
  if (bootstrapped) {
    return;
  }

  for (const level of trustLevels) {
    await prisma.trustLevel.upsert({
      where: { level: level.level },
      update: level,
      create: level,
    });
  }

  for (const role of roles) {
    await prisma.role.upsert({
      where: { key: role.key },
      update: role,
      create: role,
    });
  }

  for (const permission of permissions) {
    const createdPermission = await prisma.permission.upsert({
      where: { key: permission.key },
      update: { label: permission.label },
      create: { key: permission.key, label: permission.label },
    });

    for (const roleKey of permission.roles) {
      const role = await prisma.role.findUniqueOrThrow({ where: { key: roleKey } });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: createdPermission.id,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId: createdPermission.id,
        },
      });
    }
  }

  for (const setting of siteSettings) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
  }

  bootstrapped = true;
}
