import { APIError, createAuthMiddleware } from "better-auth/api";
import { z } from "zod";
import { required } from "./storage";
import type { Tables } from "./records";

export const minimumPassword = 8;
const maximumPassword = 256;

// Only the original, verified import can authorize a one-time transfer.
// No identifier supplied by a client can select the legacy user.
async function importedId(id: string, email: string) {
  const source = JSON.parse(
    (await required("original")).bytes.toString(),
  ) as Tables;
  const row = source.users?.find((user) => user.authId === id);
  if (
    typeof row?.clerkId !== "string" ||
    !/^user_[A-Za-z0-9]+$/.test(row.clerkId) ||
    String(row.email).trim().toLowerCase() !== email
  )
    return;
  return row.clerkId;
}

function unavailable(): never {
  throw new APIError("SERVICE_UNAVAILABLE", {
    message: "Sign-in is temporarily unavailable.",
  });
}

// This is a server-to-server check, never a hosted sign-in or session.
// Only a successful check for the same verified primary address can create
// the first Better Auth password. Never fall back after one already exists.
async function matches(id: string, email: string, password: string) {
  const key = process.env.CLERK_SECRET_KEY;
  if (!key || (process.env.VERCEL && !key.startsWith("sk_live_")))
    unavailable();
  const endpoint = "https://api.clerk.com/v1/users/" + id;
  async function request(check: boolean) {
    try {
      const result = await fetch(endpoint + (check ? "/verify_password" : ""), {
        method: check ? "POST" : "GET",
        headers: {
          authorization: "Bearer " + key,
          "content-type": "application/json",
        },
        ...(check
          ? { body: JSON.stringify({ password, honor_lockout: true }) }
          : {}),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      if ([400, 403, 404, 422, 423].includes(result.status)) return null;
      if (result.status !== 200) unavailable();
      return await result.json();
    } catch {
      unavailable();
    }
  }
  const user = await request(false);
  if (
    !user ||
    user.id !== id ||
    user.deleted ||
    user.banned !== false ||
    user.locked !== false ||
    user.two_factor_enabled !== false ||
    user.password_enabled !== true ||
    typeof user.primary_email_address_id !== "string" ||
    !Array.isArray(user.email_addresses)
  )
    return false;
  const primary = user.email_addresses.find(
    (address: { id: string }) => address.id === user.primary_email_address_id,
  );
  if (
    primary?.verification?.status !== "verified" ||
    primary.email_address?.trim().toLowerCase() !== email
  )
    return false;
  const verified = await request(true);
  return verified?.verified === true;
}

export const passwordOptions = {
  enabled: true,
  minPasswordLength: minimumPassword,
  maxPasswordLength: maximumPassword,
  autoSignIn: true,
  requireEmailVerification: false,
};

export const beforeAccount = createAuthMiddleware(async (ctx) => {
  const { path, body, context } = ctx;
  if (path === "/sign-up/email") {
    if (
      typeof body?.name !== "string" ||
      !body.name.trim() ||
      body.name.length > 100 ||
      typeof body.email !== "string" ||
      body.email.length > 254 ||
      body.image
    ) {
      throw new APIError("BAD_REQUEST", {
        message: "Check your name and email.",
      });
    }
    return;
  }
  if (
    path !== "/sign-in/email" &&
    path !== "/sign-in/email-otp" &&
    path !== "/email-otp/send-verification-otp"
  )
    return;
  if (
    typeof body?.email !== "string" ||
    body.email.length > 254 ||
    !z.email().safeParse(body.email).success
  )
    throw new APIError("BAD_REQUEST", { message: "Check your email." });
  const email = body.email.toLowerCase();
  const { internalAdapter } = context;
  const found = await internalAdapter.findUserByEmail(email, {
    includeAccounts: true,
  });
  if (path !== "/sign-in/email") {
    // Password sign-ups do not prove inbox ownership. Never auto-link an
    // unverified password account through an optional sign-in code.
    if (!found?.user.emailVerified)
      throw new APIError("BAD_REQUEST", {
        message: "Use your password to sign in.",
      });
    return;
  }
  if (
    !found?.user.emailVerified ||
    found.accounts.some((a) => a.providerId === "credential")
  )
    return;
  const { password } = body;
  if (
    typeof password !== "string" ||
    !password ||
    password.length > maximumPassword
  )
    return;
  const { id } = found.user;
  const legacy = await importedId(id, email);
  if (!legacy || !(await matches(legacy, email, password))) return;
  await internalAdapter.linkAccount({
    userId: id,
    accountId: id,
    providerId: "credential",
    password: await context.password.hash(password),
  });
  // Better Auth verifies the new hash and issues its own session normally.
});
