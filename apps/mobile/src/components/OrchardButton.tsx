import { Citrus, Droplets, Play, Scissors, Sprout } from "lucide-react-native";
import { lazy, Suspense, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { OrchardMode } from "../lib/orchard";
import { useTheme } from "../lib/theme-io";

const OrchardScreen = lazy(() =>
  import("../screens/OrchardScreen").then((m) => ({ default: m.OrchardScreen })),
);

export function OrchardButton({ mode, inline = false }: { mode: OrchardMode; inline?: boolean }) {
  const { t } = useTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS !== "android") return null;
  const { label, icon, tint } = {
    harvest: { label: "Citrus harvest", icon: <Citrus color="#b8550e" fill="#ffcf53" size={22} />, tint: "#fff1ce" },
    prune: { label: "Citrus pruning", icon: <Scissors size={21} color={t.green} />, tint: t.tint },
    water: { label: "Citrus watering", icon: <Droplets size={22} color="#076ca5" />, tint: "#d9f2ff" },
    feed: { label: "Citrus fertilizing", icon: <Sprout size={22} color="#47671d" />, tint: "#e5f3bb" },
  }[mode];
  const close = () => setOpen(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={inline ? "Practice watering" : `Play ${label}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [inline ? styles.inline : styles.button, { backgroundColor: pressed ? t.tint : t.card }]}>
        {!inline && <View style={[styles.icon, { backgroundColor: tint }]}>{icon}</View>}
        <Text style={[inline ? styles.link : styles.title, { color: inline ? t.green : t.text }]}>
          {inline ? "Practice watering" : label}
        </Text>
        <Play size={17} color={t.green} fill={t.green} />
      </Pressable>
      {open && (
        <Modal visible statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={close}>
          <Suspense fallback={<ActivityIndicator style={styles.loading} color={t.green} />}>
            <OrchardScreen mode={mode} onClose={close} />
          </Suspense>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 60, borderRadius: 8, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  title: { flex: 1, fontSize: 16, fontWeight: "600" },
  inline: { flexDirection: "row-reverse", alignItems: "center", gap: 8, minHeight: 44, alignSelf: "flex-start" },
  link: { flexShrink: 1, fontSize: 14, fontWeight: "600" },
  loading: { flex: 1 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
