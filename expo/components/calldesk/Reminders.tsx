import { router } from "expo-router";
import { useMemo } from "react";

import { NotificationPrimer } from "@/components/os/NotificationPrimer";
import { formatPhone } from "@/lib/calldesk/logic";
import { reminders } from "@/lib/calldesk/reminders";
import { useData } from "@/lib/calldesk/store";

/** Keeps the phone's pending notifications equal to the callbacks still to come, and asks once, after the first callback. */
export function Reminders() {
  const { leads, wantsReminders } = useData();
  const planned = useMemo(
    () =>
      leads
        .filter((l) => l.callbackAt !== undefined)
        .map((l) => ({
          id: l.id,
          kind: "callback" as const,
          title: `Call back ${l.name}`,
          body: `${l.niche} · ${formatPhone(l.phone)}`,
          at: new Date(l.callbackAt ?? 0),
        })),
    [leads],
  );
  reminders.useSchedule(planned);
  reminders.useAction("callback", (e) => router.push({ pathname: "/lead/[id]", params: { id: e.id } }));
  return (
    <NotificationPrimer
      when={wantsReminders}
      symbol="bell"
      title="Callback reminders"
      body="CallDesk will notify you at the date and time you set for each callback, and at no other time."
    />
  );
}
