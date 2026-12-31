import { useEffect, useState } from "react";
import { AppState, Platform, ScrollView, View } from "react-native";

import { BigButton, ScreenTitle, SectionTitle, useTabInsets } from "@/components/calldesk/parts";
import { Stepper } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { directCallAllowed, directCallSupported, inCallSupported, isDefaultDialer, requestDefaultDialer } from "@/lib/calldesk/dialer";
import { exportCsv } from "@/lib/calldesk/export";
import { callsCsv, dayKey, leadsCsv } from "@/lib/calldesk/logic";
import { clearSamples, hasSamples, setSettings, useData } from "@/lib/calldesk/store";
import { readable } from "@/lib/layout";

export default function SettingsScreen() {
  const data = useData();
  const edge = useTabInsets();
  const toast = useToast();
  const [allowed, setAllowed] = useState(false);

  const [isPhoneApp, setIsPhoneApp] = useState(false);

  useEffect(() => {
    const check = () => {
      directCallAllowed().then(setAllowed);
      isDefaultDialer().then(setIsPhoneApp);
    };
    check();
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => sub.remove();
  }, []);

  const share = async (name: string, csv: string) => {
    const ok = await exportCsv(`calldesk-${name}-${dayKey(Date.now())}.csv`, csv);
    if (!ok) toast.show({ message: "The file could not be exported. Try again." });
  };

  const makePhoneApp = async () => {
    const granted = await requestDefaultDialer();
    setIsPhoneApp(granted);
    if (!granted) toast.show({ message: "CallDesk was not made the phone app. Calling works as before." });
  };

  const calling = isPhoneApp
    ? "Calls happen inside CallDesk, on its own call screen."
    : directCallSupported
    ? allowed
      ? "CallDesk places each call itself."
      : "CallDesk will ask to place calls the first time you call. Until you allow it, it opens the dialer with the number filled in."
    : Platform.OS === "android"
      ? "This version of the app cannot place calls itself, so it opens the dialer with the number filled in."
      : "This device does not let apps place calls themselves, so CallDesk opens the dialer with the number filled in.";

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: edge.top + 16, paddingBottom: edge.bottom + 32 }}
    >
      <ScreenTitle>Settings</ScreenTitle>

      <SectionTitle className="mt-inset">Calling</SectionTitle>
      <View className="gap-inset">
        <Stepper
          label="Daily target"
          detail="Calls to make each day"
          value={data.settings.dailyTarget}
          min={5}
          max={300}
          step={5}
          onChange={(dailyTarget) => setSettings({ dailyTarget })}
          format={(v) => `${v} calls`}
        />
        <Stepper
          label="Countdown"
          detail="Wait before auto-dial calls the next lead"
          value={data.settings.countdown}
          min={1}
          max={30}
          onChange={(countdown) => setSettings({ countdown })}
          format={(v) => `${v} sec`}
        />
        <Text className="text-[15px] text-muted-foreground">{calling}</Text>
        {inCallSupported && !isPhoneApp ? <BigButton label="Make CallDesk the phone app" icon="phone.fill" onPress={makePhoneApp} /> : null}
      </View>

      <SectionTitle className="mt-group">Export</SectionTitle>
      <View className="gap-stack">
        <BigButton label="Export leads as CSV" tone="quiet" icon="square.and.arrow.up" onPress={() => share("leads", leadsCsv(data.leads, data.calls))} />
        <BigButton label="Export call log as CSV" tone="quiet" icon="square.and.arrow.up" onPress={() => share("calls", callsCsv(data.calls))} />
        <Text className="text-[15px] text-muted-foreground">
          {`${data.leads.length} leads and ${data.calls.length} calls are stored on this phone only. Export now and then to keep a copy.`}
        </Text>
      </View>

      {hasSamples(data) ? (
        <View>
          <SectionTitle className="mt-group">Examples</SectionTitle>
          <BigButton
            label="Clear example leads and calls"
            tone="danger"
            onPress={() => {
              const undo = clearSamples();
              toast.show({ message: "Examples cleared", action: { label: "Undo", onPress: undo } });
            }}
          />
        </View>
      ) : null}

      <Text className="mt-pause text-center text-[22px] font-black tracking-tight text-muted-foreground">CallDesk</Text>
    </ScrollView>
  );
}
