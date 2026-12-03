import { prepareBorrow } from "@/lib/borrow";
import { handle, json, parseAddress, parseAmount, parseReserveId } from "@/lib/server";

export const dynamic = "force-dynamic";

// POST { user, reserveId, pledge, borrowUsdc }
//   pledge      raw stock units to add as collateral ("0" to borrow against what is already pledged)
//   borrowUsdc  USDC base units (6 decimals) to receive
//
// The browser only says what the user wants. Everything that decides whether it is allowed is
// re-read from Base in prepareBorrow, and the batch is dry-run as the user's wallet before it is
// returned for signing.
export function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const r = await prepareBorrow(
      parseAddress(body.user),
      parseReserveId(body.reserveId),
      parseAmount(body.pledge, "pledge"),
      parseAmount(body.borrowUsdc, "borrowUsdc"),
    );
    return json(r.body, r.status);
  });
}
