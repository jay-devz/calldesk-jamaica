import { router } from "expo-router";
import { useMemo } from "react";
import { FlatList, View } from "react-native";

import { Divider, Row, ScreenTitle, useTabInsets } from "@/components/calldesk/parts";
import { Text } from "@/components/ui/Text";
import { GENERAL } from "@/lib/calldesk/logic";
import { useData } from "@/lib/calldesk/store";
import { readable } from "@/lib/layout";

export default function ScriptsScreen() {
  const { leads, scripts } = useData();
  const edge = useTabInsets();
  const niches = useMemo(() => {
    const names = new Set([...leads.map((l) => l.niche), ...Object.keys(scripts)]);
    names.delete(GENERAL);
    return [GENERAL, ...[...names].filter(Boolean).sort((a, b) => a.localeCompare(b))];
  }, [leads, scripts]);

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={niches}
        keyExtractor={(n: string) => n}
        ItemSeparatorComponent={Divider}
        ListHeaderComponent={
          <View className="gap-stack pb-stack">
            <ScreenTitle>Scripts</ScreenTitle>
            <Text className="text-[15px] text-muted-foreground">One script per niche. A niche without its own uses General.</Text>
          </View>
        }
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: edge.top + 16, paddingBottom: edge.bottom + 32 }}
        renderItem={({ item }) => {
          const s = scripts[item];
          const written = !!s && (s.script.trim() !== "" || s.objections.length > 0);
          const replies = s?.objections.length ?? 0;
          return (
            <Row onPress={() => router.push({ pathname: "/script/[niche]", params: { niche: item } })} accessibilityLabel={`Edit the ${item} script`}>
              <Text className="text-[19px] font-semibold text-foreground">{item}</Text>
              <Text className="text-[15px] text-muted-foreground">
                {written ? (replies === 1 ? "Script, 1 objection reply" : `Script, ${replies} objection replies`) : "Uses General"}
              </Text>
            </Row>
          );
        }}
      />
    </View>
  );
}
