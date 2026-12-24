import { Stack, useLocalSearchParams } from "expo-router";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BigButton, SectionTitle } from "@/components/calldesk/parts";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { GENERAL, type Objection, type Script } from "@/lib/calldesk/logic";
import { newId, setScript, useData } from "@/lib/calldesk/store";
import { readable } from "@/lib/layout";

const EMPTY: Script = { script: "", objections: [] };

/** Edits one niche's script and its objection replies; every change is saved as it is typed. */
export default function ScriptScreen() {
  const { niche = GENERAL } = useLocalSearchParams<{ niche: string }>();
  const { scripts } = useData();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const script = scripts[niche] ?? EMPTY;
  const save = (patch: Partial<Script>) => setScript(niche, { ...script, ...patch });
  const edit = (id: string, patch: Partial<Objection>) =>
    save({ objections: script.objections.map((o) => (o.id === id ? { ...o, ...patch } : o)) });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <Stack.Screen options={{ title: niche }} />
      <FlatList
        data={script.objections}
        keyExtractor={(o: Objection) => o.id}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 32 }}
        ListHeaderComponent={
          <View>
            <SectionTitle>Call script</SectionTitle>
            <Input
              value={script.script}
              onChangeText={(text) => save({ script: text })}
              multiline
              textAlignVertical="top"
              placeholder={niche === GENERAL ? "What you say when they pick up" : `What you say to a ${niche.toLowerCase()} owner. Left empty, the General script is used.`}
              accessibilityLabel="Call script"
              className="min-h-[200px] text-[17px] leading-[24px]"
            />
            <SectionTitle className="mt-group">Objection replies</SectionTitle>
            {script.objections.length === 0 ? <Text className="mb-item text-[17px] text-muted-foreground">Add what they say and what you answer.</Text> : null}
          </View>
        }
        renderItem={({ item }) => (
          <View className="mb-inset gap-stack">
            <Input
              value={item.objection}
              onChangeText={(objection) => edit(item.id, { objection })}
              placeholder="They say"
              accessibilityLabel="Objection"
              className="min-h-[52px] text-[17px] font-semibold"
            />
            <Input
              value={item.reply}
              onChangeText={(reply) => edit(item.id, { reply })}
              multiline
              textAlignVertical="top"
              placeholder="You answer"
              accessibilityLabel="Reply"
              className="min-h-[88px] text-[17px] leading-[24px]"
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const before = script;
                save({ objections: script.objections.filter((o) => o.id !== item.id) });
                toast.show({ message: "Reply removed", action: { label: "Undo", onPress: () => setScript(niche, before) } });
              }}
              className="min-h-[44px] justify-center self-start active:opacity-60"
            >
              <Text className="text-[15px] font-semibold text-destructive">Remove this reply</Text>
            </Pressable>
          </View>
        )}
        ListFooterComponent={
          <BigButton
            label="Add objection reply"
            tone="quiet"
            icon="plus"
            onPress={() => save({ objections: [...script.objections, { id: newId(), objection: "", reply: "" }] })}
          />
        }
      />
    </KeyboardAvoidingView>
  );
}
