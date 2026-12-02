import type { MarketSession } from "./policy";

// Coinbase's stock prices reach Aave through Chainlink feeds that publish from Sunday 20:00 to
// Friday 20:00 New York time. Outside that window the feed holds the last value and the first
// update after the reopen lands in one step. We call that window "closed" and lend less in it.
//
// A feed can also go quiet inside the window: US market holidays, and the pause Coinbase applies
// during a split or other corporate action. Chainlink republishes at least every 24 hours while
// trading, so a feed silent for longer than STALE_AFTER_S is treated as closed too.

export const STALE_AFTER_S = 26 * 60 * 60;

/** Day of week (0 = Sunday) and hour in New York for a unix timestamp. */
export function newYorkClock(unixSeconds: number): { day: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(unixSeconds * 1000));
  const weekday = parts.find((p) => p.type === "weekday")!.value;
  const hour = Number(parts.find((p) => p.type === "hour")!.value);
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday);
  return { day, hour };
}

/** True inside the feeds' weekly publishing window (Sun 20:00 to Fri 20:00 New York). */
export function inFeedWindow(unixSeconds: number): boolean {
  const { day, hour } = newYorkClock(unixSeconds);
  if (day === 6) return false; // Saturday
  if (day === 0) return hour >= 20; // Sunday evening onwards
  if (day === 5) return hour < 20; // Friday until 20:00
  return true;
}

/** The session to lend under. `oldestFeedUpdate` is the oldest updatedAt among the stocks the
 *  user holds: one silent feed is enough to be careful with the whole position. */
export function marketSession(now: number, oldestFeedUpdate: number): MarketSession {
  if (!inFeedWindow(now)) return "closed";
  if (now - oldestFeedUpdate > STALE_AFTER_S) return "closed";
  return "open";
}
