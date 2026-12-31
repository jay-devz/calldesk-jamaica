import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BigButton } from "@/components/calldesk/parts";
import { useNow } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { callControls, type CurrentCall, useCurrentCall } from "@/lib/calldesk/dialer";
import { formatPhone, normalizePhone } from "@/lib/calldesk/logic";
import { useData } from "@/lib/calldesk/store";

const KEYS = ["123", "456", "789", "*0#"];

function Timer({ since }: { since: number }) {
  const now = useNow("second").getTime();
  const total = Math.max(0, Math.floor((now - since) / 1000));
  const text = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  return (
    <Text className="text-[34px] font-bold leading-[41px] text-primary" style={{ fontVariant: ["tabular-nums"] }}>
      {text}
    </Text>
  );
}

function status(call: CurrentCall): string {
  if (call.state === "dialing") return "Calling";
  if (call.state === "ringing") return "Incoming call";
  if (call.state === "holding") return "On hold";
  return "On call";
}

export default function CallScreen() {
  const call = useCurrentCall();
  const { leads } = useData();
  const insets = useSafeAreaInsets();
  const [keypad, setKeypad] = useState(false);
  const [typed, setTyped] = useState("");
  // A new outgoing call can take a moment to reach the app, so "no call" is not believed at once.
  const [waited, setWaited] = useState(false);
  const [sawLive, setSawLive] = useState(false);

  const live = call && call.state !== "disconnected" ? call : null;

  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 4000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (live) setSawLive(true);
  }, [live]);

  const over = !live && (sawLive || waited);
  useEffect(() => {
    if (!over) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [over]);

  const number = live?.number ?? "";
  const lead = number ? leads.find((l) => normalizePhone(l.phone) === normalizePhone(number)) : undefined;

  const press = (key: string) => {
    setTyped((t) => t + key);
    callControls.sendDtmf(key);
  };

  return (
    <View className="flex-1 justify-between bg-background px-margin" style={{ paddingTop: insets.top + 32, paddingBottom: insets.bottom + 16 }}>
      <View className="items-center gap-stack">
        <Text className="text-[17px] text-muted-foreground">{live ? status(live) : "Connecting"}</Text>
        {lead ? (
          <>
            <Text className="text-center text-[28px] font-extrabold leading-[34px] text-foreground">{lead.name}</Text>
            <Text className="text-[17px] text-muted-foreground">{lead.niche}</Text>
          </>
        ) : null}
        <Text className="text-[28px] font-bold leading-[34px] text-foreground">{number ? formatPhone(number) : ""}</Text>
        {live?.connectedAt ? <Timer since={live.connectedAt} /> : null}
      </View>

      {live?.state === "ringing" ? (
        <View className="gap-stack">
          <BigButton label="Answer" icon="phone.fill" onPress={callControls.answer} className="min-h-[68px]" />
          <BigButton label="Decline" tone="danger" onPress={callControls.reject} className="min-h-[68px]" />
        </View>
      ) : (
        <View className="gap-stack">
          {keypad ? (
            <View className="gap-stack">
              <Text className="min-h-[34px] text-center text-[28px] leading-[34px] text-foreground">{typed}</Text>
              {KEYS.map((row) => (
                <View key={row} className="flex-row gap-stack">
                  {row.split("").map((key) => (
                    <BigButton key={key} label={key} tone="quiet" onPress={() => press(key)} className="flex-1" />
                  ))}
                </View>
              ))}
            </View>
          ) : null}
          <View className="flex-row gap-stack">
            <BigButton label={live?.muted ? "Unmute" : "Mute"} tone={live?.muted ? "primary" : "quiet"} disabled={!live} onPress={() => callControls.setMuted(!live?.muted)} className="flex-1" />
            <BigButton label="Speaker" tone={live?.speaker ? "primary" : "quiet"} disabled={!live} onPress={() => callControls.setSpeaker(!live?.speaker)} className="flex-1" />
          </View>
          <View className="flex-row gap-stack">
            <BigButton label={keypad ? "Hide keypad" : "Keypad"} tone="quiet" onPress={() => setKeypad((k) => !k)} className="flex-1" />
            <BigButton label={live?.state === "holding" ? "Resume" : "Hold"} tone={live?.state === "holding" ? "primary" : "quiet"} disabled={!live} onPress={() => callControls.setHold(live?.state !== "holding")} className="flex-1" />
          </View>
          <BigButton label="End" tone="danger" disabled={!live} onPress={callControls.hangUp} className="min-h-[68px]" />
        </View>
      )}
    </View>
  );
}
