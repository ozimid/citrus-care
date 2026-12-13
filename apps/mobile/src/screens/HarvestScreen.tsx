import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { ChevronLeft, ChevronRight, Citrus, RotateCcw, ShoppingBasket, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo, ActivityIndicator, AppState, PixelRatio, Pressable, StyleSheet, Text, View,
  type GestureResponderEvent,
} from "react-native";
import { WebGLRenderer } from "three";
import { crop, goal, pick, targetAt } from "../lib/harvest";
import { createOrchard } from "../lib/orchard";

const ink = "#123f34";
const teal = "#00664c";

// Expo owns the native surface. Three only needs its dimensions and the
// event interface it normally uses to listen for browser context loss.
function mountOrchard(gl: ExpoWebGLRenderingContext, w: number, h: number, picked: number[], rotation: number) {
  const width = PixelRatio.getPixelSizeForLayoutSize(w);
  const height = PixelRatio.getPixelSizeForLayoutSize(h);
  const canvas: Partial<HTMLCanvasElement> = { width, height, addEventListener() {}, removeEventListener() {} };
  const renderer = new WebGLRenderer({ canvas: canvas as HTMLCanvasElement, context: gl });
  renderer.setSize(width, height, false);
  const orchard = createOrchard(width / height);
  let frame = 0;
  let angle = 0;
  let basket = picked;

  // Draw on demand only. An idle tree costs no animation frames or timers.
  function draw(rotation: number, progress = 1) {
    angle = rotation;
    orchard.pose(angle, basket, progress);
    renderer.render(orchard.scene, orchard.camera);
    gl.endFrameEXP();
  }
  function animate(turn: number, duration: number, picking = false) {
    cancelAnimationFrame(frame);
    const from = angle;
    const start = performance.now();
    function step() {
      const t = duration ? Math.min(1, (performance.now() - start) / duration) : 1;
      draw(from + turn * (1 - (1 - t) ** 3), picking ? t : 1);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    step();
  }
  function collect(index: number, reduced: boolean) {
    const next = pick(basket, index);
    if (next !== basket) {
      basket = next;
      animate(0, reduced ? 0 : 240, true);
    }
    return basket.length;
  }
  draw(rotation);
  return {
    animate, collect,
    snapshot: () => ({ basket, angle }),
    hit(x: number, y: number) {
      return targetAt(orchard.targets(w, h), basket, x, y, Math.max(24, 0.4 * w / orchard.width));
    },
    front() {
      return orchard.targets(width, height).findIndex((p, i) => p.z >= 0 && crop[i].ripe && !basket.includes(i));
    },
    reset() {
      basket = [];
      cancelAnimationFrame(frame);
      draw(0);
    },
    dispose() {
      cancelAnimationFrame(frame);
      orchard.dispose();
      renderer.dispose();
    },
  };
}

export function HarvestScreen({ onClose }: { onClose: () => void }) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const game = useRef<ReturnType<typeof mountOrchard> | null>(null);
  const drag = useRef({ x: 0, y: 0, moved: false });
  const reduced = useRef(false);
  const [count, setCount] = useState(0);
  const [notice, setNotice] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const done = count === goal;

  useEffect(() => {
    const reduce = (value: boolean) => { reduced.current = value; };
    void AccessibilityInfo.isReduceMotionEnabled().then(reduce);
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", reduce);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") game.current?.animate(0, 0);
    });
    return () => {
      motion.remove();
      app.remove();
      game.current?.dispose();
      game.current = null;
    };
  }, []);

  function start(gl: ExpoWebGLRenderingContext) {
    const current = game.current?.snapshot();
    game.current?.dispose();
    game.current = null;
    try {
      game.current = mountOrchard(gl, width, height, current?.basket ?? [], current?.angle ?? 0);
      setNotice("");
      setStatus("ready");
    } catch (error) {
      console.error("[Harvest] 3D setup failed", error);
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
    setCount(game.current.collect(index, reduced.current));
  }
  function move({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) {
    const p = drag.current;
    const dx = locationX - p.x;
    if (!p.moved && Math.hypot(dx, locationY - p.y) < 8) return;
    p.moved = true;
    p.x = locationX;
    game.current?.animate(dx * Math.PI / width, 0);
  }
  function turn(direction: number) {
    setNotice("");
    game.current?.animate(direction * Math.PI / 2, reduced.current ? 0 : 370);
  }
  function replay() {
    game.current?.reset();
    setNotice("");
    setCount(0);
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
          if (drag.current.moved || !game.current) return;
          const index = game.current.hit(e.locationX, e.locationY);
          if (index >= 0) collect(index);
        }}
      />
      <View style={[styles.header, { top: height < 730 ? 36 : 58 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close harvest" onPress={onClose} style={styles.icon}>
          <X size={24} color={ink} />
        </Pressable>
        <Text maxFontSizeMultiplier={1.3} style={styles.title}>Citrus harvest</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Restart harvest" onPress={replay} style={styles.icon}>
          <RotateCcw size={22} color={ink} />
        </Pressable>
      </View>
      {status === "loading" && <ActivityIndicator size="large" color={teal} />}
      {status === "failed" && <Text style={styles.title}>3D is unavailable on this device.</Text>}
      {status === "ready" && (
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

const styles = StyleSheet.create({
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
