import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { draining, visits, type WaterRound } from "./watering-game";

const { PI, cos, sin } = Math;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clay = 0xd9653c;
const lip = 0xf9844b;
const cream = 0xffe5b7;
const enamel = 0x009aac;
const brass = 0xffba46;
const water = 0x16baff;

function cylinder(top: number, bottom: number, height: number, open = false, gap = 0) {
  return new THREE.CylinderGeometry(top, bottom, height, 56, 1, open, gap, PI * 2 - 2 * gap);
}

function tube(path: THREE.Vector3[], radius: number) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 14, radius, 7);
}

// Batch the pieces of each moving model into one vertex-coloured mesh.
function model() {
  const pieces: THREE.BufferGeometry[] = [];
  function add(part: THREE.BufferGeometry, color: number) {
    const c = new THREE.Color(color);
    const tint = new THREE.BufferAttribute(new Float32Array(part.attributes.position.count * 3), 3);
    for (let i = 0; i < tint.count; i++) tint.setXYZ(i, c.r, c.g, c.b);
    part.setAttribute("color", tint);
    pieces.push(part);
  }
  function mesh() {
    return new THREE.Mesh(mergeGeometries(pieces), new THREE.MeshLambertMaterial({
      vertexColors: true, side: THREE.DoubleSide,
    }));
  }
  return { add, mesh };
}

function wateringCan() {
  const { add, mesh } = model();
  add(cylinder(0.37, 0.43, 0.71), enamel);
  add(cylinder(0.43, 0.43, 0.05).translate(0, -0.33, 0), 0x006b86);
  add(cylinder(0.389, 0.389, 0.055).translate(0, 0.35, 0), 0x58d9d5);
  add(cylinder(0.28, 0.28, 0.01).translate(0, 0.38, 0), 0x004f66);
  add(tube([v(0.27, 0.28, 0), v(0.57, 0.31, 0), v(0.68, 0.11, 0), v(0.59, -0.12, 0), v(0.34, -0.21, 0)], 0.058), enamel);
  add(tube([v(-0.25, 0.34, 0), v(-0.09, 0.62, 0), v(0.16, 0.6, 0), v(0.27, 0.31, 0)], 0.046), 0x007d91);
  add(cylinder(0.059, 0.14, 0.98).rotateZ(0.99).translate(-0.67, 0.04, 0), enamel);
  add(cylinder(0.157, 0.058, 0.16).rotateZ(1.45).translate(-1.1, 0.3, 0), brass);
  add(cylinder(0.163, 0.163, 0.025).rotateZ(1.45).translate(-1.18, 0.311, 0), 0xffedb3);
  add(new THREE.SphereGeometry(0.108, 16, 10).scale(1, 1, 0.34).translate(0, -0.065, 0.402), cream);
  add(new THREE.ConeGeometry(0.104, 0.195, 18).scale(1, 1, 0.3).rotateX(-0.1).translate(0, 0.06, 0.392), cream);
  return mesh();
}

// The roots follow the tapered surface of the exposed soil, not the rotating
// canopy. This keeps the water line visible from every viewing angle.
function roots() {
  const { add, mesh } = model();
  const point = (angle: number, depth: number) => {
    const r = 0.965 - 0.237 * depth;
    return v(sin(angle) * r, -0.08 - 1.06 * depth, cos(angle) * r);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = side * (0.2 + 0.36 * i);
      const path = [point(a * 0.28, 0), point(a * 0.65, 0.25), point(a, 0.44),
        point(a * 0.89, 0.68), point(a * 1.16, 0.94 - i * 0.06)];
      add(tube(path, 0.022), 0xffc276);
      for (const j of [1, 2, 3]) {
        const b = (j % 2 ? -1 : 1) * side;
        const start = Math.atan2(path[j].x, path[j].z);
        const d = (-path[j].y - 0.08) / 1.06;
        add(tube([path[j], point(start + b * 0.15, d + 0.1), point(start + b * 0.18, d + 0.21)], 0.011), cream);
      }
    }
  }
  return mesh();
}

function potShell() {
  const { add, mesh } = model();
  const gap = 1.13;
  add(cylinder(1.025, 0.756, 1.19, true, gap).translate(0, -0.6, 0), clay);
  add(cylinder(1.083, 1.073, 0.16, true).translate(0, -0.05, 0), lip);
  add(cylinder(1.08, 1.07, 0.034, true).translate(0, -0.117, 0), cream);
  add(new THREE.RingGeometry(0.95, 1.083, 56).rotateX(-PI / 2).translate(0, 0.03, 0), lip);
  add(cylinder(0.78, 0.76, 0.095).translate(0, -1.17, 0), 0xbb4524);
  for (const side of [-1, 1]) {
    add(cylinder(0.085, 0.11, 0.21).translate(0.59 * side, -1.31, 0), clay);
    add(tube([v(0.93 * side, -0.12, 0.43), v(0.69 * side, -1.15, 0.32)], 0.033), lip);
  }
  add(cylinder(1.055, 0.93, 0.12).translate(0, -1.51, 0), clay);
  add(cylinder(1.07, 1.04, 0.073, true).translate(0, -1.423, 0), lip);
  add(new THREE.RingGeometry(0.986, 1.07, 56).rotateX(-PI / 2).translate(0, -1.386, 0), 0xff9758);
  return mesh();
}

