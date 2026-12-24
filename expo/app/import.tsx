import { router } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BigButton } from "@/components/calldesk/parts";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { parseImport } from "@/lib/calldesk/logic";
import { addLeads, useData } from "@/lib/calldesk/store";
import { readable } from "@/lib/layout";

export default function ImportScreen() {
  const { leads } = useData();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [text, setText] = useState("");
  const result = useMemo(() => parseImport(text, leads.map((l) => l.phone)), [text, leads]);
  const found = result.leads.length;

  const add = () => {
    addLeads(result.leads);
    const skipped = result.duplicates ? `, ${result.duplicates} already in your list skipped` : "";
    toast.show({ message: `${found === 1 ? "1 lead" : `${found} leads`} added${skipped}` });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 12 }}
      >
        <Text className="text-[17px] text-foreground">One lead per line: name, niche, phone.</Text>
        <Input
          value={text}
          onChangeText={setText}
          multiline
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          textAlignVertical="top"
          placeholder={"Sunrise Bakery, Bakery, 876 555 0110\nPort Royal Tyres, Auto repair, 876 555 0111"}
          accessibilityLabel="Leads to add"
          className="min-h-[220px] text-[17px] leading-[24px]"
        />
        {text.trim() ? (
          <View className="gap-inline">
            <Text className="text-[17px] font-semibold text-foreground">{found === 1 ? "1 new lead" : `${found} new leads`}</Text>
            {result.duplicates ? (
              <Text className="text-[15px] text-muted-foreground">
                {result.duplicates === 1 ? "1 skipped: that number is already in your list." : `${result.duplicates} skipped: those numbers are already in your list.`}
              </Text>
            ) : null}
            {result.invalid ? (
              <Text className="text-[15px] text-destructive">
                {result.invalid === 1 ? "1 line could not be read. It needs a name, a niche and a phone number." : `${result.invalid} lines could not be read. Each needs a name, a niche and a phone number.`}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 16 }}>
        <BigButton label={found ? (found === 1 ? "Add 1 lead" : `Add ${found} leads`) : "Add leads"} disabled={found === 0} onPress={add} />
      </View>
    </KeyboardAvoidingView>
  );
}
