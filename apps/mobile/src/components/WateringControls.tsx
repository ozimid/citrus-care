import {
  ArrowRight, Check, Clock3, Droplet, Droplets, Hand, RotateCcw, Waves, type LucideIcon,
} from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { draining, pourML, visits, type WaterAction, type WaterRound } from "../lib/watering-game";

const ink = "#123f34";
const ocean = "#006487";

function message(round: WaterRound, pouring: boolean) {
  const pot = visits[round.visit];
  const ml = round.pours * pourML;
  if (round.phase === "surface") return [pot.name, pot.clue];
  if (round.phase === "solved") {
    return ml
      ? ["Roots watered", `This pot took ${ml} mL. Use drainage as your guide, not a fixed amount.`]
      : ["Good call", "Still damp below the surface. Check again before watering."];
  }
  if (round.phase === "saucer") return ["Water in the saucer", "Tip out the excess so roots never sit in water."];
  if (round.hint) return ["Try again", round.hint];
  if (pouring) return ["Soaking in", "Water slowly across the soil."];
  if (draining(round)) return ["Water is draining", "The mix is wet through. A little water has reached the saucer."];
  if (ml) return ["No drainage yet", "The surface is wet, but the lower roots are still dry."];
  return [
    `${pot.pours ? "Dry" : "Damp"} at 2 in (5 cm)`,
    pot.pours ? "The mix feels dry. Water now or wait?" : "The mix feels cool and damp. Water now or wait?",
  ];
}

interface Props {
  round: WaterRound;
  compact: boolean;
  pouring: boolean;
  act: (action: WaterAction) => void;
  replay: () => void;
}

export function WateringControls({ round, compact, pouring, act, replay }: Props) {
  const solved = round.phase === "solved";
  const completed = round.visit + Number(solved);
  const done = completed === visits.length;
  const [title, clue] = message(round, pouring);
  const poured = round.pours * pourML;

  function button(Icon: LucideIcon, label: string, action: WaterAction | "replay", secondary = false) {
    const color = secondary ? ink : "white";
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={pouring}
        onPress={() => action === "replay" ? replay() : act(action)}
        style={({ pressed }) => [styles.button, secondary && styles.secondary, pressed && styles.pressed]}
      >
        <Icon size={19} color={color} />
        <Text maxFontSizeMultiplier={1.1} style={[styles.label, { color }]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <>
      <View pointerEvents="none" style={[styles.progress, { top: compact ? 85 : 114 }]}
        accessible accessibilityLabel={`${completed} of ${visits.length} visits complete. ${poured} milliliters poured.`}>
        {visits.map((pot, i) => (
          <Droplet key={pot.name} size={19} color={ocean} fill={i < completed ? ocean : "transparent"} />
        ))}
        <Text maxFontSizeMultiplier={1.15} style={styles.amount}>{poured} mL</Text>
      </View>
      <View style={[styles.practice, { bottom: compact ? 28 : 45, gap: compact ? 7 : 12 }]}>
        <View accessible accessibilityLiveRegion="polite" style={styles.caption}>
          <Text maxFontSizeMultiplier={1.12} style={styles.title}>{done ? "Training complete!" : title}</Text>
          <Text maxFontSizeMultiplier={1.12} style={styles.clue}>{clue}</Text>
        </View>
        <View style={styles.actions}>
          {round.phase === "surface" && button(Hand, "Check soil", "check")}
          {round.phase === "checked" && (
            <>
              {poured ? button(Check, "Stop", "stop", true) : button(Clock3, "Wait", "wait", true)}
              {button(Droplets, `Pour ${pourML} mL`, "pour")}
            </>
          )}
          {round.phase === "saucer" && button(Waves, "Empty saucer", "empty")}
          {solved && (done
            ? button(RotateCcw, `${round.score}/${visits.length} first try  ·  Play again`, "replay")
            : button(ArrowRight, "Next visit", "next"))}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  progress: { position: "absolute", flexDirection: "row", alignItems: "center", gap: 5 },
  amount: { color: ink, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"], marginLeft: 8 },
  practice: { position: "absolute", width: "100%", maxWidth: 400, paddingHorizontal: 16, alignItems: "center" },
  caption: { alignItems: "center", gap: 4 },
  title: { fontSize: 20, fontWeight: "800", color: ink, textAlign: "center" },
  clue: { fontSize: 15, fontWeight: "500", lineHeight: 19, color: ink, textAlign: "center" },
  actions: { flexDirection: "row", gap: 10, width: "100%", maxWidth: 350, justifyContent: "center" },
  button: {
    flexDirection: "row", flex: 1, maxWidth: 264, alignItems: "center", justifyContent: "center", gap: 6,
    borderRadius: 25, backgroundColor: ocean, minHeight: 50, paddingHorizontal: 6,
  },
  secondary: { backgroundColor: "#fffef6", borderWidth: 1, borderColor: "#b3bc9c" },
  pressed: { opacity: 0.78 },
  label: { fontSize: 16, fontWeight: "700", textAlign: "center", flexShrink: 1 },
});
