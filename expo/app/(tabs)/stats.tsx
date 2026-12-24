import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";

import { ScreenTitle, SectionTitle, useTabInsets } from "@/components/calldesk/parts";
import { SegmentedControl, useNow } from "@/components/native";
import { Text } from "@/components/ui/Text";
import {
  addDays,
  bestHour,
  bookingRate,
  hourLabel,
  percent,
  pickupRate,
  startOfDay,
  type StatRow,
  statsByDay,
  statsByNiche,
  statsByWeek,
  tally,
} from "@/lib/calldesk/logic";
import { useData } from "@/lib/calldesk/store";
import { readable } from "@/lib/layout";

type View3 = "day" | "week" | "niche";

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1">
      <Text className="text-[34px] font-extrabold leading-[41px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
      <Text className="text-[15px] text-muted-foreground">{label}</Text>
    </View>
  );
}

export default function StatsScreen() {
  const { calls } = useData();
  const edge = useTabInsets();
  const now = useNow("minute").getTime();
  const [view, setView] = useState<View3>("day");

  const week = useMemo(() => {
    const from = addDays(startOfDay(now), -6).getTime();
    return tally(calls.filter((c) => c.at >= from));
  }, [calls, now]);
  const best = useMemo(() => bestHour(calls), [calls]);
  const rows = useMemo(
    () => (view === "day" ? statsByDay(calls, now, 14) : view === "week" ? statsByWeek(calls, now, 8) : statsByNiche(calls)),
    [calls, now, view],
  );
  const most = Math.max(1, ...rows.map((r) => r.tally.calls));

  const header = (
    <View>
      <ScreenTitle>Stats</ScreenTitle>
      <SectionTitle className="mt-inset">Last 7 days</SectionTitle>
      <View className="flex-row gap-item">
        <Figure value={String(week.calls)} label="calls" />
        <Figure value={percent(pickupRate(week))} label="picked up" />
        <Figure value={percent(bookingRate(week))} label="booked" />
      </View>

      <SectionTitle className="mt-group">Best hour to call</SectionTitle>
      {best ? (
        <View>
          <Text className="text-[28px] font-extrabold text-primary">{hourLabel(best.hour)}</Text>
          <Text className="text-[15px] text-muted-foreground">{`${percent(best.rate)} picked up, from ${best.calls} calls`}</Text>
        </View>
      ) : (
        <Text className="text-[17px] text-muted-foreground">Shows once an hour of the day has at least 3 calls.</Text>
      )}

      <View className="mb-inset mt-group">
        <SegmentedControl
          options={[
            { label: "By day", value: "day" },
            { label: "By week", value: "week" },
            { label: "By niche", value: "niche" },
          ]}
          value={view}
          onChange={setView}
        />
      </View>
      <View className="flex-row gap-item pb-stack">
        <Text className="flex-1 text-[13px] text-muted-foreground">{view === "niche" ? "Niche, all time" : view === "day" ? "Day" : "Week"}</Text>
        <Text className="w-[52px] text-right text-[13px] text-muted-foreground">Calls</Text>
        <Text className="w-[64px] text-right text-[13px] text-muted-foreground">Picked up</Text>
        <Text className="w-[56px] text-right text-[13px] text-muted-foreground">Booked</Text>
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={rows}
        keyExtractor={(r: StatRow) => `${view}-${r.key}`}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text className="py-inset text-[17px] text-muted-foreground">No calls logged yet.</Text>}
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: edge.top + 16, paddingBottom: edge.bottom + 32 }}
        renderItem={({ item }) => (
          <View
            accessible
            accessibilityLabel={`${item.label}: ${item.tally.calls} calls, ${percent(pickupRate(item.tally))} picked up, ${percent(bookingRate(item.tally))} booked`}
            className="min-h-[52px] justify-center gap-inline py-stack"
          >
            <View className="flex-row items-center gap-item">
              <Text className="flex-1 text-[17px] text-foreground">{item.label}</Text>
              <Text className="w-[52px] text-right text-[17px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {String(item.tally.calls)}
              </Text>
              <Text className="w-[64px] text-right text-[17px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {percent(pickupRate(item.tally))}
              </Text>
              <Text className="w-[56px] text-right text-[17px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {percent(bookingRate(item.tally))}
              </Text>
            </View>
            <View className="h-[6px] overflow-hidden rounded-full bg-secondary">
              <View className="h-[6px] rounded-full bg-primary" style={{ width: `${(item.tally.calls / most) * 100}%` }} />
            </View>
          </View>
        )}
      />
    </View>
  );
}
