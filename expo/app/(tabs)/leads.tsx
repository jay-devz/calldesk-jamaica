import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, View } from "react-native";

import { BigButton, Divider, OutcomeTag, Row, ScreenTitle, useTabInsets } from "@/components/calldesk/parts";
import { FilterButton, PickerSheet } from "@/components/calldesk/sheets";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { formatPhone, lastCalls, type Lead, normalizePhone, OUTCOME_LABEL, OUTCOMES } from "@/lib/calldesk/logic";
import { useData } from "@/lib/calldesk/store";
import { readable } from "@/lib/layout";

const ALL = "all";
const NEW = "new";

export default function LeadsScreen() {
  const { leads, calls } = useData();
  const edge = useTabInsets();
  const [query, setQuery] = useState("");
  const [niche, setNiche] = useState(ALL);
  const [outcome, setOutcome] = useState(ALL);
  const [picker, setPicker] = useState<"niche" | "outcome" | null>(null);

  const last = useMemo(() => lastCalls(calls), [calls]);
  const niches = useMemo(() => [...new Set(leads.map((l) => l.niche))].sort((a, b) => a.localeCompare(b)), [leads]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    return leads.filter((l) => {
      if (niche !== ALL && l.niche !== niche) return false;
      const lastOutcome = last.get(l.id)?.outcome ?? NEW;
      if (outcome !== ALL && lastOutcome !== outcome) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.niche.toLowerCase().includes(q) ||
        (digits.length > 0 && normalizePhone(l.phone).includes(digits))
      );
    });
  }, [leads, last, query, niche, outcome]);

  const nicheOptions = [{ label: "All niches", value: ALL }, ...niches.map((n) => ({ label: n, value: n }))];
  const outcomeOptions = [
    { label: "All outcomes", value: ALL },
    { label: "New, not called", value: NEW },
    ...OUTCOMES.map((o) => ({ label: OUTCOME_LABEL[o], value: o })),
  ];
  const filtered = query.trim() !== "" || niche !== ALL || outcome !== ALL;

  const header = (
    <View className="gap-item pb-stack">
      <ScreenTitle>Leads</ScreenTitle>
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="Search name, niche or number"
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="while-editing"
        accessibilityLabel="Search leads"
        className="min-h-[52px] text-[17px]"
      />
      <View className="flex-row gap-stack">
        <FilterButton label="Niche" value={nicheOptions.find((o) => o.value === niche)?.label ?? "All niches"} onPress={() => setPicker("niche")} />
        <FilterButton label="Outcome" value={outcomeOptions.find((o) => o.value === outcome)?.label ?? "All outcomes"} onPress={() => setPicker("outcome")} />
      </View>
      <Text className="text-[15px] text-muted-foreground">
        {filtered ? `${shown.length} of ${leads.length} leads` : leads.length === 1 ? "1 lead" : `${leads.length} leads`}
      </Text>
    </View>
  );

  const empty = (
    <View className="gap-item py-group">
      <Text className="text-[17px] text-muted-foreground">
        {leads.length === 0 ? "Your leads will be listed here. Add one, or paste a whole list." : "No lead matches. Change the search or the filters."}
      </Text>
      {filtered ? (
        <BigButton
          label="Clear search and filters"
          tone="quiet"
          onPress={() => {
            setQuery("");
            setNiche(ALL);
            setOutcome(ALL);
          }}
        />
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <FlatList
        data={shown}
        keyExtractor={(l: Lead) => l.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ItemSeparatorComponent={Divider}
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: edge.top + 16, paddingBottom: 32 }}
        renderItem={({ item }) => (
          <Row onPress={() => router.push({ pathname: "/lead/[id]", params: { id: item.id } })} accessibilityLabel={`Open ${item.name}`}>
            <Text className="text-[19px] font-semibold text-foreground">{item.name}</Text>
            <View className="flex-row items-center justify-between gap-item">
              <Text className="flex-1 text-[15px] text-muted-foreground">{item.niche}</Text>
              <OutcomeTag outcome={last.get(item.id)?.outcome} />
            </View>
            <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {formatPhone(item.phone)}
            </Text>
          </Row>
        )}
      />
      <View className="flex-row gap-stack bg-background px-margin pt-item" style={{ paddingBottom: edge.bottom + 16 }}>
        <BigButton label="Add lead" icon="plus" onPress={() => router.push("/lead-form")} className="flex-1" />
        <BigButton label="Paste list" tone="quiet" icon="doc.on.doc" onPress={() => router.push("/import")} className="flex-1" />
      </View>
      <PickerSheet visible={picker === "niche"} title="Niche" options={nicheOptions} value={niche} onPick={setNiche} onClose={() => setPicker(null)} />
      <PickerSheet visible={picker === "outcome"} title="Last outcome" options={outcomeOptions} value={outcome} onPick={setOutcome} onClose={() => setPicker(null)} />
    </KeyboardAvoidingView>
  );
}