function cover() {
  const { add, mesh } = model();
  add(cylinder(1.03, 0.757, 1.18, true).translate(0, -0.59, 0), clay);
  for (const [r, y] of [[0.96, -0.36], [0.827, -0.94]]) {
    add(cylinder(r + 0.006, r - 0.005, 0.045, true).translate(0, y, 0), cream);
  }
  for (let i = -3; i <= 3; i++) {
    add(new THREE.SphereGeometry(1, 10, 6).scale(0.067, 0.16, 0.022)
      .rotateZ(-0.5).rotateX(0.22).translate(0, -0.65, 0.885).rotateY(i * 0.41), cream);
  }
  return mesh();
}

export function createWateringPot(parent: THREE.Group) {
  const pot = new THREE.Group();
  pot.position.y = -1.41;
  const can = wateringCan();
  const front = cover();
  const root = roots();
  const dry = 0xbe8150;
  const wet = 0x533128;
  const soil = new THREE.Mesh(cylinder(0.96, 0.72, 1.095), new THREE.MeshLambertMaterial({ color: dry }));
  soil.position.y = -0.55;
  // CylinderGeometry indexes vertical strips. Index horizontal rings instead
  // so a single draw range reveals the soak from the top down.
  const rows = 48, sides = 56;
  const rowIndices = sides * 6;
  const layer = new THREE.CylinderGeometry(0.965, 0.725, 1.095, sides, rows, true);
  const indices: number[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < sides; x++) {
      const a = y * (sides + 1) + x;
      const b = a + sides + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  layer.setIndex(indices);
  const damp = new THREE.Mesh(layer, new THREE.MeshLambertMaterial({ color: wet }));
  damp.position.y = soil.position.y;
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.96, 56).rotateX(-PI / 2), damp.material);
  const waterInTray = new THREE.Mesh(cylinder(0.991, 0.991, 0.02), new THREE.MeshPhongMaterial({ color: water }));
  waterInTray.position.y = -1.413;
  pot.add(potShell(), front, root, soil, damp, surface, waterInTray);
  parent.add(pot, can);

  const drops = new THREE.Group();
  const bead = new THREE.SphereGeometry(1, 8, 6);
  const blue = new THREE.MeshBasicMaterial({ color: 0x0089ed });
  const aqua = new THREE.MeshBasicMaterial({ color: 0x52e4ff });
  for (let i = 0; i < 36; i++) {
    const drop = new THREE.Mesh(bead, i % 2 ? aqua : blue);
    drop.scale.set(0.023, 0.051, 0.023);
    drops.add(drop);
  }
  parent.add(drops);
  const drips = new THREE.Group();
  for (const x of [-0.29, 0, 0.29]) {
    const drop = new THREE.Mesh(bead, blue);
    drop.scale.set(0.045, 0.072, 0.045);
    drop.position.set(x, -1.31, 0.26);
    drips.add(drop);
  }
  pot.add(drips);
  const spout = v(-1.205, 0.31, 0);
  function pose(round: WaterRound, t = 1) {
    const visit = visits[round.visit];
    const closed = round.phase === "surface";
    const pouring = round.phase === "checked" && round.pours > 0;
    const flow = pouring ? Math.max(0, Math.min(1, t * 5, (1 - t) * 5)) : 0;
    const absorbed = round.pours - (pouring ? 1 - t : 0);
    const depth = visit.pours ? absorbed / visit.pours : visit.dampTop ? 1 : 0.88;
    const wetSurface = absorbed > 0 || visit.dampTop;
    pot.scale.set(visit.size, 1, visit.size);
    front.visible = closed;
    root.visible = !closed;
    surface.visible = wetSurface;
    damp.visible = depth > 0 && !closed;
    const wetRows = Math.round(depth * rows);
    damp.geometry.setDrawRange((wetSurface ? 0 : rows - wetRows) * rowIndices, wetRows * rowIndices);
    waterInTray.visible = draining(round) && round.phase !== "solved" && (!pouring || t > 0.8);
    drips.visible = waterInTray.visible && round.phase === "checked";
    drips.children.forEach((drop, i) => { drop.position.y = -1.24 - ((t * 6 + i * 0.37) % 1) * 0.15; });
    can.position.set(1.74 + 0.06 * flow, -1.05 + flow * 0.39, 0.75);
    can.rotation.z = 0.09 + flow * 0.4;
    drops.visible = flow > 0.5;
    if (drops.visible) {
      const tip = spout.clone().applyQuaternion(can.quaternion).add(can.position);
      drops.children.forEach((drop, i) => {
        const f = (t * 3.6 + Math.floor(i / 4) / 9 + i * 0.03) % 1;
        const lane = i % 4 - 1.5;
        drop.position.set(tip.x - f * (0.36 + 0.105 * lane), tip.y + (-1.41 - tip.y) * f ** 1.6, tip.z - f * (0.42 + 0.09 * lane));
        drop.rotation.z = -0.48 + 0.22 * f;
      });
    }
  }
  return { pose, damp, waterInTray, drops };
}
