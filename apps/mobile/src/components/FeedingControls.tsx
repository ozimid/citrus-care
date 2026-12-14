import { ArrowRight, Clock3, Leaf, Minus, Plus, RotateCcw, Sprout } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { feedVisits, scoopLimit, type FeedAction, type FeedRound } from "../lib/feeding-game";

const ink = "#123f34";
const teal = "#00664c";

interface Props {
  round: FeedRound;
  compact: boolean;
  spreading: boolean;
  act: (action: FeedAction) => void;
  replay: () => void;
}

export function FeedingControls({ round, compact, spreading, act, replay }: Props) {
  const { visit, phase, scoops, score, hint } = round;
  const pot = feedVisits[visit];
  const solved = phase === "solved";
  const complete = visit + Number(solved);
  const done = complete === feedVisits.length;
  const measuring = phase === "measure";
  const showDose = measuring || (solved && scoops > 0);
  const label = showDose ? `1 scoop per ${pot.label.litersPerScoop} L` : `every ${pot.label.weeks} weeks`;
  const title = spreading ? "Spreading fertilizer" : done ? "Training complete!" :
    solved ? (scoops ? "Tree fed" : "Good call to wait") : measuring ? `${pot.liters} L pot` : pot.title;
  const clue = measuring ? "How many scoops for this pot?" :
    `${pot.growing ? "New growth" : "Growth paused"} · ${pot.soil} soil\nLast fed ${pot.weeksAgo} weeks ago`;

  return (
    <>
      <View pointerEvents="none" style={[styles.info, { top: compact ? 85 : 114 }]}>
        <View style={styles.row} accessible accessibilityLabel={`${complete} of ${feedVisits.length} visits complete`}>
          {feedVisits.map((v, i) => (
            <Leaf key={v.title} size={18} color={i < complete ? teal : "#42776c"}
              fill={i < complete ? "#65cd78" : "transparent"} />
          ))}
          <Text style={styles.count} maxFontSizeMultiplier={1.1}>{complete} / {feedVisits.length}</Text>
        </View>
        <Text style={styles.label} maxFontSizeMultiplier={1.1}>Practice label: {label}</Text>
      </View>
      <View style={[styles.controls, { bottom: compact ? 30 : 48 }]}>
        <View accessible accessibilityLiveRegion="polite" style={styles.caption}>
          <Text style={styles.title} maxFontSizeMultiplier={1.12}>{title}</Text>
          <Text style={styles.clue} maxFontSizeMultiplier={1.12}>{hint || clue}</Text>
        </View>
        <View style={styles.row}>
          {phase === "timing" && (
            <>
              <Pressable accessibilityRole="button" style={[styles.button, styles.light]} onPress={() => act("wait")}>
                <Clock3 size={19} color={ink} />
                <Text maxFontSizeMultiplier={1.15} style={[styles.action, { color: ink }]}>Wait</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.button} onPress={() => act("feed")}>
                <Sprout size={21} color="white" />
                <Text maxFontSizeMultiplier={1.15} style={styles.action}>Feed</Text>
              </Pressable>
            </>
          )}
          {measuring && (
            <>
              <View style={[styles.stepper, styles.light]}>
                <Pressable accessibilityRole="button" accessibilityLabel="Remove a scoop" disabled={!scoops}
                  style={styles.icon} onPress={() => act("less")}>
                  <Minus size={22} color={scoops ? ink : "#9baca2"} />
                </Pressable>
                <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.1} style={styles.quantity}>
                  {scoops} {scoops === 1 ? "scoop" : "scoops"}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Add a scoop" disabled={scoops === scoopLimit}
                  style={styles.icon} onPress={() => act("more")}>
                  <Plus size={22} color={scoops === scoopLimit ? "#9baca2" : ink} />
                </Pressable>
              </View>
              <Pressable accessibilityRole="button" disabled={!scoops} onPress={() => act("apply")}
                style={[styles.button, !scoops && styles.inactive]}>
                <Text maxFontSizeMultiplier={1.15} style={styles.action}>Apply</Text>
              </Pressable>
            </>
          )}
          {solved && (
            <Pressable accessibilityRole="button" disabled={spreading} onPress={done ? replay : () => act("next")}
              style={[styles.button, spreading && styles.inactive]}>
              <Text maxFontSizeMultiplier={1.1} style={styles.action}>
                {done ? `${score}/${feedVisits.length} first try  ·  Play again` : "Next visit"}
              </Text>
              {done ? <RotateCcw size={19} color="white" /> : <ArrowRight size={21} color="white" />}
            </Pressable>
          )}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  info: { position: "absolute", alignItems: "center", gap: 9 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  count: { color: ink, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  label: { color: ink, fontSize: 15, fontWeight: "700" },
  controls: { position: "absolute", width: "100%", maxWidth: 426, paddingHorizontal: 14, gap: 14 },
  caption: { alignItems: "center", gap: 4 },
  title: { color: ink, fontWeight: "800", fontSize: 21 },
  clue: { color: ink, fontWeight: "500", fontSize: 15, lineHeight: 19, textAlign: "center", minHeight: 38 },
  button: { flex: 1, height: 50, borderRadius: 25, flexDirection: "row", gap: 7,
    alignItems: "center", justifyContent: "center", backgroundColor: teal },
  inactive: { backgroundColor: "#57776b" },
  action: { color: "white", fontWeight: "700", fontSize: 16 },
  light: { backgroundColor: "#fffef6", borderWidth: 1, borderColor: "#b3bc9c" },
  stepper: { height: 50, borderRadius: 25, width: 186, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  quantity: { color: ink, fontWeight: "700", fontSize: 15, fontVariant: ["tabular-nums"] },
  icon: { width: 48, height: 48, justifyContent: "center", alignItems: "center" },
});
