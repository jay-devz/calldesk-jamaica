import { useEffect, useState, type ReactNode } from "react";
import { Linking, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { addDays, startOfDay } from "@/lib/calldesk/logic";
import { tick } from "@/lib/haptics";
import { useNotificationPermission } from "@/lib/os/notifications";

import { BigButton } from "./parts";

/** A sheet that rises from the bottom edge, where the thumb is. Tapping above it closes it. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable className="flex-1 bg-background/70" onPress={onClose} accessibilityLabel="Close" />
      <View className="rounded-t-hero bg-card px-margin pt-margin" style={{ paddingBottom: insets.bottom + 20, maxHeight: "80%" }}>
        <Text accessibilityRole="header" className="mb-inset text-[22px] font-bold text-foreground">
          {title}
        </Text>
        {children}
      </View>
    </Modal>
  );
}

interface PickerSheetProps {
  visible: boolean;
  title: string;
  options: { label: string; value: string }[];
  value: string;
  onPick: (value: string) => void;
  onClose: () => void;
}

/** One choice from a short list, in large rows. */
export function PickerSheet({ visible, title, options, value, onPick, onClose }: PickerSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <ScrollView className="-mx-margin">
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                tick();
                onPick(o.value);
                onClose();
              }}
              className="min-h-[56px] flex-row items-center justify-between px-margin active:bg-secondary"
            >
              <Text className={selected ? "text-[18px] font-bold text-primary" : "text-[18px] text-foreground"}>{o.label}</Text>
              {selected ? <Text className="text-[15px] font-semibold text-primary">Selected</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

/** The button that shows a filter's current value and opens its picker. */
export function FilterButton({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      className="min-h-[48px] flex-1 justify-center rounded-control bg-secondary px-inset py-stack active:bg-border"
    >
      <Text className="text-[13px] text-muted-foreground">{label}</Text>
      <Text className="text-[16px] font-semibold text-foreground">{value}</Text>
    </Pressable>
  );
}

function atHour(day: Date, hour: number): Date {
  const d = new Date(day);
  d.setHours(hour, 0, 0, 0);
  return d;
}

/** Asks when to call back: three quick answers, or a date and a time. Saving logs the callback and sets its reminder. */
export function CallbackSheet({ visible, leadName, onSave, onClose }: { visible: boolean; leadName: string; onSave: (when: Date) => void; onClose: () => void }) {
  const [when, setWhen] = useState(() => atHour(addDays(startOfDay(Date.now()), 1), 9));
  const permission = useNotificationPermission();
  useEffect(() => {
    if (visible) setWhen(atHour(addDays(startOfDay(Date.now()), 1), 9));
  }, [visible]);
  const quick: { label: string; date: () => Date }[] = [
    { label: "In 1 hour", date: () => new Date(Date.now() + 3_600_000) },
    { label: "Tomorrow", date: () => atHour(addDays(startOfDay(Date.now()), 1), 9) },
    { label: "In 3 days", date: () => atHour(addDays(startOfDay(Date.now()), 3), 9) },
  ];
  const past = when.getTime() <= Date.now();
  return (
    <Sheet visible={visible} onClose={onClose} title={`Call back ${leadName}`}>
      <View className="mb-inset flex-row gap-stack">
        {quick.map((q) => (
          <Pressable
            key={q.label}
            accessibilityRole="button"
            onPress={() => {
              tick();
              setWhen(q.date());
            }}
            className="min-h-[48px] flex-1 items-center justify-center rounded-control bg-secondary px-stack active:bg-border"
          >
            <Text className="text-center text-[15px] font-semibold text-foreground">{q.label}</Text>
          </Pressable>
        ))}
      </View>
      <DateField label="Date" value={when} onChange={setWhen} mode="date" />
      <DateField label="Time" value={when} onChange={setWhen} mode="time" />
      {past ? <Text className="mt-stack text-[15px] text-destructive">That time has passed. Pick a later one.</Text> : null}
      {Platform.OS !== "web" && permission.state === "denied" ? (
        <Pressable accessibilityRole="button" onPress={() => Linking.openSettings()} className="mt-stack min-h-[44px] justify-center active:opacity-70">
          <Text className="text-[15px] text-muted-foreground">
            Notifications are off for CallDesk, so there will be no reminder. The callback still shows on Today. Tap to open settings.
          </Text>
        </Pressable>
      ) : null}
      <BigButton label="Save callback" onPress={() => onSave(when)} disabled={past} className="mt-inset" />
    </Sheet>
  );
}
