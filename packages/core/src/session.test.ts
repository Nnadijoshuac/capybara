import { describe, expect, it } from "vitest";
import { inFeedWindow, marketSession, newYorkClock, STALE_AFTER_S } from "./session";

// Unix time for a New York wall-clock moment in December 2026 (EST, UTC-5).
const ny = (day: number, hour: number) => Date.UTC(2026, 11, day, hour + 5) / 1000;

describe("New York clock", () => {
  it("reads weekday and hour in New York, not UTC", () => {
    // Wed 2 Dec 2026 23:00 NY is Thu 04:00 UTC
    expect(newYorkClock(ny(2, 23))).toEqual({ day: 3, hour: 23 });
  });
});

describe("feed window", () => {
  it("is open on a weekday", () => {
    expect(inFeedWindow(ny(2, 11))).toBe(true); // Wednesday
  });
  it("closes at 20:00 on Friday", () => {
    expect(inFeedWindow(ny(4, 19))).toBe(true);
    expect(inFeedWindow(ny(4, 20))).toBe(false);
  });
  it("is closed all Saturday", () => {
    expect(inFeedWindow(ny(5, 12))).toBe(false);
  });
  it("reopens at 20:00 on Sunday", () => {
    expect(inFeedWindow(ny(6, 19))).toBe(false);
    expect(inFeedWindow(ny(6, 20))).toBe(true);
  });
});

describe("market session", () => {
  it("is open in the window with fresh prices", () => {
    expect(marketSession(ny(2, 11), ny(2, 10))).toBe("open");
  });
  it("is closed on the weekend however fresh the price looks", () => {
    expect(marketSession(ny(5, 12), ny(5, 11))).toBe("closed");
  });
  it("is closed when a feed has been silent longer than a day, e.g. a holiday or a stock split", () => {
    const now = ny(2, 11);
    expect(marketSession(now, now - STALE_AFTER_S - 1)).toBe("closed");
    expect(marketSession(now, now - STALE_AFTER_S + 60)).toBe("open");
  });
});
