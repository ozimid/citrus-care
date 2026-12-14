// Potted citrus: feed during active growth, on moist mix, per the product label.
// https://www.extension.umd.edu/resource/growing-dwarf-citrus
// https://extension.illinois.edu/container-gardens/fertilizing
// These scoop sizes and intervals are fictional practice labels, not rates
// for the user's product or a recommendation for an in-ground tree.
const garden = { litersPerScoop: 5, weeks: 6 };
const concentrated = { litersPerScoop: 10, weeks: 8 };
export const feedVisits = [
  { title: "Spring growth", liters: 10, label: garden, weeksAgo: 7, soil: "moist", growing: true },
  { title: "Recently fed", liters: 10, label: garden, weeksAgo: 2, soil: "moist", growing: true },
  { title: "Dry summer day", liters: 15, label: garden, weeksAgo: 6, soil: "dry", growing: true },
  { title: "A larger pot", liters: 15, label: garden, weeksAgo: 6, soil: "moist", growing: true },
  { title: "Winter rest", liters: 10, label: garden, weeksAgo: 12, soil: "moist", growing: false },
  { title: "A different bag", liters: 10, label: concentrated, weeksAgo: 9, soil: "moist", growing: true },
] as const;

export function waitReason(visit: typeof feedVisits[number]) {
  if (!visit.growing) return "Wait for active growth to resume. Time alone does not mean a feed is due.";
  if (visit.weeksAgo < visit.label.weeks) return `Only ${visit.weeksAgo} weeks since feeding. This label calls for ${visit.label.weeks} weeks between feeds.`;
  if (visit.soil === "dry") return "Water first and recheck the mix. Fertilizer on dry roots can cause damage.";
  return null;
}

export const scoopLimit = 4;
export type FeedRound = {
  visit: number;
  phase: "timing" | "measure" | "solved";
  scoops: number;
  missed: boolean;
  score: number;
  hint: string;
};
export type FeedAction = "wait" | "feed" | "less" | "more" | "apply" | "next";

export function newFeedRound(): FeedRound {
  return { visit: 0, phase: "timing", scoops: 0, missed: false, score: 0, hint: "" };
}

export function feedStep(round: FeedRound, action: FeedAction): FeedRound {
  const { visit, scoops, missed, score } = round;
  const pot = feedVisits[visit];
  const wait = waitReason(pot);
  const retry = (hint: string): FeedRound => ({ ...round, missed: true, hint });
  const solve = (hint: string): FeedRound => ({ ...round, phase: "solved", score: score + Number(!missed), hint });
  switch (round.phase) {
    case "timing":
      if (action === "wait") return wait ? solve(wait) : retry("New growth, moist mix and enough time since the last feed. This tree is ready.");
      if (action === "feed") return wait ? retry(wait) : { ...round, phase: "measure", hint: "" };
      return round;
    case "measure": {
      if (action === "more" && scoops < scoopLimit) return { ...round, scoops: scoops + 1, hint: "" };
      if (action === "less" && scoops > 0) return { ...round, scoops: scoops - 1, hint: "" };
      if (action !== "apply" || scoops === 0) return round;
      const dose = pot.liters / pot.label.litersPerScoop;
      if (scoops < dose) return retry("Too little for this label. Divide the pot volume by the liters per scoop.");
      if (scoops > dose) return retry("Too much can burn roots. Reduce the dose to match the label.");
      return solve(`${pot.liters} L at 1 scoop per ${pot.label.litersPerScoop} L = ${dose} ${dose === 1 ? "scoop" : "scoops"}. Always check your own label.`);
    }
    case "solved":
      return action === "next" && visit + 1 < feedVisits.length
        ? { ...newFeedRound(), visit: visit + 1, score }
        : round;
  }
}
