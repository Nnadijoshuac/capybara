import { NextResponse, type NextRequest } from "next/server";

// Coinbase tokenized stocks are offered only outside the United States, and Base's Stocks Maxxing
// rules exclude products that enable trading for US users. Vercel tells us the visitor's country;
// US visitors get a plain explanation instead of the app. Locally the header is absent.
const BLOCKED = new Set(["US"]);

export function proxy(req: NextRequest) {
  const country = req.headers.get("x-vercel-ip-country");
  if (country && BLOCKED.has(country)) {
    const body = { error: "Capybara is not available in the United States. Coinbase tokenized stocks are offered only outside the US." };
    if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json(body, { status: 451 });
    return new NextResponse(body.error, { status: 451, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
