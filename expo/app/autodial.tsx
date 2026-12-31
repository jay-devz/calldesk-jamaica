import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BigButton, OutcomeGrid, SectionTitle } from "@/components/calldesk/parts";
import { ScriptPanel } from "@/components/calldesk/ScriptPanel";
import { CallbackSheet } from "@/components/calldesk/sheets";
import { useAtTime, useNow } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { callControls, type DialResult, directCallSupported, placeCall, useCurrentCall } from "@/lib/calldesk/dialer";
import { buildQueue, formatPhone, OUTCOME_LABEL, type Outcome } from "@/lib/calldesk/logic";
import { getState, logCall, useData } from "@/lib/calldesk/store";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";

/**
 * ready: nothing called yet. outcome: a call was placed and waits for its outcome. countdown: the outcome is logged
 * and the next lead is called when the countdown ends. done: the list is finished.
 */
type Phase = "ready" | "outcome" | "countdown" | "done";

function Seconds({ to, frozenAt }: { to: number; frozenAt: number | null }) {
  const now = useNow("second").getTime();
  const left = Math.max(0, Math.ceil((to - (frozenAt ?? now)) / 1000));
  return (
    <Text
      accessibilityLabel={`${left} seconds`}
      className="text-[84px] font-black leading-[96px] tracking-tighter text-primary"
      style={{ fontVariant: ["tabular-nums"] }}
    >
      {String(left)}
    </Text>
  );
}

