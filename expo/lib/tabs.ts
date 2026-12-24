import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import { palette } from "./theme";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

/** The app's places, most used first. Both tab layouts map over this list. */
export const tabs: AppTab[] = [
  { name: "index", title: "Today", sf: { default: "phone", selected: "phone.fill" }, md: "call", web: "call" },
  { name: "leads", title: "Leads", sf: { default: "person.2", selected: "person.2.fill" }, md: "group", web: "group" },
  { name: "scripts", title: "Scripts", sf: { default: "doc.text", selected: "doc.text.fill" }, md: "description", web: "description" },
  { name: "stats", title: "Stats", sf: { default: "chart.bar", selected: "chart.bar.fill" }, md: "bar_chart", web: "bar_chart" },
  { name: "settings", title: "Settings", sf: { default: "gearshape", selected: "gearshape.fill" }, md: "settings", web: "settings" },
];

export const accent = palette.dark.primary;
/** The selected tab's pill on Android: the accent mixed into the ground. */
export const accentTint = "#1d4a35";
