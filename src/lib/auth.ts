import { cache } from "react";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";

import { PermissionCode, RoleKey } from "@/generated/prisma/enums";
import { type Prisma, type User, PrismaClient } from "@/generated/prisma/client";
import { ensureForumBootstrapped } from "@/lib/bootstrap";
import { prisma } from "@/lib/db";
import { hasRole, isStaff } from "@/lib/permissions";
import { loginSchema, registerSchema } from "@/lib/validators";

const SESSION_COOKIE = "pulse_forum_session";
const SESSION_AGE_DAYS = 30;

const sessionUserInclude = {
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

export type CurrentUser = Prisma.UserGetPayload<{
  include: typeof sessionUserInclude;
}>;

function sessionExpiry() {
  return new Date(Date.now() + SESSION_AGE_DAYS * 24 * 60 * 60 * 1000);
}

async function writeSessionCookie(token: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

async function createSession(userId: string) {
  const token = nanoid(40);
  const headerStore = await headers();
  const expiresAt = sessionExpiry();

  await prisma.session.create({
    data: {
      token,
      userId,
      expiresAt,
      userAgent: headerStore.get("user-agent") ?? undefined,
      ipAddress: headerStore.get("x-forwarded-for") ?? undefined,
    },
  });

  await writeSessionCookie(token, expiresAt);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export const getCurrentUser = cache(async () => {
  await ensureForumBootstrapped();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        include: sessionUserInclude,
      },
    },
  });

  if (!session) {
    await clearSessionCookie();
    return null;
  }

  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } });
    await clearSessionCookie();
    return null;
  }

  return session.user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireStaffUser() {
  const user = await requireUser();
  if (!isStaff(user)) {
    redirect("/");
  }
  return user;
}

async function attachMemberRole(userId: string, tx: Prisma.TransactionClient | PrismaClient) {
  const memberRole = await tx.role.findUniqueOrThrow({
    where: { key: RoleKey.MEMBER },
  });

  await tx.userRole.create({
    data: {
      userId,
      roleId: memberRole.id,
    },
  });
}

export async function createVerificationToken(userId: string) {
  await prisma.verificationToken.deleteMany({
    where: { userId },
  });

  return prisma.verificationToken.create({
    data: {
      userId,
      token: nanoid(32),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
}

export async function createPasswordResetToken(userId: string) {
  await prisma.passwordResetToken.deleteMany({
    where: { userId },
  });

  return prisma.passwordResetToken.create({
    data: {
      userId,
      token: nanoid(32),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
}

export async function registerUser(rawInput: Record<string, unknown>) {
  await ensureForumBootstrapped();
  const input = registerSchema.parse(rawInput);

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: input.email.toLowerCase() }, { username: input.username }],
    },
    select: { id: true },
  });

  if (existing) {
    throw new Error("An account with that email or username already exists.");
  }

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        username: input.username,
        email: input.email.toLowerCase(),
        displayName: input.displayName || input.username,
        passwordHash: await hashPassword(input.password),
        preferences: {
          create: {},
        },
      },
    });

    await attachMemberRole(created.id, tx);

    return created;
  });

  const verificationToken = await createVerificationToken(user.id);
  await createSession(user.id);

  return {
    user,
    verificationToken,
  };
}

export async function loginUser(rawInput: Record<string, unknown>) {
  await ensureForumBootstrapped();
  const input = loginSchema.parse(rawInput);

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: input.identifier.toLowerCase() },
        { username: input.identifier },
      ],
    },
    include: sessionUserInclude,
  });

  if (!user) {
    throw new Error("No account matched that email or username.");
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw new Error("The password was incorrect.");
  }

  await createSession(user.id);
  return user;
}

export async function logoutUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }
  await clearSessionCookie();
}

export async function verifyEmail(token: string) {
  const verification = await prisma.verificationToken.findUnique({
    where: { token },
  });

  if (!verification || verification.expiresAt < new Date()) {
    throw new Error("That verification link is invalid or expired.");
  }

  const user = await prisma.user.update({
    where: { id: verification.userId },
    data: { emailVerifiedAt: new Date() },
  });

  await prisma.verificationToken.delete({
    where: { id: verification.id },
  });

  return user;
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (!user) {
    return null;
  }

  return createPasswordResetToken(user.id);
}

export async function resetPassword(token: string, password: string) {
  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { token },
  });

  if (!resetToken || resetToken.expiresAt < new Date()) {
    throw new Error("That reset link is invalid or expired.");
  }

  await prisma.user.update({
    where: { id: resetToken.userId },
    data: {
      passwordHash: await hashPassword(password),
    },
  });

  await prisma.passwordResetToken.delete({
    where: { id: resetToken.id },
  });
}

export async function canManageSettings(user: CurrentUser | null) {
  return hasRole(user, RoleKey.INSTANCE_ADMIN) || hasRole(user, RoleKey.STAFF);
}

export async function userHasPermission(
  user: CurrentUser | null,
  permission: PermissionCode,
) {
  if (!user) {
    return false;
  }

  return user.roles.some(({ role }) =>
    role.permissions.some(({ permission: granted }) => granted.key === permission),
  );
}

export function publicUser(user: Pick<User, "id" | "username" | "displayName" | "avatarUrl" | "bio" | "createdAt">) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    createdAt: user.createdAt,
  };
}
