import { describe, expect, it } from "vitest";
import { nextDispatchDate } from "../src/lib/dispatch";

const XMAS = [
  "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28",
  "2026-12-31", "2027-01-01", "2027-01-02",
];

describe("nextDispatchDate (Part 2)", () => {
  it("same day when approved on a weekday morning (winter, GMT)", () => {
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"))).toBe("2027-01-11");
  });
  it("next day when approved in the afternoon", () => {
    expect(nextDispatchDate(new Date("2027-01-11T12:30:00Z"))).toBe("2027-01-12");
  });
  it("Friday afternoon goes out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-15T13:00:00Z"))).toBe("2027-01-18");
  });
  it("weekend approvals go out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-16T09:00:00Z"))).toBe("2027-01-18");
  });
  it("skips closure dates", () => {
    expect(nextDispatchDate(new Date("2026-12-22T13:00:00Z"), XMAS)).toBe("2026-12-29");
  });

  // ---- Additional tests for risky cases ----

  it("exactly 12:00 UK time (midday boundary) → next dispatch day", () => {
    // 12:00 is NOT before midday, so it should go to the next day
    expect(nextDispatchDate(new Date("2027-01-11T12:00:00Z"))).toBe("2027-01-12");
  });

  it("one second before midday → same day", () => {
    expect(nextDispatchDate(new Date("2027-01-11T11:59:59Z"))).toBe("2027-01-11");
  });

  it("Saturday morning goes out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-17T08:00:00Z"))).toBe("2027-01-18");
  });

  it("Sunday evening goes out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-18T20:00:00Z"))).toBe("2027-01-19");
  });

  it("BST summer time: 11:30 UTC = 12:30 BST → next day", () => {
    // In summer (BST), UK is UTC+1, so 11:30 UTC = 12:30 UK time → past midday
    // 2027-07-07 is a Wednesday
    expect(nextDispatchDate(new Date("2027-07-07T11:30:00Z"))).toBe("2027-07-08");
  });

  it("BST summer time: 10:30 UTC = 11:30 BST → same day", () => {
    // 10:30 UTC = 11:30 UK time → before midday, same day dispatch
    // 2027-07-07 is a Wednesday
    expect(nextDispatchDate(new Date("2027-07-07T10:30:00Z"))).toBe("2027-07-07");
  });

  it("BST: exactly 11:00 UTC = exactly 12:00 BST → next day", () => {
    // 11:00 UTC = 12:00 UK time (BST) → at midday, not before it
    // 2027-07-07 is a Wednesday
    expect(nextDispatchDate(new Date("2027-07-07T11:00:00Z"))).toBe("2027-07-08");
  });

  it("BST Friday afternoon → Monday", () => {
    // 2027-07-09 is a Friday; 14:00 UTC = 15:00 BST → next dispatch = Monday
    expect(nextDispatchDate(new Date("2027-07-09T14:00:00Z"))).toBe("2027-07-12");
  });

  it("closure on a Monday pushes to Tuesday", () => {
    // 2027-01-15 is Friday afternoon → normally Monday 2027-01-18
    // but if Monday is closed, skip to Tuesday 2027-01-19
    expect(nextDispatchDate(new Date("2027-01-15T13:00:00Z"), ["2027-01-18"])).toBe("2027-01-19");
  });

  it("consecutive closures skip all of them", () => {
    // Monday, Tuesday, Wednesday all closed → Thursday
    expect(
      nextDispatchDate(new Date("2027-01-15T13:00:00Z"), [
        "2027-01-18",
        "2027-01-19",
        "2027-01-20",
      ]),
    ).toBe("2027-01-21");
  });

  it("closure today (morning) still skips to next dispatch day", () => {
    // 2027-01-11 is a Monday, before midday, but it's closed
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"), ["2027-01-11"])).toBe("2027-01-12");
  });

  it("empty closures array works fine", () => {
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"), [])).toBe("2027-01-11");
  });
});
