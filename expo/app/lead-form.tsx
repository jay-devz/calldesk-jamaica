import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BigButton } from "@/components/calldesk/parts";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { formatPhone, normalizePhone } from "@/lib/calldesk/logic";
import { addLead, updateLead, useData } from "@/lib/calldesk/store";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <View className="gap-inline">
      <Text className="text-[15px] font-semibold text-muted-foreground">{label}</Text>
      {children}
      {error ? <Text className="text-[15px] text-destructive">{error}</Text> : null}
    </View>
  );
}

export default function LeadFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { leads } = useData();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const editing = leads.find((l) => l.id === id);
  const [name, setName] = useState(editing?.name ?? "");
  const [niche, setNiche] = useState(editing?.niche ?? "");
  const [phone, setPhone] = useState(editing?.phone ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [tried, setTried] = useState(false);

  const niches = useMemo(() => [...new Set(leads.map((l) => l.niche))].sort((a, b) => a.localeCompare(b)).slice(0, 7), [leads]);
  const digits = normalizePhone(phone);
  const twin = leads.find((l) => l.id !== editing?.id && normalizePhone(l.phone) === digits);
  const errors = {
    name: name.trim() ? undefined : "Enter the business name.",
    niche: niche.trim() ? undefined : "Enter a niche, such as Bakery.",
    phone: digits.length < 7 ? "Enter a phone number with at least 7 digits." : twin ? `${twin.name} already has this number.` : undefined,
  };
  const valid = !errors.name && !errors.niche && !errors.phone;

  const save = () => {
    setTried(true);
    if (!valid) return;
    if (editing) {
      updateLead(editing.id, { name: name.trim(), niche: niche.trim(), phone: formatPhone(phone), notes: notes.trim() });
      toast.show({ message: "Lead saved" });
    } else {
      addLead({ name, niche, phone, notes });
      toast.show({ message: `${name.trim()} added` });
    }
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ title: editing ? "Edit lead" : "New lead" }} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 16 }}
      >
        <Field label="Business name" error={tried ? errors.name : undefined}>
          <Input value={name} onChangeText={setName} autoFocus={!editing} autoCapitalize="words" returnKeyType="next" className="min-h-[52px] text-[17px]" accessibilityLabel="Business name" />
        </Field>
        <Field label="Niche" error={tried ? errors.niche : undefined}>
          <Input value={niche} onChangeText={setNiche} autoCapitalize="sentences" placeholder="Bakery, Salon, Auto repair" className="min-h-[52px] text-[17px]" accessibilityLabel="Niche" />
          {niches.length ? (
            <View className="mt-inline flex-row flex-wrap gap-stack">
              {niches.map((n) => (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  accessibilityState={{ selected: n === niche }}
                  onPress={() => {
                    tick();
                    setNiche(n);
                  }}
                  className={n === niche ? "min-h-[44px] justify-center rounded-control bg-primary px-4" : "min-h-[44px] justify-center rounded-control bg-secondary px-4 active:bg-border"}
                >
                  <Text className={n === niche ? "text-[15px] font-semibold text-primary-foreground" : "text-[15px] font-semibold text-foreground"}>{n}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </Field>
        <Field label="Phone" error={tried || twin ? errors.phone : undefined}>
          <Input
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            placeholder="876 555 0100"
            className="min-h-[52px] text-[17px]"
            accessibilityLabel="Phone"
          />
        </Field>
        <Field label="Notes">
          <Input value={notes} onChangeText={setNotes} multiline textAlignVertical="top" className="min-h-[96px] text-[17px]" accessibilityLabel="Notes" />
        </Field>
      </ScrollView>
      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 16 }}>
        <BigButton label={editing ? "Save lead" : "Add lead"} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}
