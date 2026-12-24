import { router } from "expo-router";
import { FlatList, Pressable, View } from "react-native";

import { BigButton, Divider, OutcomeTag, Row, SectionTitle, useTabInsets } from "@/components/calldesk/parts";
import { useNow } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { buildQueue, callbacksDue, callsOnDay, formatPhone, lastCalls, type Lead, streak } from "@/lib/calldesk/logic";
import { clearSamples, hasSamples, useData } from "@/lib/calldesk/store";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function timeOf(t: number): string {
  const d = new Date(t);
  const h = d.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** One mark per call in the daily target, in fives, filled as calls are made: the call sheet's tally. */
function TallyStrip({ made, target }: { made: number; target: number }) {
  const c = useThemeColors();
  const label = `${made} of ${target} calls made today`;
  // Past 100 marks the sheet would fill the screen, so a long target is one bar.
  if (target > 100) {
    return (
      <View accessible accessibilityRole="progressbar" accessibilityLabel={label} className="h-[22px] overflow-hidden rounded-full bg-secondary">
        <View className="h-[22px] rounded-full bg-primary" style={{ width: `${Math.min(1, made / target) * 100}%` }} />
      </View>
    );
  }
  const groups = Array.from({ length: Math.ceil(target / 5) }, (_, g) => Array.from({ length: Math.min(5, target - g * 5) }, (_, i) => g * 5 + i));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} className="flex-row flex-wrap" style={{ columnGap: 12, rowGap: 8 }}>
      {groups.map((group) => (
        <View key={group[0]} className="flex-row" style={{ gap: 4 }}>
          {group.map((i) => (
            <View key={i} style={{ width: 8, height: 22, borderRadius: 3, backgroundColor: i < made ? c.primary : c.secondary }} />
          ))}
        </View>
      ))}
    </View>
  );
}

export default function TodayScreen() {
  const data = useData();
  const now = useNow("minute").getTime();
  const edge = useTabInsets();
  const toast = useToast();
  useToastClearance(96 + edge.bottom);

  const made = callsOnDay(data.calls, now).length;
  const target = data.settings.dailyTarget;
  const run = streak(data.calls, now);
  const due = callbacksDue(data.leads, now);
  const queue = buildQueue(data.leads, data.calls, now);
  const next = queue[0];
  const last = lastCalls(data.calls);
  const today = new Date(now);
  const left = Math.max(0, target - made);

  const header = (
    <View>
      <Text className="text-[15px] font-semibold text-muted-foreground">
        {`${WEEKDAYS[today.getDay()]} ${today.getDate()} ${MONTHS[today.getMonth()]}`}
      </Text>
      <View className="mt-stack flex-row items-baseline gap-stack">
        <Text className="text-[84px] font-black leading-[96px] tracking-tighter text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {String(made)}
        </Text>
        <Text className="flex-1 text-[22px] font-semibold text-muted-foreground">{`of ${target} calls`}</Text>
      </View>
      <View className="mt-stack">
        <TallyStrip made={made} target={target} />
      </View>
      <View className="mt-inset flex-row gap-group">
        <View>
          <Text className="text-[28px] font-extrabold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {run === 1 ? "1 day" : `${run} days`}
          </Text>
          <Text className="text-[15px] text-muted-foreground">calling streak</Text>
        </View>
        <View>
          <Text className="text-[28px] font-extrabold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {left === 0 ? "Done" : String(left)}
          </Text>
          <Text className="text-[15px] text-muted-foreground">{left === 0 ? "target reached" : "to go today"}</Text>
        </View>
      </View>

      <SectionTitle className="mt-group">Next lead</SectionTitle>
      {next ? (
        <Row onPress={() => router.push({ pathname: "/lead/[id]", params: { id: next.id } })} accessibilityLabel={`Open ${next.name}`}>
          <Text className="text-[22px] font-bold text-foreground">{next.name}</Text>
          <Text className="text-[15px] text-muted-foreground">{next.niche}</Text>
          <Text className="text-[17px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatPhone(next.phone)}
          </Text>
        </Row>
      ) : (
        <View className="gap-item">
          <Text className="text-[17px] text-muted-foreground">
            {data.leads.length === 0 ? "No leads yet. Add your first ones to start calling." : "Every lead has been called. Add more to keep going."}
          </Text>
          <BigButton label="Add leads" tone="quiet" icon="plus" onPress={() => router.push("/import")} />
        </View>
      )}

      <SectionTitle className="mt-group">{due.length === 1 ? "1 callback due" : `${due.length} callbacks due`}</SectionTitle>
      {due.length === 0 ? <Text className="text-[17px] text-muted-foreground">Nothing to call back today.</Text> : null}
    </View>
  );

  const footer = hasSamples(data) ? (
    <View className="mt-group flex-row items-center justify-between gap-item">
      <Text className="flex-1 text-[15px] text-muted-foreground">Showing example leads and calls.</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          const undo = clearSamples();
          toast.show({ message: "Examples cleared", action: { label: "Undo", onPress: undo } });
        }}
        className="min-h-[44px] justify-center rounded-control bg-secondary px-inset active:bg-border"
      >
        <Text className="text-[15px] font-semibold text-foreground">Clear examples</Text>
      </Pressable>
    </View>
  ) : undefined;

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={due}
        keyExtractor={(l: Lead) => l.id}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ItemSeparatorComponent={Divider}
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: edge.top + 16, paddingBottom: 32 }}
        renderItem={({ item }) => {
          const overdue = (item.callbackAt ?? 0) <= now;
          return (
            <Row onPress={() => router.push({ pathname: "/lead/[id]", params: { id: item.id } })} accessibilityLabel={`Open ${item.name}`}>
              <View className="flex-row items-center justify-between gap-item">
                <Text className="flex-1 text-[19px] font-semibold text-foreground">{item.name}</Text>
                <Text className={overdue ? "text-[17px] font-bold text-primary" : "text-[17px] font-semibold text-foreground"}>
                  {overdue ? `Due ${timeOf(item.callbackAt ?? 0)}` : timeOf(item.callbackAt ?? 0)}
                </Text>
              </View>
              <View className="flex-row items-center gap-stack">
                <Text className="text-[15px] text-muted-foreground">{item.niche}</Text>
                <OutcomeTag outcome={last.get(item.id)?.outcome} />
              </View>
            </Row>
          );
        }}
      />
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: edge.bottom + 16 }}>
        <BigButton
          label={queue.length ? `Start auto-dial · ${queue.length} to call` : "Start auto-dial"}
          icon="phone.fill"
          disabled={queue.length === 0}
          onPress={() => router.push("/autodial")}
          className="min-h-[68px]"
        />
      </View>
    </View>
  );
}
