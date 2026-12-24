import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import {
  type Call,
  DEFAULT_SETTINGS,
  formatPhone,
  type Lead,
  type LeadDraft,
  type Outcome,
  type Script,
  type Settings,
} from "./logic";
import { sampleData, starterScripts } from "./seed";

export interface State {
  loaded: boolean;
  leads: Lead[];
  calls: Call[];
  scripts: Record<string, Script>;
  settings: Settings;
  /** Set once the person saves a callback, the moment reminders start to matter. */
  wantsReminders: boolean;
}

// Calls are kept one month per key, so a year of 100 calls a day never makes one oversized row.
const KEYS = { leads: "calldesk.leads", scripts: "calldesk.scripts", settings: "calldesk.settings", months: "calldesk.months" };
const monthKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const callsKey = (month: string) => `calldesk.calls.${month}`;

let state: State = { loaded: false, leads: [], calls: [], scripts: {}, settings: DEFAULT_SETTINGS, wantsReminders: false };
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  for (const notify of listeners) notify();
}

const save = (key: string, value: unknown) => {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch((e) => console.warn("CallDesk could not save", key, e));
};

function saveCalls(months: Iterable<string>) {
  const all = new Set(state.calls.map((c) => monthKey(c.at)));
  for (const m of new Set(months)) {
    if (all.has(m)) save(callsKey(m), state.calls.filter((c) => monthKey(c.at) === m));
    else AsyncStorage.removeItem(callsKey(m)).catch(() => {});
  }
  save(KEYS.months, [...all]);
}

let counter = 0;
export function newId(): string {
  return `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

async function read<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

let loading: Promise<void> | null = null;

/** Reads what the phone holds; on the very first launch, fills in the example leads and starter script. */
export function load(): Promise<void> {
  loading ??= (async () => {
    try {
      const leads = await read<Lead[]>(KEYS.leads);
      if (leads === null) {
        const sample = sampleData(Date.now());
        set({ loaded: true, leads: sample.leads, calls: sample.calls, scripts: starterScripts, settings: DEFAULT_SETTINGS });
        save(KEYS.leads, state.leads);
        save(KEYS.scripts, state.scripts);
        save(KEYS.settings, state.settings);
        saveCalls(state.calls.map((c) => monthKey(c.at)));
        return;
      }
      const months = (await read<string[]>(KEYS.months)) ?? [];
      const chunks = await Promise.all(months.map((m) => read<Call[]>(callsKey(m))));
      set({
        loaded: true,
        leads,
        calls: chunks.flatMap((c) => c ?? []).sort((a, b) => a.at - b.at),
        scripts: (await read<Record<string, Script>>(KEYS.scripts)) ?? starterScripts,
        settings: { ...DEFAULT_SETTINGS, ...(await read<Settings>(KEYS.settings)) },
      });
    } catch (e) {
      console.warn("CallDesk could not read its saved data", e);
      set({ loaded: true });
    }
  })();
  return loading;
}

export function getState(): State {
  return state;
}

export function useData(): State {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    getState,
    getState,
  );
}

// MARK: - Leads

function setLeads(leads: Lead[]) {
  set({ leads });
  save(KEYS.leads, leads);
}

export function addLead(draft: LeadDraft & { notes?: string }): Lead {
  const lead: Lead = {
    id: newId(),
    name: draft.name.trim(),
    niche: draft.niche.trim(),
    phone: formatPhone(draft.phone),
    notes: draft.notes?.trim() ?? "",
    createdAt: Date.now(),
  };
  setLeads([...state.leads, lead]);
  return lead;
}

export function addLeads(drafts: LeadDraft[]) {
  const now = Date.now();
  const added = drafts.map((d, i) => ({ id: newId(), ...d, notes: "", createdAt: now + i }));
  setLeads([...state.leads, ...added]);
}

export function updateLead(id: string, patch: Partial<Omit<Lead, "id">>) {
  setLeads(state.leads.map((l) => (l.id === id ? { ...l, ...patch } : l)));
}

/** Removes the lead (its calls stay in the stats) and returns how to put it back. */
export function deleteLead(id: string): () => void {
  const index = state.leads.findIndex((l) => l.id === id);
  if (index < 0) return () => {};
  const lead = state.leads[index];
  setLeads(state.leads.filter((l) => l.id !== id));
  return () => {
    if (state.leads.some((l) => l.id === id)) return;
    const next = [...state.leads];
    next.splice(Math.min(index, next.length), 0, lead);
    setLeads(next);
  };
}

// MARK: - Calls

/** Logs a call now. A callback sets the lead's callback time; any other outcome clears it. Returns the undo. */
export function logCall(leadId: string, outcome: Outcome, callbackAt?: number): () => void {
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) return () => {};
  const before = lead.callbackAt;
  const call: Call = { id: newId(), leadId, name: lead.name, niche: lead.niche, at: Date.now(), outcome };
  set({ calls: [...state.calls, call], wantsReminders: state.wantsReminders || outcome === "callback" });
  saveCalls([monthKey(call.at)]);
  updateLead(leadId, { callbackAt: outcome === "callback" ? callbackAt : undefined });
  return () => {
    set({ calls: state.calls.filter((c) => c.id !== call.id) });
    saveCalls([monthKey(call.at)]);
    updateLead(leadId, { callbackAt: before });
  };
}

// MARK: - Scripts and settings

export function setScript(niche: string, script: Script) {
  const scripts = { ...state.scripts, [niche]: script };
  set({ scripts });
  save(KEYS.scripts, scripts);
}

export function setSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  set({ settings });
  save(KEYS.settings, settings);
}

// MARK: - Example data

export function hasSamples(s: State): boolean {
  return s.leads.some((l) => l.sample) || s.calls.some((c) => c.sample);
}

/** Removes the example leads and their example calls. Returns the undo. */
export function clearSamples(): () => void {
  const before = { leads: state.leads, calls: state.calls };
  const months = state.calls.filter((c) => c.sample).map((c) => monthKey(c.at));
  set({ calls: state.calls.filter((c) => !c.sample) });
  saveCalls(months);
  setLeads(state.leads.filter((l) => !l.sample));
  return () => {
    set({ calls: before.calls });
    saveCalls(before.calls.map((c) => monthKey(c.at)));
    setLeads(before.leads);
  };
}
