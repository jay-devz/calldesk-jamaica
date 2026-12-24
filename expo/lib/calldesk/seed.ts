import { addDays, type Call, GENERAL, type Lead, type Outcome, type Script, startOfDay } from "./logic";

const EXAMPLE_NOTE = "Example lead, not a real business.";

/** Five example leads with numbers from the 555-01xx range, which is never assigned, and a few days of calls. */
export function sampleData(now: number): { leads: Lead[]; calls: Call[] } {
  const day = (offset: number, hour: number, minute: number) => {
    const d = addDays(startOfDay(now), offset);
    d.setHours(hour, minute, 0, 0);
    return d.getTime();
  };
  const lead = (n: number, name: string, niche: string): Lead => ({
    id: `sample-${n}`,
    name,
    niche,
    phone: `(876) 555-010${n}`,
    notes: EXAMPLE_NOTE,
    createdAt: now - 4 * 86_400_000 + n,
    sample: true,
  });
  const leads = [
    lead(1, "Blue Mountain Bakery", "Bakery"),
    lead(2, "Half Way Tree Auto", "Auto repair"),
    lead(3, "Island Glow Salon", "Salon"),
    lead(4, "Hellshire Fish Hut", "Restaurant"),
    lead(5, "Mandeville Hardware", "Hardware"),
  ];
  let n = 0;
  const call = (leadIndex: number, at: number, outcome: Outcome): Call => {
    const l = leads[leadIndex - 1];
    return { id: `sample-call-${n++}`, leadId: l.id, name: l.name, niche: l.niche, at, outcome, sample: true };
  };
  const calls = [
    call(1, day(-3, 10, 15), "no_answer"),
    call(2, day(-3, 10, 40), "no_answer"),
    call(3, day(-3, 14, 20), "callback"),
    call(5, day(-2, 10, 5), "no_answer"),
    call(1, day(-2, 11, 10), "callback"),
    call(2, day(-2, 14, 35), "not_interested"),
    call(3, day(-1, 10, 30), "booked"),
    call(1, day(-1, 14, 10), "no_answer"),
    call(1, now - 40 * 60_000, "no_answer"),
    call(2, now - 15 * 60_000, "callback"),
  ];
  // The second lead asked for a call back later today.
  leads[1].callbackAt = now + 90 * 60_000;
  return { leads, calls };
}

export const starterScripts: Record<string, Script> = {
  [GENERAL]: {
    script:
      "Hi, is this the owner of [business]?\n\nMy name is [name]. I help small businesses in Jamaica get more customers from their phones and from online searches.\n\nI will be quick: do you have two minutes for me to ask how new customers find you right now?\n\nIf it sounds useful, I would like to book a 15 minute chat this week. Would morning or afternoon suit you better?",
    objections: [
      {
        id: "o1",
        objection: "I'm busy right now",
        reply: "No problem, I caught you at a bad time. When is better, later today or tomorrow morning? I will call you back then.",
      },
      {
        id: "o2",
        objection: "We're not interested",
        reply: "I understand. Just so I know, is it that you have enough customers already, or that the timing is wrong?",
      },
      {
        id: "o3",
        objection: "Send me something on WhatsApp",
        reply: "Happy to. So I send the right thing, what is the one thing you would most like to fix: more calls, more walk-ins or more repeat customers?",
      },
    ],
  },
};
