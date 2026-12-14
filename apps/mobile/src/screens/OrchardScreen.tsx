import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { ArrowRight, ChevronLeft, ChevronRight, Citrus, Leaf, RotateCcw, Scissors, ShoppingBasket, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo, ActivityIndicator, AppState, PixelRatio, Pressable, StyleSheet, Text, View,
  type GestureResponderEvent,
} from "react-native";
import { WebGLRenderer } from "three";
import { FeedingControls } from "../components/FeedingControls";
import { WateringControls } from "../components/WateringControls";
import { feedStep, newFeedRound, type FeedAction, type FeedRound } from "../lib/feeding-game";
import { crop, goal, pick, targetAt } from "../lib/harvest";
import { createOrchard, type OrchardMode } from "../lib/orchard";
import { branches, decide, focusAngle, newRound, nextBranch, type Decision } from "../lib/pruning-game";
import { newWaterRound, waterStep, type WaterAction, type WaterRound } from "../lib/watering-game";

const ink = "#123f34";
const teal = "#00664c";

// Expo owns the native surface. Three only needs its dimensions and the
// event interface it normally uses to listen for browser context loss.
function mountOrchard(
  gl: ExpoWebGLRenderingContext, w: number, h: number, mode: OrchardMode,
  completed: number[], rotation: number, selected: number, waterRound: WaterRound, feedRound: FeedRound,
) {
  const width = PixelRatio.getPixelSizeForLayoutSize(w);
  const height = PixelRatio.getPixelSizeForLayoutSize(h);
  const canvas: Partial<HTMLCanvasElement> = { width, height, addEventListener() {}, removeEventListener() {} };
  const renderer = new WebGLRenderer({ canvas: canvas as HTMLCanvasElement, context: gl });
  renderer.setSize(width, height, false);
  const orchard = createOrchard(width / height, mode);
  let frame = 0;
  let angle = 0;
  let finished = completed;
  let active = selected;
  let water = waterRound;
  let feed = feedRound;

  // Draw on demand only. An idle tree costs no animation frames or timers.
  function draw(rotation: number, progress = 1) {
    angle = rotation;
    orchard.pose(angle, finished, progress, active);
    orchard.pot?.pose(water, progress);
    orchard.feeder?.pose(feed, progress);
    renderer.render(orchard.scene, orchard.camera);
    gl.endFrameEXP();
  }
  function animate(turn: number, duration: number, changing = false, onEnd?: () => void) {
    cancelAnimationFrame(frame);
    const from = angle;
    const start = performance.now();
    function step() {
      const t = duration ? Math.min(1, (performance.now() - start) / duration) : 1;
      draw(from + turn * (1 - (1 - t) ** 3), changing ? t : 1);
      if (t < 1) frame = requestAnimationFrame(step);
      else onEnd?.();
    }
    step();
  }
  draw(rotation);
  return {
    animate,
    angle: () => angle,
    visit(next: WaterRound | FeedRound, duration: number, onEnd: () => void) {
      if ("scoops" in next) feed = next;
      else water = next;
      const turn = next.visit === 0 && (next.phase === "surface" || next.phase === "timing") ? -angle : 0;
      animate(turn, duration, true, onEnd);
    },
    careTarget(x: number, y: number) {
      const scale = w / orchard.width;
      const cx = (x - w / 2) / scale;
      const cy = (h / 2 - y) / scale;
      if (mode === "feed") {
        if (feed.phase !== "measure") return null;
        if (Math.abs(cx - 1.28) < 0.86 && Math.abs(cy + 0.4) < 0.5) return "more";
        if (Math.abs(cx + 0.37) < 1.18 && Math.abs(cy + 1.36) < 0.85) return "apply";
        return null;
      }
      if (water.phase === "surface" && Math.abs(cx + 0.33) < 1.25 && Math.abs(cy + 1.5) < 1) return "check";
      if (water.phase === "checked" && Math.abs(cx - 1.41) < 0.8 && Math.abs(cy + 0.55) < 0.66) return "pour";
      if (water.phase === "saucer" && Math.abs(cx + 0.33) < 1.25 && Math.abs(cy + 2.2) < 0.6) return "empty";
      return null;
    },
    finish(next: number[], reduced: boolean) {
      finished = next;
      animate(0, reduced ? 0 : 320, true);
    },
    focus(index: number, reduced: boolean) {
      active = index;
      const delta = focusAngle(index) - angle;
      animate(Math.atan2(Math.sin(delta), Math.cos(delta)), reduced ? 0 : 390);
    },
    hit(x: number, y: number) {
      return targetAt(orchard.targets(w, h), finished, x, y, Math.max(24, 0.4 * w / orchard.width));
    },
    front() {
      return orchard.targets(width, height).findIndex((p, i) => p.z >= 0 && crop[i].ripe && !finished.includes(i));
    },
    reset(index: number) {
      finished = [];
      active = index;
      cancelAnimationFrame(frame);
      draw(index < 0 ? 0 : focusAngle(index));
    },
    dispose() {
      cancelAnimationFrame(frame);
      orchard.dispose();
      renderer.dispose();
    },
  };
}

