import { Camera, Sprout, UserRound, type LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../lib/theme-io";

// Bottom tab bar with a center camera action per the native design doc §3:
// Plants · Assess (button → full-screen capture) · Profile.

export type Tab = "plants" | "profile";

interface Props {
  active: Tab;
  onSelect: (tab: Tab) => void;
  onAssess: () => void;
}

export function TabBar({ active, onSelect, onAssess }: Props) {
  const { t } = useTheme();

  return (
    <View style={[styles.bar, { backgroundColor: t.card, borderTopColor: t.border }]}>
      <TabButton
        label="Plants"
        icon={Sprout}
        selected={active === "plants"}
        onPress={() => onSelect("plants")}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Assess a plant"
        onPress={onAssess}
        style={styles.tab}
      >
        <View style={[styles.indicator, { backgroundColor: t.green }]}>
          <Camera color={t.onGreen} size={24} />
        </View>
        <Text style={[styles.tabLabel, { color: t.green }]}>Assess</Text>
      </Pressable>
      <TabButton
        label="Profile"
        icon={UserRound}
        selected={active === "profile"}
        onPress={() => onSelect("profile")}
      />
    </View>
  );
}

function TabButton({
  label,
  icon: Icon,
  selected,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.tab}
    >
      <View style={[styles.indicator, selected && { backgroundColor: t.tint }]}>
        <Icon size={23} color={selected ? t.green : t.sub} strokeWidth={selected ? 2.3 : 1.9} />
      </View>
      <Text style={[styles.tabLabel, { color: selected ? t.green : t.sub }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    paddingBottom: 22,
    paddingHorizontal: 12,
  },
  tab: { flex: 1, alignItems: "center", gap: 3, paddingVertical: 4 },
  indicator: { width: 62, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  tabLabel: { fontSize: 12, fontWeight: "600" },
});