export default function AutoDialScreen() {
  const data = useData();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  // The list is fixed when the session opens, so logging a call never reshuffles what comes next.
  const [queue] = useState(() => {
    const s = getState();
    return buildQueue(s.leads, s.calls, Date.now()).map((l) => l.id);
  });
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [endsAt, setEndsAt] = useState(0);
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const [askCallback, setAskCallback] = useState(false);
  const [dial, setDial] = useState<DialResult | null>(null);
  const [tallyOf, setTallyOf] = useState<Record<Outcome, number>>({ no_answer: 0, not_interested: 0, callback: 0, booked: 0 });
  const [skipped, setSkipped] = useState(0);
  const calling = useRef(false);
  const call = useCurrentCall();
  const live = !!call && call.state !== "disconnected";
  // Set while an in-app call runs: the outcome buttons wait for it to end. Holds the id of the call before it.
  const [waiting, setWaiting] = useState<{ before?: string } | null>(null);
  // The outcome and pause buttons stay clear: the Undo toast rises above the bar that holds them.
  const [barHeight, setBarHeight] = useState(0);
  useToastClearance(Math.max(0, barHeight - insets.bottom));

  // A lead deleted since the session opened is passed over.
  const lead = data.leads.find((l) => l.id === queue[index]);
  const total = queue.length;
  const seconds = data.settings.countdown;
  const logged = Object.values(tallyOf).reduce((a, b) => a + b, 0);

  const callLead = async (at: number) => {
    const target = data.leads.find((l) => l.id === queue[at]);
    if (!target || calling.current) return;
    calling.current = true;
    setPausedAt(null);
    setPhase("outcome");
    const before = call?.id;
    const result = await placeCall(target.phone);
    setDial(result);
    if (result === "incall") {
      setWaiting({ before });
      router.push("/call");
    } else {
      setWaiting(null);
    }
    calling.current = false;
  };

  const startCountdown = (next: number) => {
    setIndex(next);
    setDial(null);
    setWaiting(null);
    if (next >= total) {
      setPhase("done");
      return;
    }
    setPhase("countdown");
    setEndsAt(Date.now() + seconds * 1000);
    setPausedAt(null);
  };

  useEffect(() => {
    if (data.loaded && phase !== "done" && index < total && !lead) startCountdown(index + 1);
  });

  useEffect(() => {
    if (waiting && call?.state === "disconnected" && call.id !== waiting.before) setWaiting(null);
  }, [waiting, call]);

  // Never count down into another call, for instance one that rang in during the countdown.
  useEffect(() => {
    if (live && phase === "countdown" && pausedAt === null) setPausedAt(Date.now());
  }, [live, phase, pausedAt]);

  useAtTime(phase === "countdown" && pausedAt === null ? new Date(endsAt) : undefined, () => callLead(index));

  const log = (outcome: Outcome, callbackAt?: number) => {
    if (!lead) return;
    const undo = logCall(lead.id, outcome, callbackAt);
    if (outcome === "booked") success();
    setTallyOf((t) => ({ ...t, [outcome]: t[outcome] + 1 }));
    toast.show({
      message: `${lead.name}: ${OUTCOME_LABEL[outcome]}`,
      action: {
        label: "Undo",
        onPress: () => {
          undo();
          setTallyOf((t) => ({ ...t, [outcome]: Math.max(0, t[outcome] - 1) }));
        },
      },
    });
    startCountdown(index + 1);
  };

  const skip = () => {
    if (waiting && live) callControls.hangUp();
    setSkipped((n) => n + 1);
    startCountdown(index + 1);
  };

  const pause = () => setPausedAt(Date.now());
  const resume = () => {
    setEndsAt((t) => t + (Date.now() - (pausedAt ?? Date.now())));
    setPausedAt(null);
  };

  const dialNotice =
    dial === "incall"
      ? waiting
        ? "On a call in CallDesk. The outcome buttons appear when it ends."
        : "Call ended. Tap what happened."
      : dial === "dialer"
      ? "CallDesk could not place this call itself, so it opened the dialer with the number filled in. Press its call button, then come back here."
      : dial === "none"
        ? "This device cannot place calls. On your phone, the lead is called at this point."
        : dial === "direct"
          ? "Calling. Come back here when the call ends."
          : "";

  if (phase === "done" || total === 0) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 32, paddingBottom: insets.bottom + 32 }}>
        <Text className="text-[34px] font-extrabold leading-[41px] text-foreground">{total === 0 ? "Nobody to call" : "List finished"}</Text>
        {total === 0 ? (
          <Text className="mt-stack text-[17px] text-muted-foreground">Every lead is booked, not interested or waiting on a later callback. Add leads to keep calling.</Text>
        ) : (
          <View className="mt-inset gap-stack">
            <Text className="text-[22px] font-semibold text-foreground">{logged === 1 ? "1 call logged" : `${logged} calls logged`}</Text>
            <Text className="text-[17px] text-muted-foreground">
              {`${tallyOf.booked} booked, ${tallyOf.callback} to call back, ${tallyOf.not_interested} not interested, ${tallyOf.no_answer} no answer${skipped ? `, ${skipped} skipped` : ""}.`}
            </Text>
          </View>
        )}
        <View className="mt-group gap-stack">
          <BigButton label="Back to Today" onPress={() => router.back()} />
          <BigButton label="Paste more leads" tone="quiet" icon="plus" onPress={() => router.replace("/import")} />
        </View>
        <Text className="mt-pause text-center text-[22px] font-black tracking-tight text-muted-foreground">CallDesk</Text>
      </ScrollView>
    );
  }

  if (!lead) return <View className="flex-1 bg-background" />;

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}>
        <SectionTitle>{`${phase === "countdown" ? "Up next" : phase === "outcome" ? "On call" : "First"} · ${index + 1} of ${total}`}</SectionTitle>
        <Text className="text-[28px] font-extrabold leading-[34px] text-foreground">{lead.name}</Text>
        <Text className="mt-inline text-[17px] text-muted-foreground">{lead.niche}</Text>
        <Text className="mt-stack text-[28px] font-bold leading-[34px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {formatPhone(lead.phone)}
        </Text>
        {lead.notes ? <Text className="mt-stack text-[17px] text-muted-foreground">{lead.notes}</Text> : null}

        {phase === "countdown" ? (
          <View className="mt-inset flex-row items-baseline gap-stack">
            <Seconds to={endsAt} frozenAt={pausedAt} />
            <Text className="flex-1 text-[22px] font-semibold text-muted-foreground">{pausedAt === null ? "seconds to the call" : "paused"}</Text>
          </View>
        ) : null}
        {phase === "ready" ? (
          <Text className="mt-inset text-[17px] text-muted-foreground">
            {directCallSupported
              ? `CallDesk calls each lead in turn. After a call, tap what happened; ${seconds} seconds later it calls the next one.`
              : `This device does not let CallDesk place calls itself, so it opens the dialer with each number filled in. After a call, tap what happened; ${seconds} seconds later the next number opens.`}
          </Text>
        ) : null}
        {dialNotice && phase === "outcome" ? <Text className="mt-inset text-[17px] text-muted-foreground">{dialNotice}</Text> : null}

        <View className="mt-inset">
          <ScriptPanel key={lead.id} niche={lead.niche} />
        </View>
      </ScrollView>

      <View
        onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
        className="gap-stack bg-background px-margin pt-item"
        style={{ paddingBottom: insets.bottom + 16 }}
      >
        {phase === "ready" ? <BigButton label="Start calling" icon="phone.fill" onPress={() => callLead(index)} className="min-h-[68px]" /> : null}
        {phase === "outcome" && waiting ? (
          <>
            <BigButton label="Return to call" icon="phone.fill" onPress={() => router.push("/call")} className="min-h-[68px]" />
            <View className="flex-row gap-stack">
              {/* A way out if Android never started the call. */}
              {!live ? <BigButton label="Log outcome" tone="quiet" onPress={() => setWaiting(null)} className="flex-1" /> : null}
              <BigButton label="Skip" tone="quiet" icon="forward" onPress={skip} className="flex-1" accessibilityLabel="Skip this lead without logging a call" />
            </View>
          </>
        ) : null}
        {phase === "outcome" && !waiting ? (
          <>
            <OutcomeGrid onPick={(o) => (o === "callback" ? setAskCallback(true) : log(o))} />
            <View className="flex-row gap-stack">
              <BigButton label="Call again" tone="quiet" icon="phone" onPress={() => callLead(index)} className="flex-1" />
              <BigButton label="Skip" tone="quiet" icon="forward" onPress={skip} className="flex-1" accessibilityLabel="Skip this lead without logging a call" />
            </View>
          </>
        ) : null}
        {phase === "countdown" ? (
          <>
            <BigButton label="Call now" icon="phone.fill" onPress={() => callLead(index)} className="min-h-[68px]" />
            <View className="flex-row gap-stack">
              <BigButton label={pausedAt === null ? "Pause" : "Resume"} tone="quiet" icon={pausedAt === null ? "pause" : "play"} onPress={pausedAt === null ? pause : resume} className="flex-1" />
              <BigButton label="Skip" tone="quiet" icon="forward" onPress={skip} className="flex-1" accessibilityLabel="Skip this lead" />
            </View>
          </>
        ) : null}
      </View>

      <CallbackSheet
        visible={askCallback}
        leadName={lead.name}
        onClose={() => setAskCallback(false)}
        onSave={(date) => {
          setAskCallback(false);
          log("callback", date.getTime());
        }}
      />
    </View>
  );
}
