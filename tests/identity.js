import { register } from "@convex-dev/better-auth/test";
import { api, components } from "../convex/_generated/api";

export function accountFactory(store) {
  register(store);
  const component = components.betterAuth;
  return async function identity(email, name, emailVerified = true) {
    const now = Date.now();
    const insert = (model, fields) =>
      store.run(ctx => ctx.runMutation(component.adapter.create, {
        input: { model, data: { createdAt: now, updatedAt: now, ...fields } },
      }));
    const user = await insert("user", { email, name, emailVerified });
    const session = await insert("session", {
      userId: user._id, token: crypto.randomUUID(), expiresAt: now + 3600000,
    });
    const claims = { subject: user._id, sessionId: session._id };
    const owner = store.withIdentity(claims);
    return {
      owner, claims, ensure: () => owner.mutation(api.users.ensure, {}),
    };
  };
}
