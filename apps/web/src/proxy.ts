import { NextResponse, type NextRequest } from "next/server";
import { PREVIEW_HOLDER } from "@/lib/preview";

// Coinbase tokenized stocks are offered only outside the United States, and Base's Stocks Maxxing
// rules exclude products that enable trading for US users. Vercel tells us the visitor's country;
// locally the header is absent.
//
// US visitors can look but not borrow. They get the pages, the read-only market and account data,
// and the preview, which builds loans only for the preview wallet, whose key nobody here holds.
// Building a loan for any other wallet, and every agent route, answers 451.
const BLOCKED = new Set(["US"]);
const READ_ONLY = [/^\/$/, /^\/app$/, /^\/api\/market$/, /^\/api\/account\/[^/]+$/];
const PREVIEW_ONLY = new Set(["/api/borrow", "/api/repay", "/api/withdraw"]);
const MESSAGE = "Borrowing with Capybara is not available in the US.";

export async function proxy(req: NextRequest) {
  const country = req.headers.get("x-vercel-ip-country");
  if (!country || !BLOCKED.has(country)) return NextResponse.next();

  const path = req.nextUrl.pathname;
  if (READ_ONLY.some((r) => r.test(path)) || path.startsWith("/poses/") || /\.(png|jpg|svg|webp|ico)$/.test(path)) {
    return NextResponse.next();
  }
  if (PREVIEW_ONLY.has(path) && req.method === "POST") {
    const body = (await req.clone().json().catch(() => ({}))) as { user?: unknown };
    if (typeof body.user === "string" && body.user.toLowerCase() === PREVIEW_HOLDER.toLowerCase()) return NextResponse.next();
  }
  if (path.startsWith("/api/")) return NextResponse.json({ error: MESSAGE }, { status: 451 });
  return new NextResponse(MESSAGE, { status: 451, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
