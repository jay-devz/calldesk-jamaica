import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { GENERAL } from "@/lib/calldesk/logic";
import { useData } from "@/lib/calldesk/store";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** The call script and objection replies for a niche, opened in place during a call. Falls back to the General script. */
export function ScriptPanel({ niche, startOpen = false }: { niche: string; startOpen?: boolean }) {
  const c = useThemeColors();
  const { scripts } = useData();
  const [open, setOpen] = useState(startOpen);
  const own = scripts[niche];
  const hasOwn = !!own && (own.script.trim() !== "" || own.objections.length > 0);
  const shown = hasOwn ? own : scripts[GENERAL];
  const source = hasOwn ? niche : GENERAL;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          tick();
          setOpen(!open);
        }}
        className="-mx-margin min-h-[56px] flex-row items-center justify-between px-margin active:bg-secondary"
      >
        <Text className="text-[17px] font-semibold text-foreground">{`Script: ${source}`}</Text>
        <SymbolView {...symbolProps(open ? "chevron.up" : "chevron.down")} size={22} tintColor={c.mutedForeground} />
      </Pressable>
      {open ? (
        <View className="gap-inset pb-inset">
          <Text selectable className="text-[18px] leading-[26px] text-foreground">
            {shown?.script.trim() || "No script written yet. Add one on the Scripts tab."}
          </Text>
          {shown?.objections.map((o) => (
            <View key={o.id} className="gap-inline">
              <Text className="text-[15px] font-semibold text-muted-foreground">{`"${o.objection}"`}</Text>
              <Text selectable className="text-[17px] leading-[24px] text-foreground">
                {o.reply}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
