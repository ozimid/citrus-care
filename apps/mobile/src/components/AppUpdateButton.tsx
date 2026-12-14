import * as Application from "expo-application";
import { requireOptionalNativeModule } from "expo";
import { RefreshCw } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text } from "react-native";
import { androidUpdate } from "../lib/app-update";
import { RADIUS } from "../lib/theme";
import { useTheme } from "../lib/theme-io";

const latestRelease = "https://api.github.com/repos/ozimid/citrus-care/releases/latest";
const installer = requireOptionalNativeModule<{
  install(version: string, bytes: number, sha256: string): Promise<void>;
}>("CitrusUpdater");

export function AppUpdateButton() {
  const { t } = useTheme();
  const [checking, setChecking] = useState(false);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  // Expo Go and separately packaged preview builds cannot be updated
  // in place by the public APK.
  if (Platform.OS !== "android" || Application.applicationId !== "com.citruscare.app" || !installer) return null;

  async function check() {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setChecking(true);
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      // Only on a tap. No app data, device IDs or installed version sent.
      const response = await fetch(latestRelease, {
        headers: { Accept: "application/vnd.github+json", "Cache-Control": "no-cache" },
        credentials: "omit",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Release check failed");
      const installed = Application.nativeApplicationVersion;
      const update = androidUpdate(installed, await response.json());
      if (pending.current !== controller) return;
      if (!update) {
        Alert.alert("No update available", `Citrus Care ${installed} is up to date.`);
        return;
      }
      Alert.alert(
        `Update to Citrus Care ${update.version}?`,
        `Installed: ${installed}. Citrus Care will fetch and install the ${update.sizeMB} MB update. Your plants and photos stay on this phone. The app may close during installation.`,
        [
          { text: "Not now", style: "cancel" },
          {
            text: "Update",
            onPress: () => installer!.install(update.version, update.bytes, update.sha256).catch(() => {
              Alert.alert("Couldn't start the update", "Try again from Profile.");
            }),
          },
        ],
      );
    } catch {
      if (pending.current === controller) {
        Alert.alert("Couldn't check for updates", "Check your connection or try again later.");
      }
    } finally {
      clearTimeout(timeout);
      if (pending.current === controller) {
        pending.current = null;
        setChecking(false);
      }
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Check for updates"
      accessibilityHint="Checks GitHub for a newer version of Citrus Care"
      accessibilityState={{ busy: checking, disabled: checking }}
      disabled={checking}
      onPress={check}
      style={({ pressed }) => [
        styles.button, { backgroundColor: t.green, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      {checking ? <ActivityIndicator color={t.onGreen} size={18} /> : <RefreshCw size={18} color={t.onGreen} />}
      <Text style={[styles.label, { color: t.onGreen }]}>Check for updates</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    minHeight: 48, maxWidth: "100%", paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS,
  },
  label: { flexShrink: 1, fontSize: 14, fontWeight: "600", textAlign: "center" },
});
