import * as THREE from "three";
import { cylinder, model, tube } from "./orchard-model";
import { feedVisits, type FeedRound } from "./feeding-game";

const { cos, sin, PI } = Math;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const gold = 0xffbd36;
const teal = 0x09786a;
const ivory = 0xfff3cb;

function pouch() {
  const { add, mesh } = model();
  // Flatten the seams of the bag and leave the middle full.
  const bag = cylinder(0.51, 0.56, 1.14).scale(1, 1, 0.62);
  add(bag, teal);
  add(cylinder(0.535, 0.55, 0.54).scale(1, 1, 0.64).translate(0, 0.02, 0), ivory);
  add(new THREE.BoxGeometry(1.02, 0.11, 0.12).translate(0, 0.72, 0), gold);
  add(cylinder(0.51, 0.51, 0.19).scale(1, 1, 0.61).translate(0, 0.59, 0), teal);
  add(cylinder(0.569, 0.57, 0.08).scale(1, 1, 0.62).translate(0, -0.55, 0), gold);
  add(new THREE.SphereGeometry(0.19, 24, 14).scale(1, 1, 0.36).translate(0, -0.03, 0.34), 0xff8a0a);
  add(new THREE.SphereGeometry(1, 18, 12).scale(0.13, 0.056, 0.032)
    .rotateZ(0.5).translate(0.089, 0.18, 0.365), 0x177957);
  return mesh();
}

function measuringScoop() {
  const { add, mesh } = model();
  add(cylinder(0.322, 0.25, 0.33, true), 0x098f96);
  add(cylinder(0.25, 0.245, 0.036).translate(0, -0.16, 0), 0x006977);
  add(cylinder(0.335, 0.335, 0.045, true).translate(0, 0.16, 0), 0x6ce0d1);
  add(tube([v(0.25, 0.055, 0), v(0.58, 0.1, 0), v(1.02, 0.12, 0)], 0.062), 0x008d8a);
  add(new THREE.SphereGeometry(1, 16, 10).scale(0.25, 0.088, 0.1).translate(0.92, 0.12, 0), gold);
  for (let i = 0; i < 3; i++) {
    add(new THREE.BoxGeometry(0.11, 0.019, 0.023).translate(0, -0.064 + 0.076 * i, 0.276 + i * 0.016), ivory);
  }
  return mesh();
}

export function createFeedingPot(parent: THREE.Group) {
  const pot = new THREE.Group();
  const { add, mesh } = model();
  add(cylinder(0.99, 0.74, 1.14).translate(0, -0.6, 0), 0xe07141);
  add(cylinder(1.05, 1.04, 0.165).translate(0, -0.08, 0), 0xff9853);
  add(cylinder(0.78, 0.77, 0.086).translate(0, -1.16, 0), 0xb6442a);
  for (const [r, y] of [[0.946, -0.32], [0.81, -0.96]]) {
    add(cylinder(r + 0.006, r - 0.006, 0.05).translate(0, y, 0), ivory);
  }
  for (let i = 0; i < 16; i++) {
    add(new THREE.SphereGeometry(1, 12, 8).scale(0.062, 0.15, 0.026)
      .rotateZ(-0.55).rotateX(0.22).translate(0, -0.64, 0.86).rotateY(2 * PI * i / 16), ivory);
  }
  const soil = new THREE.Mesh(cylinder(0.95, 0.95, 0.02), new THREE.MeshLambertMaterial());
  soil.position.y = 0.012;
  pot.add(mesh(), soil);
  pot.position.y = -1.51;
  const bag = pouch();
  bag.position.set(1.83, -2.09, 0.18);
  bag.rotation.y = -0.23;
  const scoop = measuringScoop();
  const grains = new THREE.Group();
  const pearl = new THREE.SphereGeometry(0.043, 9, 6);
  const colors = [0xffdd77, ivory, 0xd5e48a].map(color => new THREE.MeshLambertMaterial({ color }));
  for (let i = 0; i < 60; i++) grains.add(new THREE.Mesh(pearl, colors[i % 3]));
  parent.add(pot, bag, scoop, grains);

  function pose(round: FeedRound, t = 1) {
    const visit = feedVisits[round.visit];
    const scale = visit.liters === 15 ? 1.13 : 1;
    pot.scale.set(scale, 1, scale);
    soil.material.color.setHex(visit.soil === "dry" ? 0xbb8256 : 0x513629);
    bag.scale.y = visit.label.litersPerScoop === 10 ? 0.82 : 1;
    bag.position.y = -2.68 + 0.59 * bag.scale.y;
    const applied = round.phase === "solved" && round.scoops > 0;
    const lift = applied ? Math.min(1, 5 * t, 5 * (1 - t)) : 0;
    scoop.position.set(1.29 - 0.49 * lift, -0.91 + 0.22 * lift, 0.78);
    scoop.rotation.z = 0.09 + 1.27 * lift;
    scoop.rotation.x = 0.22;
    grains.children.forEach((grain, i) => {
      grain.visible = i < 15 * round.scoops;
      if (!grain.visible) return;
      const a = i * 2.4;
      const radius = 0.25 * Math.sqrt((i % 15) / 15);
      const source = v(radius * sin(a), 0.16 + Math.floor(i / 15) * 0.075, radius * cos(a))
        .applyQuaternion(scoop.quaternion).add(scoop.position);
      const r = (0.37 + (i % 7) * 0.075) * scale;
      const progress = applied ? THREE.MathUtils.clamp((t - 0.14 - i * 0.006) * 2.7, 0, 1) : 0;
      grain.position.copy(source).lerp(v(r * cos(a), -1.449, r * sin(a)), progress);
      grain.position.y += sin(progress * PI) * 0.15;
    });
  }
  return { pose, grains, scoop, pot };
}