export function OrchardScreen({ mode, onClose }: { mode: OrchardMode; onClose: () => void }) {
  const pruning = mode === "prune";
  const watering = mode === "water";
  const feeding = mode === "feed";
  const name = feeding ? "fertilizing" : watering ? "watering" : pruning ? "pruning" : "harvest";
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const game = useRef<ReturnType<typeof mountOrchard> | null>(null);
  const drag = useRef({ x: 0, y: 0, moved: false });
  const reduced = useRef(false);
  const [round, setRound] = useState(newRound);
  const [water, setWater] = useState(newWaterRound);
  const [feed, setFeed] = useState(newFeedRound);
  const [pouring, setPouring] = useState(false);
  const [active, setActive] = useState(pruning ? 0 : -1);
  const count = round.finished.length;
  const reviewed = round.finished.includes(active);
  const [notice, setNotice] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const done = count === (pruning ? branches.length : goal);

  useEffect(() => {
    const reduce = (value: boolean) => { reduced.current = value; };
    void AccessibilityInfo.isReduceMotionEnabled().then(reduce);
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", reduce);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        game.current?.animate(0, 0);
        setPouring(false);
      }
    });
    return () => {
      motion.remove();
      app.remove();
      game.current?.dispose();
      game.current = null;
    };
  }, []);

  function start(gl: ExpoWebGLRenderingContext) {
    const angle = pruning ? focusAngle(active) : game.current?.angle() ?? 0;
    game.current?.dispose();
    game.current = null;
    try {
      game.current = mountOrchard(gl, width, height, mode, round.finished, angle, active, water, feed);
      setPouring(false);
      setNotice("");
      setStatus("ready");
    } catch (error) {
      console.error("[Orchard] 3D setup failed", error);
      setStatus("failed");
    }
  }
  function collect(index: number) {
    if (!game.current || done) return;
    if (index < 0) {
      setNotice("Try the other side");
      return;
    }
    setNotice(crop[index].ripe ? "" : "Still growing");
    const finished = pick(round.finished, index);
    if (finished !== round.finished) {
      game.current.finish(finished, reduced.current);
      setRound({ ...round, finished });
    }
  }
  function select(index: number) {
    if (index < 0 || !game.current) return;
    setActive(index);
    game.current.focus(index, reduced.current);
  }
  function choose(choice: Decision) {
    if (reviewed || !game.current) return;
    const next = decide(round, active, choice);
    setRound(next);
    if (next.finished !== round.finished) game.current.finish(next.finished, reduced.current);
  }
  function practice(action: WaterAction) {
    if (!game.current || pouring) return;
    const next = waterStep(water, action);
    if (next === water) return;
    const pouringNow = next.pours > water.pours && !reduced.current;
    setWater(next);
    setPouring(pouringNow);
    game.current.visit(next, pouringNow ? 950 : 0, () => setPouring(false));
  }
  function fertilize(action: FeedAction) {
    if (!game.current || pouring) return;
    const next = feedStep(feed, action);
    if (next === feed) return;
    const spreading = next.phase === "solved" && next.scoops > 0 && !reduced.current;
    setFeed(next);
    setPouring(spreading);
    game.current.visit(next, spreading ? 1500 : 0, () => setPouring(false));
  }
  function move({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) {
    const p = drag.current;
    const dx = locationX - p.x;
    if (!p.moved && Math.hypot(dx, locationY - p.y) < 8) return;
    p.moved = true;
    if (pruning || pouring) return;
    p.x = locationX;
    game.current?.animate(dx * Math.PI / width, 0);
  }
  function turn(direction: number) {
    if (pruning) {
      select(nextBranch(active, round.finished, direction));
      return;
    }
    setNotice("");
    game.current?.animate(direction * Math.PI / 2, reduced.current ? 0 : 370);
  }
  function replay() {
    if (feeding) {
      const initial = newFeedRound();
      game.current?.visit(initial, 0, () => setPouring(false));
      setFeed(initial);
      return;
    }
    if (watering) {
      const initial = newWaterRound();
      game.current?.visit(initial, 0, () => setPouring(false));
      setWater(initial);
      return;
    }
    const index = pruning ? (active + 1) % branches.length : -1;
    game.current?.reset(index);
    setActive(index);
    setRound(newRound());
    setNotice("");
  }

  return (
    <View style={styles.screen} onLayout={({ nativeEvent: { layout } }) => {
      setSize({ width: layout.width, height: layout.height });
    }}>
      {width > 0 && height > 0 && (
        <GLView key={width + "x" + height} style={StyleSheet.absoluteFill} onContextCreate={start} />
      )}
      <View
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        onResponderGrant={({ nativeEvent: e }) => {
          drag.current = { x: e.locationX, y: e.locationY, moved: false };
          setNotice("");
        }}
        onResponderMove={move}
        onResponderRelease={({ nativeEvent: e }) => {
          if (!game.current || done || reviewed) return;
          if (drag.current.moved) {
            const dx = e.locationX - drag.current.x;
            if (pruning && Math.abs(dx) > 24) turn(dx > 0 ? -1 : 1);
            return;
          }
          if (watering || feeding) {
            const action = game.current.careTarget(e.locationX, e.locationY);
            if (action === "more" || action === "apply") fertilize(action);
            else if (action) practice(action);
            return;
          }
          const index = game.current.hit(e.locationX, e.locationY);
          if (index >= 0) pruning ? select(index) : collect(index);
        }}
      />
      <View style={[styles.header, { top: height < 730 ? 36 : 58 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Close ${name}`} onPress={onClose} style={styles.icon}>
          <X size={24} color={ink} />
        </Pressable>
        <Text maxFontSizeMultiplier={1.15} adjustsFontSizeToFit numberOfLines={1} style={styles.title}>Citrus {name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Restart ${name}`} onPress={replay} style={styles.icon}>
          <RotateCcw size={22} color={ink} />
        </Pressable>
      </View>
      {status === "loading" && <ActivityIndicator size="large" color={teal} />}
      {status === "failed" && <Text style={styles.title}>3D is unavailable on this device.</Text>}
      {status === "ready" && pruning && (
        <PruningControls
          compact={height < 730}
          active={active}
          reviewed={reviewed}
          finished={round.finished}
          mistakes={round.mistakes}
          choose={choose}
          turn={turn}
          replay={replay}
        />
      )}
      {status === "ready" && watering && (
        <WateringControls round={water} compact={height < 730} pouring={pouring} act={practice} replay={replay} />
      )}
      {status === "ready" && feeding && (
        <FeedingControls round={feed} compact={height < 730} spreading={pouring} act={fertilize} replay={replay} />
      )}
      {status === "ready" && mode === "harvest" && (
        <>
          <View pointerEvents="none" style={[styles.score, { top: height < 730 ? 84 : 114 }]}>
            {Array.from({ length: goal }, (_, i) => (
              <Citrus key={i} size={21} strokeWidth={2.3}
                color={i < count ? "#b64b04" : "#57877c"} fill={i < count ? "#ffb31c" : "transparent"} />
            ))}
          </View>
          <View style={[styles.controls, { bottom: height < 730 ? 34 : 56 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Turn tree left" style={styles.arrow} onPress={() => turn(-1)}>
              <ChevronLeft size={32} color={ink} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={done ? "Play again" : "Pick a ripe orange on this side"}
              onPress={done ? replay : () => collect(game.current?.front() ?? -1)}
              style={styles.basket}
            >
              {done ? <RotateCcw size={22} color="white" /> : <ShoppingBasket size={25} color="white" />}
              <Text maxFontSizeMultiplier={1.3} accessibilityLiveRegion="polite" style={styles.total}>
                {done ? "Play again" : count + " / " + goal}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Turn tree right" style={styles.arrow} onPress={() => turn(1)}>
              <ChevronRight size={32} color={ink} />
            </Pressable>
          </View>
          {(done || notice !== "") && (
            <Text maxFontSizeMultiplier={1.2} accessibilityLiveRegion="polite"
              style={[styles.message, { bottom: height < 730 ? 95 : 124 }]}>
              {done ? "Harvest complete!" : notice}
            </Text>
          )}
        </>
      )}
    </View>
  );
}

interface PruningProps {
  compact: boolean;
  active: number;
  reviewed: boolean;
  finished: number[];
  mistakes: number[];
  choose: (choice: Decision) => void;
  turn: (direction: number) => void;
  replay: () => void;
}

function PruningControls({ compact, active, reviewed, finished, mistakes, choose, turn, replay }: PruningProps) {
  const branch = branches[active];
  const done = finished.length === branches.length;
  const retry = mistakes.includes(active) && !reviewed;
  const score = branches.length - mistakes.length;
  const title = done ? "Tree cared for!" : reviewed
    ? (branch.answer === "keep" ? "Branch kept" : "Clean cut")
    : retry ? "Try again" : branch.name;
  return (
    <>
      <View pointerEvents="none" style={[styles.progressRow, { top: compact ? 85 : 114 }]}
        accessible accessibilityLabel={`${finished.length} of ${branches.length} branches complete`}>
        {branches.map((b, i) => (
          <View key={b.kind} style={[styles.segment, i < finished.length && { backgroundColor: teal }]} />
        ))}
        <Text style={styles.progress}>{finished.length} / {branches.length}</Text>
      </View>
      <View style={[styles.practice, { bottom: compact ? 28 : 45 }]}>
        <View accessible accessibilityLiveRegion="polite" style={styles.caption}>
          <Text maxFontSizeMultiplier={1.12} style={styles.branch}>{title}</Text>
          <Text maxFontSizeMultiplier={1.12} style={styles.clue}>
            {reviewed || retry ? branch.reason : branch.clue}
          </Text>
        </View>
        {reviewed ? (
          <Pressable accessibilityRole="button" style={styles.action} onPress={done ? replay : () => turn(1)}>
            <Text maxFontSizeMultiplier={1.1} style={styles.choice}>
              {done ? `${score}/${branches.length} first try  ·  Play again` : "Next branch"}
            </Text>
            {done ? <RotateCcw size={19} color="white" /> : <ArrowRight size={21} color="white" />}
          </Pressable>
        ) : (
          <View style={styles.choices}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous branch" style={styles.icon} onPress={() => turn(-1)}>
              <ChevronLeft size={28} color={ink} />
            </Pressable>
            <Pressable accessibilityRole="button" style={[styles.action, styles.keep]} onPress={() => choose("keep")}>
              <Leaf size={19} color={ink} />
              <Text maxFontSizeMultiplier={1.1} style={[styles.choice, { color: ink }]}>Keep</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[styles.action, styles.cut]} onPress={() => choose("prune")}>
              <Scissors size={19} color="white" />
              <Text maxFontSizeMultiplier={1.1} style={styles.choice}>Prune</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Next branch" style={styles.icon} onPress={() => turn(1)}>
              <ChevronRight size={28} color={ink} />
            </Pressable>
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  progressRow: { position: "absolute", flexDirection: "row", alignItems: "center", gap: 5 },
  segment: { width: 20, height: 6, backgroundColor: "#ffffffad", borderRadius: 3 },
  progress: { fontSize: 14, fontWeight: "700", color: ink, marginLeft: 6, fontVariant: ["tabular-nums"] },
  practice: { position: "absolute", width: "100%", maxWidth: 440, paddingHorizontal: 8, alignItems: "center", gap: 12 },
  caption: { alignItems: "center", gap: 4, paddingHorizontal: 8 },
  branch: { color: ink, fontWeight: "800", fontSize: 20 },
  clue: { color: ink, fontWeight: "500", fontSize: 15, lineHeight: 19, textAlign: "center" },
  choices: { width: "100%", flexDirection: "row", alignItems: "center", gap: 5 },
  action: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 50, gap: 6, paddingHorizontal: 18, backgroundColor: teal, borderRadius: 25 },
  keep: { flex: 1, paddingHorizontal: 0, backgroundColor: "#fffef6", borderColor: "#b3bc9c", borderWidth: 1 },
  cut: { flex: 1, paddingHorizontal: 0 },
  choice: { color: "white", fontWeight: "700", fontSize: 16 },
  screen: { flex: 1, backgroundColor: "#a4e4f1", alignItems: "center", justifyContent: "center" },
  header: { position: "absolute", left: 16, right: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  icon: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  title: { color: ink, fontSize: 24, fontWeight: "800", textAlign: "center", flexShrink: 1 },
  score: { position: "absolute", flexDirection: "row", gap: 9 },
  controls: { position: "absolute", flexDirection: "row", alignItems: "center", gap: 15 },
  arrow: { width: 54, height: 54, borderRadius: 27, backgroundColor: "#fffef6", justifyContent: "center", alignItems: "center" },
  basket: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: teal, width: 152, height: 56, borderRadius: 28 },
  total: { color: "#ffffff", fontSize: 18, fontWeight: "700", fontVariant: ["tabular-nums"] },
  message: { position: "absolute", color: ink, fontSize: 18, fontWeight: "700", textAlign: "center" },
});
