// A grafted, potted citrus in spring, with no freeze damage. Decisions
// follow the citrus pack in @citrus/shared, not the user's real plant.
export const branches = [
  {
    kind: "dead", angle: -40, base: 0.36, height: 1.34, answer: "prune",
    name: "Dead twig", clue: "Dry, brittle wood with no living buds.",
    reason: "Remove dead wood just outside the raised branch collar.",
  },
  {
    kind: "fruit", angle: 20, base: -0.46, height: 0.46, answer: "keep",
    name: "Fruiting branch", clue: "Healthy leaves support a young orange.",
    reason: "The leaves feed the fruit and shade it from strong sun.",
  },
  {
    kind: "low", angle: 80, base: -0.71, height: -0.30, answer: "keep",
    name: "Low branch", clue: "A leafy limb grows clear of the soil.",
    reason: "Low leaves shade the bark of this potted tree. Height alone is no reason to cut.",
  },
  {
    kind: "broken", angle: 140, base: 0.40, height: 1.23, answer: "prune",
    name: "Snapped twig", clue: "The end hangs by a split in the wood.",
    reason: "Remove the broken twig at its base, leaving the branch collar intact.",
  },
  {
    kind: "sucker", angle: 200, base: -1.37, height: -0.62, answer: "prune",
    name: "Rootstock shoot", clue: "This shoot starts below the graft.",
    reason: "Remove the shoot at its base. It competes with the grafted citrus.",
  },
  {
    kind: "bloom", angle: 260, base: -0.20, height: 0.64, answer: "keep",
    name: "Flowering tip", clue: "White blossoms open on a healthy shoot.",
    reason: "These flowers can set fruit. Leave this healthy tip in place.",
  },
] as const;

export type Decision = "keep" | "prune";
export type Round = { finished: number[]; mistakes: number[] };

export function newRound(): Round {
  return { finished: [], mistakes: [] };
}

export function decide(round: Round, index: number, choice: Decision): Round {
  if (!branches[index] || round.finished.includes(index)) return round;
  if (branches[index].answer === choice) {
    return { ...round, finished: [...round.finished, index] };
  }
  if (round.mistakes.includes(index)) return round;
  return { ...round, mistakes: [...round.mistakes, index] };
}

export function nextBranch(current: number, finished: number[], direction: number) {
  const n = branches.length;
  for (let step = 1; step <= n; step++) {
    const index = (current + direction * step + n) % n;
    if (!finished.includes(index)) return index;
  }
  return -1;
}

// Present each branch in three-quarter view, clear of the trunk.
export function focusAngle(index: number) {
  return (-57 - branches[index].angle) * Math.PI / 180;
}
