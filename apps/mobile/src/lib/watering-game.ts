// Free-draining pots in this exercise, not a schedule or a dose for a real tree.
// https://www.extension.umd.edu/resource/growing-dwarf-citrus
// https://extension.oregonstate.edu/imported-publication/watering-basics
export const pourML = 250;

// Simulated absorption varies by pot and initial moisture. Players see the
// wetting front and drainage, never a target volume to memorize.
export const visits = [
  { name: "Sunny patio", clue: "The potting mix looks dry on top.", pours: 3, size: 1, dampTop: false },
  { name: "Hot afternoon", clue: "The surface dried out in the sun.", pours: 0, size: 1, dampTop: false },
  { name: "Small pot", clue: "A breeze has been drying out the mix.", pours: 2, size: 0.87, dampTop: false },
  { name: "After rain", clue: "The pot caught some rain overnight.", pours: 0, size: 1.1, dampTop: true },
  { name: "Sheltered patio", clue: "It rained, but this pot was under cover.", pours: 4, size: 1.1, dampTop: false },
] as const;

export type WaterAction = "check" | "wait" | "pour" | "stop" | "empty" | "next";
export type WaterRound = {
  visit: number;
  phase: "surface" | "checked" | "saucer" | "solved";
  pours: number;
  score: number;
  missed: boolean;
  hint: string;
};

export function newWaterRound(): WaterRound {
  return { visit: 0, phase: "surface", pours: 0, score: 0, missed: false, hint: "" };
}

export function draining(round: WaterRound) {
  return round.pours > 0 && round.pours === visits[round.visit].pours;
}

export function waterStep(round: WaterRound, action: WaterAction): WaterRound {
  const { visit, phase, pours, score, missed } = round;
  const pot = visits[visit];
  const retry = (hint: string): WaterRound => ({ ...round, missed: true, hint });
  const solve = (): WaterRound => ({ ...round, phase: "solved", score: score + (missed ? 0 : 1), hint: "" });
  switch (phase) {
    case "surface":
      return action === "check" ? { ...round, phase: "checked" } : round;
    case "checked":
      if (action === "wait" && pours === 0) {
        return pot.pours === 0 ? solve() : retry("The mix is dry below the surface. Give the roots a slow soak.");
      }
      if (action === "pour") {
        if (!pot.pours) return retry("It still feels damp below the surface. Wait and check again later.");
        if (draining(round)) return retry("The mix is wet through and draining. No more water needed.");
        return { ...round, pours: pours + 1, hint: "" };
      }
      if (action === "stop" && pours) {
        return draining(round)
          ? { ...round, phase: "saucer", hint: "" }
          : retry("The lower roots are still dry. Pour slowly until a little drains out.");
      }
      return round;
    case "saucer":
      return action === "empty" ? solve() : round;
    case "solved":
      return action === "next" && visit < visits.length - 1
        ? { ...newWaterRound(), visit: visit + 1, score }
        : round;
  }
}
