import { StyleSheet, Text, View } from "react-native";
import { bandColor, healthBand } from "../lib/health";

export function HealthRing({ score, scheme }: { score: number | null; scheme: "light" | "dark" }) {
  if (score === null) return null;
  const band = healthBand(score);
  const color = bandColor(band.key, scheme);
  return (
    <View
      accessible
      accessibilityLabel={`AI estimate ${score} out of 100`}
      style={[styles.ring, { borderColor: color }]}
    >
      <Text maxFontSizeMultiplier={1.1} style={{ color, fontSize: 10, fontWeight: "600" }}>AI</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.score, { color }]}>{score}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  score: { fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
