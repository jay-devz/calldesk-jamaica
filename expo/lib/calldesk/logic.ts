// Pure CallDesk rules: no React, no storage. Covered by logic.test.ts.

export type Outcome = "no_answer" | "not_interested" | "callback" | "booked";

export interface Lead {
  id: string;
  name: string;
  niche: string;
  phone: string;
  notes: string;
  createdAt: number;
  /** When to call back; cleared by the next logged call. */
  callbackAt?: number;
  /** One of the example leads the app ships with. */
  sample?: boolean;
}

export interface Call {
  id: string;
  leadId: string;
  /** Lead name and niche at the time of the call, so stats survive a deleted lead. */
  name: string;
  niche: string;
  at: number;
  outcome: Outcome;
  sample?: boolean;
}

export interface Objection {
  id: string;
  objection: string;
  reply: string;
}

export interface Script {
  script: string;
  objections: Objection[];
}

export interface Settings {
  dailyTarget: number;
  countdown: number;
}

export const DEFAULT_SETTINGS: Settings = { dailyTarget: 50, countdown: 5 };
export const GENERAL = "General";

export const OUTCOMES: Outcome[] = ["no_answer", "not_interested", "callback", "booked"];
export const OUTCOME_LABEL: Record<Outcome, string> = {
  no_answer: "No answer",
  not_interested: "Not interested",
  callback: "Callback",
  booked: "Booked",
};

// MARK: - Phone numbers

/** Digits only, as a 10-digit number where possible: a leading 1 is dropped and a 7-digit number gets Jamaica's 876. */
export function normalizePhone(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  if (d.length === 7) d = `876${d}`;
  return d;
}

export function formatPhone(raw: string): string {
  const d = normalizePhone(raw);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : raw.trim();
}

export function telUri(raw: string): string {
  const d = normalizePhone(raw);
  return d.length === 10 ? `tel:+1${d}` : `tel:${d}`;
}

// MARK: - Import

export interface LeadDraft {
  name: string;
  niche: string;
  phone: string;
}

export interface ImportResult {
  leads: LeadDraft[];
  duplicates: number;
  invalid: number;
}

/**
 * Reads pasted "name, niche, phone" lines. A lead whose phone number is already known, or appears earlier in the
 * same paste, is skipped as a duplicate. A line without three parts or a usable phone number is invalid.
 */
export function parseImport(text: string, existingPhones: readonly string[]): ImportResult {
  const seen = new Set(existingPhones.map(normalizePhone));
  const result: ImportResult = { leads: [], duplicates: 0, invalid: 0 };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split(/[,;\t]/).map((p) => p.trim());
    const phone = parts.pop() ?? "";
    const niche = parts.pop() ?? "";
    const name = parts.join(", ").trim();
    const digits = normalizePhone(phone);
    if (!name || !niche || digits.length < 7) {
      result.invalid++;
      continue;
    }
    if (seen.has(digits)) {
      result.duplicates++;
      continue;
    }
    seen.add(digits);
    result.leads.push({ name, niche, phone: formatPhone(phone) });
  }
  return result;
}

// MARK: - Days

export function startOfDay(t: number | Date): Date {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(d: Date, n: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + n);
  return next;
}

export function dayKey(t: number | Date): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Monday of the week `t` falls in. */
export function startOfWeek(t: number | Date): Date {
  const d = startOfDay(t);
  return addDays(d, -((d.getDay() + 6) % 7));
}

export function callsOnDay(calls: readonly Call[], day: number | Date): Call[] {
  const key = dayKey(day);
  return calls.filter((c) => dayKey(c.at) === key);
}

/**
 * Days in a row with at least one call, ending today. A day with no calls yet does not break the run until it is
 * over, and a Saturday or Sunday without calls is passed over.
 */
export function streak(calls: readonly Call[], now: number): number {
  const days = new Set(calls.map((c) => dayKey(c.at)));
  let d = startOfDay(now);
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  let run = 0;
  for (let i = 0; i < 3660; i++) {
    if (days.has(dayKey(d))) run++;
    else if (d.getDay() !== 0 && d.getDay() !== 6) break;
    d = addDays(d, -1);
  }
  return run;
}

// MARK: - Leads

export function lastCall(calls: readonly Call[], leadId: string): Call | undefined {
  let last: Call | undefined;
  for (const c of calls) if (c.leadId === leadId && (!last || c.at > last.at)) last = c;
  return last;
}

/** The last call to each lead, by lead id. */
export function lastCalls(calls: readonly Call[]): Map<string, Call> {
  const map = new Map<string, Call>();
  for (const c of calls) {
    const prev = map.get(c.leadId);
    if (!prev || c.at > prev.at) map.set(c.leadId, c);
  }
  return map;
}

/** Callbacks due by the end of today, soonest first. */
export function callbacksDue(leads: readonly Lead[], now: number): Lead[] {
  const end = addDays(startOfDay(now), 1).getTime();
  return leads
    .filter((l) => l.callbackAt !== undefined && l.callbackAt < end)
    .sort((a, b) => (a.callbackAt ?? 0) - (b.callbackAt ?? 0));
}

/**
 * The order leads are called in: callbacks whose time has come, then leads never called (in list order), then
 * leads that did not answer on an earlier day (longest wait first). Booked and not-interested leads, and callbacks
 * set for later, are left out.
 */
