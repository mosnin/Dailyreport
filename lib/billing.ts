import { convexSiteUrl, hostedRecords } from "./auth-server";

// Only Convex currently processes subscription callbacks. An existing
// customer can still manage billing independently of the access plan.
export function billingOptions() {
  const portal = Boolean(process.env.CREEM_API_KEY);
  const checkout = portal && !hostedRecords && Boolean(convexSiteUrl && process.env.CREEM_PRODUCT_ID);
  return { portal, checkout };
}
