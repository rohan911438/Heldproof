import { parseList, unsubscribe } from "@/server/unsubscribe";

export const dynamic = "force-dynamic";

/** RFC 8058 one-click unsubscribe (List-Unsubscribe-Post). Mail clients POST here without user interaction. */
export async function POST(req: Request, ctx: RouteContext<"/api/unsubscribe/[token]">) {
  const { token } = await ctx.params;
  const ok = await unsubscribe(token, parseList(new URL(req.url).searchParams.get("list")));
  return new Response(ok ? "Unsubscribed" : "Not found", { status: ok ? 200 : 404, headers: { "cache-control": "no-store" } });
}
