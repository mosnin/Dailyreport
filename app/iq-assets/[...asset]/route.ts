import { learnOrigin } from "@/lib/applied";
import { NextRequest } from "next/server";

// The statically generated Learn document has a separate Next asset namespace.
// Only request static files. No browser credentials travel to the other deployment.
export async function GET(req: NextRequest, context: { params: Promise<{ asset: string[] }> }) {
  const { asset } = await context.params;
  if (
    asset.length < 3 ||
    asset[0] !== "_next" ||
    asset[1] !== "static" ||
    asset.some((s) => !s || s === "." || s === ".." || /[\/\\\0]/.test(s))
  )
    return new Response(null, { status: 404 });
  const url = new URL(asset.map(encodeURIComponent).join("/"), learnOrigin);
  const version = req.nextUrl.searchParams.get("dpl");
  if (version && /^dpl_[a-zA-Z0-9]+$/.test(version)) url.searchParams.set("dpl", version);
  try {
    const res = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(16000),
    });
    const type = res.headers.get("content-type") ?? "";
    if (
      !res.ok ||
      !/^(text\/css|application\/(javascript|wasm|json|font-woff)|text\/javascript|font\/|image\/)/i.test(
        type,
      )
    )
      return new Response(null, { status: 404 });
    return new Response(res.body, {
      headers: {
        "Content-Type": type,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
        "Vercel-CDN-Cache-Control": "public, max-age=31536000",
      },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
