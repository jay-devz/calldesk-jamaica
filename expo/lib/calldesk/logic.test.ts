import { describe, expect, test } from "bun:test";

import {
  bestHour,
  bookingRate,
  buildQueue,
  type Call,
  callbacksDue,
  DEFAULT_SETTINGS,
  type Lead,
  type Outcome,
  parseImport,
  pickupRate,
  streak,
  tally,
} from "./logic";

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();
let n = 0;
const call = (when: number, outcome: Outcome = "no_answer", leadId = "a"): Call => ({
  id: `c${n++}`,
  leadId,
  name: "Lead",
  niche: "Bakery",
  at: when,
  outcome,
});
const lead = (id: string, extra: Partial<Lead> = {}): Lead => ({
  id,
  name: id,
  niche: "Bakery",
  phone: `876555010${id.length}`,
  notes: "",
  createdAt: 0,
  ...extra,
});

test("defaults: daily target 50, countdown 5 seconds", () => {
  expect(DEFAULT_SETTINGS).toEqual({ dailyTarget: 50, countdown: 5 });
});

describe("paste-in import", () => {
  test("reads name, niche, phone lines", () => {
    const r = parseImport("Blue Bakery, Bakery, 876-555-0101\nTop Auto, Auto repair, (876) 555 0102", []);
    expect(r.leads).toEqual([
      { name: "Blue Bakery", niche: "Bakery", phone: "(876) 555-0101" },
      { name: "Top Auto", niche: "Auto repair", phone: "(876) 555-0102" },
    ]);
    expect(r.duplicates).toBe(0);
    expect(r.invalid).toBe(0);
  });

  test("skips a phone number that is already a lead, however it is written", () => {
    const r = parseImport("Blue Bakery, Bakery, 1 876 555 0101\nNew Place, Salon, 555-0109", ["(876) 555-0101"]);
    expect(r.leads.map((l) => l.name)).toEqual(["New Place"]);
    expect(r.duplicates).toBe(1);
  });

  test("skips a number repeated inside the same paste", () => {
    const r = parseImport("A, Salon, 8765550111\nB, Salon, 876-555-0111", []);
    expect(r.leads.map((l) => l.name)).toEqual(["A"]);
    expect(r.duplicates).toBe(1);
  });

  test("counts lines that are not name, niche, phone as invalid", () => {
    const r = parseImport("Just a name\nA, Salon, no phone\n\nB, Salon, 8765550112", []);
    expect(r.leads.length).toBe(1);
    expect(r.invalid).toBe(2);
  });
});

describe("rates", () => {
  const calls = [call(1, "no_answer"), call(2, "no_answer"), call(3, "not_interested"), call(4, "callback"), call(5, "booked")];

  test("pick-up rate is every answered call over all calls", () => {
    expect(pickupRate(tally(calls))).toBe(3 / 5);
  });

  test("booking rate is booked calls over all calls", () => {
    expect(bookingRate(tally(calls))).toBe(1 / 5);
  });

  test("no calls gives no rate", () => {
    expect(pickupRate(tally([]))).toBeNull();
    expect(bookingRate(tally([]))).toBeNull();
  });
});

describe("best hour to call", () => {
  test("is the hour with the highest pick-up rate", () => {
    const calls = [
      call(at(2026, 12, 21, 9), "no_answer"),
      call(at(2026, 12, 21, 9, 20), "no_answer"),
      call(at(2026, 12, 21, 9, 40), "booked"),
      call(at(2026, 12, 21, 14), "booked"),
      call(at(2026, 12, 22, 14, 10), "callback"),
      call(at(2026, 12, 22, 14, 30), "no_answer"),
    ];
    expect(bestHour(calls)).toEqual({ hour: 14, rate: 2 / 3, calls: 3 });
  });

  test("ignores hours with too few calls", () => {
    expect(bestHour([call(at(2026, 12, 21, 9), "booked")])).toBeNull();
  });
});

describe("calling streak", () => {
  // 24 Dec 2026 is a Thursday.
  const now = at(2026, 12, 24, 12);

  test("counts days in a row ending today", () => {
    expect(streak([call(at(2026, 12, 24)), call(at(2026, 12, 23)), call(at(2026, 12, 22))], now)).toBe(3);
  });

  test("today without a call yet does not break it", () => {
    expect(streak([call(at(2026, 12, 23)), call(at(2026, 12, 22))], now)).toBe(2);
  });

  test("a missed weekday ends it", () => {
    expect(streak([call(at(2026, 12, 24)), call(at(2026, 12, 22))], now)).toBe(1);
  });

  test("a weekend without calls is passed over", () => {
    // Monday 21, Friday 18, Thursday 17.
    const calls = [call(at(2026, 12, 21)), call(at(2026, 12, 18)), call(at(2026, 12, 17))];
    expect(streak(calls, at(2026, 12, 21, 12))).toBe(3);
  });

  test("no calls is no streak", () => {
    expect(streak([], now)).toBe(0);
  });
});

describe("call order", () => {
  const now = at(2026, 12, 24, 12);

  test("due callbacks first, then new leads in list order, then earlier no-answers", () => {
    const leads = [
      lead("fresh1"),
      lead("retry", {}),
      lead("due", { callbackAt: at(2026, 12, 24, 11) }),
      lead("fresh2"),
    ];
    const calls = [call(at(2026, 12, 23), "no_answer", "retry"), call(at(2026, 12, 23), "callback", "due")];
    expect(buildQueue(leads, calls, now).map((l) => l.id)).toEqual(["due", "fresh1", "fresh2", "retry"]);
  });

  test("leaves out booked, not interested, later callbacks and today's no-answers", () => {
    const leads = [lead("booked"), lead("no"), lead("later", { callbackAt: at(2026, 12, 24, 16) }), lead("today")];
    const calls = [
      call(at(2026, 12, 23), "booked", "booked"),
      call(at(2026, 12, 23), "not_interested", "no"),
      call(at(2026, 12, 24, 9), "no_answer", "today"),
    ];
    expect(buildQueue(leads, calls, now)).toEqual([]);
  });

  test("callbacks due lists today's and overdue ones, soonest first", () => {
    const leads = [
      lead("tomorrow", { callbackAt: at(2026, 12, 25, 9) }),
      lead("later", { callbackAt: at(2026, 12, 24, 16) }),
      lead("overdue", { callbackAt: at(2026, 12, 23, 9) }),
    ];
    expect(callbacksDue(leads, now).map((l) => l.id)).toEqual(["overdue", "later"]);
  });
});
