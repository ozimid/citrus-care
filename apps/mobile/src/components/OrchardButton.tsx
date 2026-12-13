import { Citrus, Play, Scissors } from "lucide-react-native";
import { lazy, Suspense, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { OrchardMode } from "../lib/orchard";
import { useTheme } from "../lib/theme-io";

const OrchardScreen = lazy(() =>
  import("../screens/OrchardScreen").then((m) => ({ default: m.OrchardScreen })),
);

export function OrchardButton({ mode }: { mode: OrchardMode }) {
  const { t } = useTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS !== "android") return null;
  const pruning = mode === "prune";
  const label = pruning ? "Citrus pruning" : "Citrus harvest";
  const close = () => setOpen(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Play ${label}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.button, { backgroundColor: pressed ? t.tint : t.card }]}>
        <View style={[styles.icon, { backgroundColor: pruning ? t.tint : "#fff1ce" }]}>
          {pruning ? <Scissors size={21} color={t.green} /> : <Citrus color="#b8550e" fill="#ffcf53" size={22} />}
        </View>
        <Text style={[styles.title, { color: t.text }]}>{label}</Text>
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
  loading: { flex: 1 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
