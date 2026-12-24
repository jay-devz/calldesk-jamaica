import { defineNotifications } from "@/lib/os/notifications";

/** The one kind of notification CallDesk sends: a callback whose time has come. */
export const reminders = defineNotifications({
  callback: { label: "Callback reminders", interruption: "timeSensitive" },
});
