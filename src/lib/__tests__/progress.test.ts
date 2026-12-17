import { describe, expect, it } from "vitest";
import { completionPercent, isOverdue, todayIST } from "../progress";

describe("completionPercent", () => {
  it("is 0 when nothing is assigned (no division by zero)", () => {
    expect(completionPercent(0, 0)).toBe(0);
  });
  it("is completed / total x 100", () => {
    expect(completionPercent(2, 5)).toBe(40);
    expect(completionPercent(3, 3)).toBe(100);
    expect(completionPercent(0, 4)).toBe(0);
  });
  it("rounds to a whole number", () => {
    expect(completionPercent(1, 3)).toBe(33);
    expect(completionPercent(2, 3)).toBe(67);
  });
});

describe("todayIST", () => {
  it("uses India time, which is 5h30 ahead of UTC", () => {
    expect(todayIST(new Date("2026-12-17T10:00:00Z"))).toBe("2026-12-17");
    expect(todayIST(new Date("2026-12-17T20:00:00Z"))).toBe("2026-12-18");
  });
});

describe("isOverdue", () => {
  const today = new Date("2026-12-17T10:00:00Z");
  it("flags unfinished work past its due date", () => {
    expect(isOverdue("pending", "2026-12-10", today)).toBe(true);
    expect(isOverdue("in_progress", "2026-12-16", today)).toBe(true);
  });
  it("flips at midnight India time, not midnight UTC", () => {
    const lateEveningUtc = new Date("2026-12-17T20:00:00Z"); // 01:30 on the 18th in IST
    expect(isOverdue("pending", "2026-12-17", lateEveningUtc)).toBe(true);
  });
  it("ignores completed work, future dates and missing dates", () => {
    expect(isOverdue("completed", "2026-12-10", today)).toBe(false);
    expect(isOverdue("pending", "2026-12-17", today)).toBe(false);
    expect(isOverdue("pending", null, today)).toBe(false);
  });
});
