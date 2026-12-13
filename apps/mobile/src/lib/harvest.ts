// The array index identifies the fruit throughout a round. Angles are
// measured from the front of the tree, so opposite sides both get a crop.
export const crop = [
  { angle: -38, height: 1.45, radius: 0.91, ripe: true },
  { angle: 82, height: 1.35, radius: 0.87, ripe: true },
  { angle: 202, height: 1.55, radius: 0.77, ripe: false },
  { angle: 12, height: 0.6, radius: 1.37, ripe: true },
  { angle: 132, height: 0.67, radius: 1.35, ripe: true },
  { angle: 252, height: 0.58, radius: 1.34, ripe: false },
  { angle: -48, height: -0.33, radius: 1.26, ripe: true },
  { angle: 72, height: -0.28, radius: 1.26, ripe: false },
  { angle: 192, height: -0.39, radius: 1.24, ripe: true },
] as const;

export const goal = crop.filter((fruit) => fruit.ripe).length;

export function pick(basket: number[], index: number): number[] {
  if (!crop[index]?.ripe || basket.includes(index)) return basket;
  return [...basket, index];
}

// Screen-space hit targets allow a finger-sized margin even on small
// displays. A negative depth puts a fruit on the far side of the tree.
export function targetAt(
  targets: { x: number; y: number; z: number }[],
  basket: number[],
  x: number,
  y: number,
  radius: number,
): number {
  let closest = -1;
  targets.forEach((target, index) => {
    if (target.z < 0 || basket.includes(index)) return;
    const distance = Math.hypot(target.x - x, target.y - y);
    if (distance < radius) {
      closest = index;
      radius = distance;
    }
  });
  return closest;
}
