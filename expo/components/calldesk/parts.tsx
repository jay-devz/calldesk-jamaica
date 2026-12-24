import { SymbolView, type SFSymbol } from "expo-symbols";
import type { ReactNode } from "react";
import { Platform, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { OUTCOME_LABEL, OUTCOMES, type Outcome } from "@/lib/calldesk/logic";
import { impact } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { type ThemeColors, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** `#rrggbb` at an opacity, for tints of a theme color. */
export function alpha(hex: string, opacity: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${opacity})`;
}

export function outcomeColor(c: ThemeColors, outcome: Outcome): string {
  return outcome === "no_answer" ? c.noAnswer : outcome === "not_interested" ? c.notInterested : outcome === "callback" ? c.callback : c.booked;
}

/** Top and bottom room a tab screen needs: the status bar above, the tab bar below. */
export function useTabInsets() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  // The iPhone's tab bar insets the screen itself.
  return { top: Platform.OS === "ios" ? 0 : insets.top, bottom: clearance };
}

export function ScreenTitle({ children, className }: { children: string; className?: string }) {
  return (
    <Text accessibilityRole="header" className={cn("text-[34px] font-extrabold leading-[41px] tracking-tight text-foreground", className)}>
      {children}
    </Text>
  );
}

export function SectionTitle({ children, className }: { children: string; className?: string }) {
  return (
    <Text accessibilityRole="header" className={cn("mb-item text-[13px] font-semibold uppercase tracking-widest text-muted-foreground", className)}>
      {children}
    </Text>
  );
}

interface BigButtonProps {
  label: string;
  onPress: () => void;
  tone?: "primary" | "quiet" | "danger";
  icon?: SFSymbol;
  disabled?: boolean;
  className?: string;
  accessibilityLabel?: string;
}

/** The large, thumb-sized button every main action uses. */
export function BigButton({ label, onPress, tone = "primary", icon, disabled, className, accessibilityLabel }: BigButtonProps) {
  const c = useThemeColors();
  const ink = tone === "primary" ? c.primaryForeground : tone === "danger" ? c.destructive : c.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        impact();
        onPress();
      }}
      className={cn(
        "min-h-[60px] flex-row items-center justify-center gap-stack rounded-control px-inset",
        tone === "primary" ? "bg-primary active:bg-primary-pressed" : "bg-secondary active:bg-border",
        disabled && "opacity-40",
        className,
      )}
    >
      {icon ? <SymbolView {...symbolProps(icon)} size={22} tintColor={ink} /> : null}
      <Text style={{ color: ink }} className="text-[19px] font-bold">
        {label}
      </Text>
    </Pressable>
  );
}

/** The four outcomes, one tap each, as a two by two block sized for a thumb. */
export function OutcomeGrid({ onPick, disabled }: { onPick: (outcome: Outcome) => void; disabled?: boolean }) {
  const c = useThemeColors();
  return (
    <View className="flex-row flex-wrap gap-stack">
      {OUTCOMES.map((outcome) => {
        const color = outcomeColor(c, outcome);
        const solid = outcome === "booked";
        return (
          <Pressable
            key={outcome}
            accessibilityRole="button"
            accessibilityLabel={`Log ${OUTCOME_LABEL[outcome]}`}
            disabled={disabled}
            onPress={() => onPick(outcome)}
            style={{ backgroundColor: solid ? color : alpha(color, 0.16), flexBasis: "47%", opacity: disabled ? 0.4 : 1 }}
            className="min-h-[64px] grow items-center justify-center rounded-control px-stack active:opacity-70"
          >
            <Text style={{ color: solid ? c.primaryForeground : color }} className="text-center text-[18px] font-bold">
              {OUTCOME_LABEL[outcome]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The last outcome as a small colored word; "New" for a lead never called. */
export function OutcomeTag({ outcome }: { outcome?: Outcome }) {
  const c = useThemeColors();
  const color = outcome ? outcomeColor(c, outcome) : c.mutedForeground;
  return (
    <Text style={{ color }} className="text-[15px] font-semibold">
      {outcome ? OUTCOME_LABEL[outcome] : "New"}
    </Text>
  );
}

/** A full-width row that opens something: the whole row is the target. */
export function Row({ onPress, children, accessibilityLabel }: { onPress: () => void; children: ReactNode; accessibilityLabel?: string }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="-mx-margin min-h-[64px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
    >
      <View className="flex-1">{children}</View>
      <SymbolView {...symbolProps("chevron.right")} size={20} tintColor={c.mutedForeground} />
    </Pressable>
  );
}

export function Divider() {
  return <View className="h-hairline bg-border" />;
}
