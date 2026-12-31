import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BigButton, Divider, OutcomeGrid, OutcomeTag, SectionTitle } from "@/components/calldesk/parts";
import { ScriptPanel } from "@/components/calldesk/ScriptPanel";
import { CallbackSheet } from "@/components/calldesk/sheets";
import { HeaderActions } from "@/components/native";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { placeCall } from "@/lib/calldesk/dialer";
import { type Call, formatPhone, OUTCOME_LABEL, type Outcome, when } from "@/lib/calldesk/logic";
import { deleteLead, logCall, updateLead, useData } from "@/lib/calldesk/store";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";

export default function LeadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { leads, calls, loaded } = useData();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [askCallback, setAskCallback] = useState(false);
  const [notice, setNotice] = useState("");
  const [barHeight, setBarHeight] = useState(0);
  useToastClearance(Math.max(0, barHeight - insets.bottom));

  const lead = leads.find((l) => l.id === id);
  const history = useMemo(() => calls.filter((c) => c.leadId === id).sort((a, b) => b.at - a.at), [calls, id]);

  if (!lead) {
    return (
      <View className="flex-1 justify-center gap-item bg-background px-margin">
        <Text className="text-center text-[17px] text-muted-foreground">{loaded ? "This lead is no longer in your list." : ""}</Text>
        {loaded ? <BigButton label="Back to leads" tone="quiet" onPress={() => router.back()} /> : null}
      </View>
    );
  }

  const log = (outcome: Outcome, callbackAt?: number) => {
    const undo = logCall(lead.id, outcome, callbackAt);
    if (outcome === "booked") success();
    toast.show({
      message: outcome === "callback" && callbackAt ? `Callback set for ${when(callbackAt)}` : `Logged: ${OUTCOME_LABEL[outcome]}`,
      action: { label: "Undo", onPress: undo },
    });
  };

  const call = async () => {
    const result = await placeCall(lead.phone);
    if (result === "incall") router.push("/call");
    setNotice(
      result === "none"
        ? "This device cannot place calls. On your phone, this button calls the lead."
        : result === "dialer"
          ? "Opened the dialer with the number filled in. Press its call button."
          : "",
    );
  };

  const header = (
    <View>
      <Text className="text-[28px] font-extrabold leading-[34px] text-foreground">{lead.name}</Text>
      <Text className="mt-inline text-[17px] text-muted-foreground">{lead.niche}</Text>
      <Text selectable className="mt-stack text-[28px] font-bold leading-[34px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {formatPhone(lead.phone)}
      </Text>
      {lead.callbackAt ? <Text className="mt-stack text-[17px] font-semibold text-primary">{`Call back ${when(lead.callbackAt)}`}</Text> : null}

      <SectionTitle className="mt-group">Notes</SectionTitle>
      <Input
        value={lead.notes}
        onChangeText={(notes) => updateLead(lead.id, { notes })}
        placeholder="Who you spoke to, what they said"
        multiline
        textAlignVertical="top"
        accessibilityLabel="Notes"
        className="min-h-[72px] text-[17px]"
      />

      <View className="mt-inset">
        <ScriptPanel niche={lead.niche} />
      </View>

      <SectionTitle className="mt-inset">{history.length === 1 ? "1 call" : `${history.length} calls`}</SectionTitle>
      {history.length === 0 ? <Text className="text-[17px] text-muted-foreground">Not called yet.</Text> : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ title: "" }} />
      <HeaderActions
        actions={[
          { icon: "pencil", label: "Edit", onPress: () => router.push({ pathname: "/lead-form", params: { id: lead.id } }) },
          {
            icon: "trash",
            label: "Delete",
            onPress: () => {
              const undo = deleteLead(lead.id);
              router.back();
              toast.show({ message: `${lead.name} deleted`, action: { label: "Undo", onPress: undo } });
            },
          },
        ]}
      />
      <FlatList
        data={history}
        keyExtractor={(c: Call) => c.id}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        ListHeaderComponent={header}
        ItemSeparatorComponent={Divider}
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 }}
        renderItem={({ item }) => (
          <View className="min-h-[48px] flex-row items-center justify-between gap-item">
            <Text className="flex-1 text-[17px] text-foreground">{when(item.at)}</Text>
            <OutcomeTag outcome={item.outcome} />
          </View>
        )}
      />
      <View
        onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
        className="gap-stack bg-background px-margin pt-item"
        style={{ paddingBottom: insets.bottom + 16 }}
      >
        {notice ? <Text className="text-[15px] text-muted-foreground">{notice}</Text> : null}
        <BigButton label={`Call ${formatPhone(lead.phone)}`} icon="phone.fill" onPress={call} className="min-h-[68px]" accessibilityLabel={`Call ${lead.name}`} />
        <OutcomeGrid onPick={(o) => (o === "callback" ? setAskCallback(true) : log(o))} />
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
    </KeyboardAvoidingView>
  );
}