export function buildQueue(leads: readonly Lead[], calls: readonly Call[], now: number): Lead[] {
  const last = lastCalls(calls);
  const today = dayKey(now);
  const due: Lead[] = [];
  const fresh: Lead[] = [];
  const retry: Lead[] = [];
  for (const lead of leads) {
    if (lead.callbackAt !== undefined) {
      if (lead.callbackAt <= now) due.push(lead);
      continue;
    }
    const call = last.get(lead.id);
    if (!call) fresh.push(lead);
    else if (call.outcome === "no_answer" && dayKey(call.at) !== today) retry.push(lead);
  }
  due.sort((a, b) => (a.callbackAt ?? 0) - (b.callbackAt ?? 0));
  retry.sort((a, b) => (last.get(a.id)?.at ?? 0) - (last.get(b.id)?.at ?? 0));
  return [...due, ...fresh, ...retry];
}

// MARK: - Stats

export interface Tally {
  calls: number;
  /** Calls somebody answered: every outcome but "No answer". */
  picked: number;
  booked: number;
}

export function tally(calls: readonly Call[]): Tally {
  let picked = 0;
  let booked = 0;
  for (const c of calls) {
    if (c.outcome !== "no_answer") picked++;
    if (c.outcome === "booked") booked++;
  }
  return { calls: calls.length, picked, booked };
}

/** Share of calls answered, 0 to 1, or null with no calls. */
export function pickupRate(t: Tally): number | null {
  return t.calls ? t.picked / t.calls : null;
}

/** Share of calls that ended in a booking, 0 to 1, or null with no calls. */
export function bookingRate(t: Tally): number | null {
  return t.calls ? t.booked / t.calls : null;
}

export function percent(rate: number | null): string {
  return rate === null ? "–" : `${Math.round(rate * 100)}%`;
}

export interface StatRow {
  key: string;
  label: string;
  tally: Tally;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The last `days` days, today first. */
export function statsByDay(calls: readonly Call[], now: number, days = 7): StatRow[] {
  const rows: StatRow[] = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(startOfDay(now), -i);
    rows.push({
      key: dayKey(d),
      label: i === 0 ? "Today" : `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`,
      tally: tally(callsOnDay(calls, d)),
    });
  }
  return rows;
}

/** The last `weeks` weeks (Monday to Sunday), this week first. */
export function statsByWeek(calls: readonly Call[], now: number, weeks = 6): StatRow[] {
  const rows: StatRow[] = [];
  for (let i = 0; i < weeks; i++) {
    const start = addDays(startOfWeek(now), -7 * i);
    const end = addDays(start, 7).getTime();
    rows.push({
      key: dayKey(start),
      label: i === 0 ? "This week" : `From ${start.getDate()} ${MONTHS[start.getMonth()]}`,
      tally: tally(calls.filter((c) => c.at >= start.getTime() && c.at < end)),
    });
  }
  return rows;
}

/** Every niche that has calls, most calls first. */
export function statsByNiche(calls: readonly Call[]): StatRow[] {
  const groups = new Map<string, Call[]>();
  for (const c of calls) {
    const key = c.niche.trim() || "No niche";
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  return [...groups.entries()]
    .map(([niche, list]) => ({ key: niche, label: niche, tally: tally(list) }))
    .sort((a, b) => b.tally.calls - a.tally.calls || a.label.localeCompare(b.label));
}

export interface BestHour {
  /** Hour of the day the call started in, 0 to 23. */
  hour: number;
  rate: number;
  calls: number;
}

/**
 * The hour of the day with the highest pick-up rate, among hours with at least `minCalls` calls. A tie goes to the
 * hour with more calls, then the earlier hour.
 */
export function bestHour(calls: readonly Call[], minCalls = 3): BestHour | null {
  const hours = new Map<number, Call[]>();
  for (const c of calls) {
    const h = new Date(c.at).getHours();
    hours.set(h, [...(hours.get(h) ?? []), c]);
  }
  let best: BestHour | null = null;
  for (const [hour, list] of [...hours.entries()].sort((a, b) => a[0] - b[0])) {
    if (list.length < minCalls) continue;
    const rate = pickupRate(tally(list)) ?? 0;
    if (!best || rate > best.rate || (rate === best.rate && list.length > best.calls)) {
      best = { hour, rate, calls: list.length };
    }
  }
  return best;
}

export function hourLabel(hour: number): string {
  const fmt = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h % 24 < 12 ? "am" : "pm"}`;
  return `${fmt(hour)} – ${fmt(hour + 1)}`;
}

/** A moment as people say it: "Thu 24 Dec, 2:30 pm". */
export function when(t: number): string {
  const d = new Date(t);
  const h = d.getHours();
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

// MARK: - CSV

function cell(value: string | number): string {
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function stamp(t: number): string {
  const d = new Date(t);
  return `${dayKey(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function leadsCsv(leads: readonly Lead[], calls: readonly Call[]): string {
  const last = lastCalls(calls);
  const counts = new Map<string, number>();
  for (const c of calls) counts.set(c.leadId, (counts.get(c.leadId) ?? 0) + 1);
  const rows = leads.map((l) => {
    const call = last.get(l.id);
    return [
      l.name,
      l.niche,
      l.phone,
      l.notes,
      counts.get(l.id) ?? 0,
      call ? OUTCOME_LABEL[call.outcome] : "",
      call ? stamp(call.at) : "",
      l.callbackAt ? stamp(l.callbackAt) : "",
    ];
  });
  const head = ["Name", "Niche", "Phone", "Notes", "Calls", "Last outcome", "Last call", "Callback"];
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export function callsCsv(calls: readonly Call[]): string {
  const rows = [...calls].sort((a, b) => a.at - b.at).map((c) => [stamp(c.at), c.name, c.niche, OUTCOME_LABEL[c.outcome]]);
  return [["When", "Lead", "Niche", "Outcome"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
