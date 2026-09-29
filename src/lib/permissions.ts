import { PermissionCode, RoleKey } from "@/generated/prisma/enums";

type CurrentUserLike = {
  id: string;
  trustLevelLevel: number;
  roles: Array<{
    role: {
      key: RoleKey;
      permissions?: Array<{
        permission: {
          key: PermissionCode;
        };
      }>;
    };
  }>;
  categoryMemberships?: Array<{ categoryId: string }>;
  moderatedCategories?: Array<{ categoryId: string }>;
  emailVerifiedAt?: Date | null;
  suspendedUntil?: Date | null;
  silencedUntil?: Date | null;
};

type CategoryLike = {
  id: string;
  visibility: "PUBLIC" | "MEMBERS" | "PRIVATE";
  minTrustLevelToPost: number;
};

export function getRoleKeys(user: CurrentUserLike | null) {
  return new Set(user?.roles.map(({ role }) => role.key) ?? []);
}

export function hasRole(user: CurrentUserLike | null, role: RoleKey | RoleKey[]) {
  const wanted = Array.isArray(role) ? role : [role];
  const roles = getRoleKeys(user);
  return wanted.some((value) => roles.has(value));
}

export function hasPermission(
  user: CurrentUserLike | null,
  permission: PermissionCode,
) {
  return Boolean(
    user?.roles.some(({ role }) =>
      role.permissions?.some(({ permission: granted }) => granted.key === permission),
    ),
  );
}

export function isStaff(user: CurrentUserLike | null) {
  return hasRole(user, [RoleKey.INSTANCE_ADMIN, RoleKey.MODERATOR, RoleKey.STAFF]);
}

export function isSuspended(user: CurrentUserLike | null) {
  return Boolean(user?.suspendedUntil && user.suspendedUntil > new Date());
}

export function isSilenced(user: CurrentUserLike | null) {
  return Boolean(user?.silencedUntil && user.silencedUntil > new Date());
}

export function canViewCategory(user: CurrentUserLike | null, category: CategoryLike) {
  if (hasPermission(user, PermissionCode.BYPASS_CATEGORY_RESTRICTIONS)) {
    return true;
  }

  if (category.visibility === "PUBLIC") {
    return true;
  }

  if (!user) {
    return false;
  }

  if (category.visibility === "MEMBERS") {
    return true;
  }

  return Boolean(
    user.categoryMemberships?.some((membership) => membership.categoryId === category.id) ||
      user.moderatedCategories?.some((membership) => membership.categoryId === category.id),
  );
}

export function canModerateCategory(
  user: CurrentUserLike | null,
  categoryId: string,
) {
  return Boolean(
    hasRole(user, [RoleKey.INSTANCE_ADMIN, RoleKey.STAFF, RoleKey.MODERATOR]) ||
      user?.moderatedCategories?.some((entry) => entry.categoryId === categoryId),
  );
}

export function canPostInCategory(user: CurrentUserLike | null, category: CategoryLike) {
  if (!user || isSuspended(user) || isSilenced(user)) {
    return false;
  }

  return canViewCategory(user, category) && user.trustLevelLevel >= category.minTrustLevelToPost;
}

export function canCreateTags(user: CurrentUserLike | null) {
  if (!user) {
    return false;
  }

  return hasPermission(user, PermissionCode.CREATE_TAGS) && user.trustLevelLevel >= 2;
}

export function canSendPrivateMessages(user: CurrentUserLike | null) {
  if (!user || isSuspended(user)) {
    return false;
  }

  return hasPermission(user, PermissionCode.SEND_PRIVATE_MESSAGES) && user.trustLevelLevel >= 1;
}
