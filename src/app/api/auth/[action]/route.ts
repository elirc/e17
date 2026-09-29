import { NextRequest } from "next/server";

import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
} from "@/lib/auth";
import { fail, ok, serializeUser } from "@/lib/api";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ action: string }> },
) {
  const { action } = await context.params;

  try {
    if (action !== "me") {
      return fail("Not found.", 404);
    }

    const user = await getCurrentUser();
    return ok({ user: user ? serializeUser(user) : null });
  } catch (error) {
    return fail(error, 500);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ action: string }> },
) {
  const { action } = await context.params;

  try {
    const body = await request.json().catch(() => ({}));

    switch (action) {
      case "register": {
        const result = await registerUser(body);
        return ok({
          user: serializeUser(result.user),
          verificationToken: result.verificationToken.token,
        });
      }
      case "login": {
        const user = await loginUser(body);
        return ok({ user: serializeUser(user) });
      }
      case "logout": {
        await logoutUser();
        return ok({ success: true });
      }
      case "verify-email": {
        const user = await verifyEmail(String(body.token ?? ""));
        return ok({ user: serializeUser(user) });
      }
      case "forgot-password": {
        const token = await requestPasswordReset(String(body.email ?? ""));
        return ok({ success: true, token: token?.token ?? null });
      }
      case "reset-password": {
        await resetPassword(String(body.token ?? ""), String(body.password ?? ""));
        return ok({ success: true });
      }
      default:
        return fail("Not found.", 404);
    }
  } catch (error) {
    return fail(error);
  }
}
