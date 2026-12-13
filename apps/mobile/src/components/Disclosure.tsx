import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../lib/theme-io";

interface Props {
  title: string;
  icon: LucideIcon;
  summary?: string;
  children: ReactNode;
  initiallyOpen?: boolean;
  forceOpen?: boolean;
}

export function Disclosure({ title, icon: Icon, summary, children, initiallyOpen = false, forceOpen = false }: Props) {
  const { t } = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  const expanded = open || forceOpen;
  const Chevron = expanded ? ChevronUp : ChevronDown;
  return (
    <View style={[styles.section, { backgroundColor: t.card }]}>
      <Pressable
        accessibilityRole={forceOpen ? "header" : "button"}
        accessibilityState={{ expanded }}
        disabled={forceOpen}
        onPress={() => setOpen((value) => !value)}
        style={({ pressed }) => [styles.header, pressed && { backgroundColor: t.tint }]}
      >
        <Icon size={20} color={t.green} accessible={false} />
        <View style={styles.copy}>
          <Text style={[styles.title, { color: t.text }]}>{title}</Text>
          {summary && !expanded ? <Text style={[styles.summary, { color: t.sub }]}>{summary}</Text> : null}
        </View>
        {!forceOpen && <Chevron size={19} color={t.sub} accessible={false} />}
      </Pressable>
      <View style={[styles.body, !expanded && styles.hidden]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { display: "none" },
  section: { borderRadius: 8, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, gap: 12, minHeight: 54 },
  copy: { flex: 1, gap: 3 },
  title: { fontSize: 15, fontWeight: "600" },
  summary: { fontSize: 13, lineHeight: 18 },
  body: { paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
});
