import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { crop } from "./harvest";
import { branches } from "./pruning-game";
import { createWateringPot } from "./watering-pot";
import { createFeedingPot } from "./feeding-pot";

export type OrchardMode = "harvest" | "prune" | "water" | "feed";

const { cos, sin, PI } = Math;
const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const polar = (angle: number, y: number, radius: number) =>
  vec(radius * sin(angle), y, radius * cos(angle));

// Fold the two halves of a blade along a pale midrib, then curl the tip.
function leaf() {
  const blade = new THREE.PlaneGeometry(1, 1, 6, 12);
  const positions = blade.attributes.position;
  const colors: number[] = [];
  const green = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const t = positions.getY(i) + 0.5;
    const side = positions.getX(i) * 2;
    const arch = sin(PI * t);
    const w = side * arch ** 0.8 * (0.28 - t * 0.05);
    positions.setXYZ(i, w, t, arch * 0.19 - Math.abs(w) * 0.45 - t * 0.12 + w * t * 0.45);
    green.set(side > 0 ? 0x479f51 : 0x288758).multiplyScalar(0.4 + 0.75 * t);
    colors.push(green.r, green.g, green.b);
  }
  blade.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  blade.computeVertexNormals();
  return blade;
}

// One draw call for the trunk, pot and fixed canopy, plus one for each
// independently moving object. Branches are built in tree-local space.
function treeGeometry(mode: OrchardMode) {
  const parts: THREE.BufferGeometry[] = [];
  const limbs: THREE.BufferGeometry[] = [];
  function add(geometry: THREE.BufferGeometry, tint: number) {
    const color = new THREE.Color(tint);
    const colors: number[] = [];
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  function stem(from: THREE.Vector3, to: THREE.Vector3, thickness: number, color?: number) {
    const tip = thickness * 0.64;
    const branch = new THREE.CylinderGeometry(tip, thickness, from.distanceTo(to) + tip, 9);
    branch.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), to.clone().sub(from).normalize()));
    branch.translate(...from.clone().lerp(to, 0.5).toArray());
    add(branch, color ?? (thickness < 0.04 ? 0x628137 : 0x915133));
  }
  const blade = leaf();
  function sprig(base: THREE.Vector3, angle: number, length: number) {
    for (const [turn, tilt, scale] of [[0, 0.18, 1], [1.1, 0.8, 0.94], [-1.1, 1.1, 0.9], [2.4, 1.72, 0.8]]) {
      const size = length * scale;
      const transform = new THREE.Matrix4().compose(
        base,
        new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, angle + turn, 0.32, "YXZ")),
        vec(size, size, size),
      );
      const mesh = blade.clone().applyMatrix4(transform);
      const colors = mesh.attributes.color;
      const tint = new THREE.Color(0xa1db4c);
      const spring = 0.12 + 0.27 * sin(3 * angle + turn) + 0.06 * base.y;
      for (let i = 0; i < colors.count; i++) {
        const c = new THREE.Color().fromBufferAttribute(colors, i).lerp(tint, Math.max(0, spring));
        colors.setXYZ(i, c.r, c.g, c.b);
      }
      parts.push(mesh);
      const rib = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
        [0, 0.2, 0.4, 0.6, 0.8, 0.97].map((t) => vec(0, t, sin(PI * t) * 0.19 - t * 0.12)),
      ), 9, 0.008, 3);
      add(rib.applyMatrix4(transform), 0xa5c968);
    }
  }
  function blossom(center: THREE.Vector3, angle: number) {
    for (let j = 0; j < 5; j++) {
      const petal = new THREE.SphereGeometry(1, 8, 6).scale(0.05, 0.078, 0.034);
      petal.translate(0, 0.072, 0).rotateZ(2 * PI * j / 5).rotateY(angle);
      add(petal.translate(...center.toArray()), 0xfffdf0);
    }
    add(new THREE.SphereGeometry(0.05, 8, 6).translate(...center.toArray()), 0xffb11a);
  }

  const fork = vec(-0.13, -0.72, 0.04);
  const middle = vec(0.1, 0.3, 0);
  const crown = vec(-0.12, 1.41, 0);
  stem(vec(0, -1.85, 0), fork, 0.16);
  stem(fork, middle, 0.12);
  stem(middle, crown, 0.09);
  stem(crown, vec(0, 2, 0), 0.058);
  sprig(vec(0, 1.98, 0), 1.1, 0.66);
  if (mode !== "prune") crop.forEach(({ angle, height, radius }, i) => {
    const a = angle * PI / 180;
    const base = i < 3 ? middle : i < 6 ? vec(0, -0.19, 0) : fork;
    const elbow = polar(a - 0.23, height + 0.23, radius * 0.55);
    const bud = polar(a, height + 0.47, radius - 0.09);
    stem(base, elbow, 0.072);
    stem(elbow, bud, 0.048);
    stem(bud, polar(a, height + 0.25, radius), 0.029);
    sprig(bud, a + 0.6, 0.64);
    sprig(elbow, a - 1.28, 0.77);
    const twig = polar(a - 0.77, height + 0.05, radius * 0.88);
    stem(elbow, twig, 0.037);
    sprig(twig, a - 1.65, 0.62);
    blossom(twig.clone().add(polar(a - 0.77, 0, 0.07)), a - 0.77);
  });

  if (mode === "prune") {
    // The swollen joint above the rootstock shoot marks the graft.
    add(new THREE.SphereGeometry(1, 20, 12).scale(0.18, 0.12, 0.18)
      .translate(-0.08, -1.06, 0.03), 0xab653c);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4;
      const tip = polar(a, i % 2 === 0 ? 1.75 : 1.08, i % 2 === 0 ? 0.66 : 0.85);
      stem(middle, tip, 0.069);
      sprig(tip, a, 0.75);
      sprig(tip.clone().lerp(middle, 0.38), a - 1.7, 0.62);
      if (i % 3 === 0) {
        const fruit = tip.clone().add(vec(0, -0.19, 0));
        add(new THREE.SphereGeometry(0.23, 24, 18).translate(...fruit.toArray()), 0xff9814);
      } else {
        blossom(tip, a);
      }
    }
  }

  if (mode === "water" || mode === "feed") return { frame: mergeGeometries(parts), limbs };

  // Flared glazed pot, raised lip, foot and hand-painted ivory stripes.
  function ring(top: number, bottom: number, height: number, y: number, color: number) {
    add(new THREE.CylinderGeometry(top, bottom, height, 64).translate(0, y, 0), color);
  }
  ring(0.89, 0.63, 0.99, -2.12, 0xdb673e);
  ring(0.68, 0.65, 0.11, -2.64, 0xa8452a);
  ring(0.94, 0.94, 0.19, -1.661, 0xf58250);
  ring(0.85, 0.85, 0.03, -1.56, 0x513629);
  ring(0.847, 0.828, 0.07, -1.86, 0xffe3af);
  ring(0.725, 0.717, 0.03, -2.34, 0xffe3af);
  for (let i = 0; i < 18; i++) {
    add(new THREE.SphereGeometry(1, 10, 6).scale(0.058, 0.14, 0.018)
      .rotateZ(-0.5).rotateX(0.26).translate(0, -2.09, 0.774).rotateY(2 * PI * i / 18), 0xffefbe);
  }
  const frame = mergeGeometries(parts.splice(0));
  if (mode === "prune") {
    for (const [i, branch] of branches.entries()) {
      const a = branch.angle * PI / 180;
      const start = branch.base < fork.y
        ? vec(0, -1.85, 0).lerp(fork, (branch.base + 1.85) / (fork.y + 1.85))
        : fork.clone().lerp(middle, Math.min(1, (branch.base - fork.y) / (middle.y - fork.y)));
      const tip = branchTip(i);
      const elbow = polar(a - 0.13, (start.y + tip.y) / 2, 0.79);
      const dry = branch.kind === "dead";
      const bark = dry ? 0x865136 : branch.kind === "sucker" ? 0x669439 : 0xa15f35;
      stem(start, elbow, 0.075, bark);
      stem(elbow, tip, 0.053, bark);
      if (dry) {
        stem(elbow, polar(a + 0.28, tip.y - 0.25, 1.39), 0.036, bark);
        stem(tip, polar(a, tip.y + 0.41, 1.53), 0.036, bark);
        stem(tip, polar(a - 0.21, tip.y + 0.15, 1.74), 0.028, bark);
      } else if (branch.kind === "broken") {
        const end = polar(a, tip.y - 0.59, 1.65);
        stem(tip, end, 0.048, bark);
        stem(tip, polar(a, tip.y + 0.17, 1.53), 0.043, 0xffd190);
        sprig(end, a + PI, 0.44);
      } else {
        sprig(elbow, a - 1.3, 0.55);
        sprig(tip, a, branch.kind === "sucker" ? 0.41 : 0.53);
        if (branch.kind === "fruit") {
          const fruit = tip.clone().add(vec(0, -0.22, 0));
          add(new THREE.SphereGeometry(0.25, 24, 18).translate(...fruit.toArray()), 0xff9411);
        } else if (branch.kind === "bloom") {
          for (const turn of [-0.12, 0, 0.12]) {
            blossom(polar(a + turn, tip.y + 1.2 * turn, 1.54), a + turn);
          }
        }
      }
      limbs.push(mergeGeometries(parts.splice(0)));
    }
  }
  return { frame, limbs };
}

function branchTip(i: number) {
  return polar(branches[i].angle * PI / 180, branches[i].height, 1.42);
}

function orange() {
  const peel = new THREE.SphereGeometry(0.34, 48, 32);
  const points = peel.attributes.position;
  const colors: number[] = [];
  for (let i = 0; i < points.count; i++) {
    const r = Math.hypot(points.getX(i), points.getZ(i));
    const y = points.getY(i);
    points.setY(i, y * (0.95 - 0.1 * Math.exp(-r * r / 0.004)));
    const fleck = 0.96 + 0.04 * sin(i * i * 0.73);
    colors.push(fleck, fleck * (0.86 + y), fleck);
  }
  peel.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  peel.computeVertexNormals();
  return peel;
}

// A painted sky and distant rolling groves in a single back plane. Coordinates
// are in the tree's local units so the horizon stays put across aspect ratios.
function landscape(width: number, height: number, lift: number) {
  const ground = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      void main() {
        float x = p.x;
        float y = p.y - ${lift.toFixed(2)};
        vec3 sky = mix(vec3(1.,.971,.81), vec3(.59,.87,.95), smoothstep(-1.,4.7,y));
        vec2 q = vec2(abs(x)-2.1, y-1.9-.22*x);
        float cloud = min(length(q*vec2(1.25,5.0)),length((q+vec2(.23,-.12))*vec2(3.,3.2)));
        cloud = min(cloud,length((q-vec2(.2,.2))*2.5));
        sky = mix(sky, vec3(1.,.993,.91), .72 * (1.-smoothstep(.98,1.,cloud)));
        if(y < -.64+.38*sin(1.57*x+.24)) sky=vec3(.66,.83,.68);
        if(y < -1.+.54*sin(1.34*x-1.78)) sky=vec3(.47,.73,.58);
        if(y < -1.49+.24*sin(2.*x+.62)) sky=vec3(.29,.6,.47);
        if(y < -1.95+.08*sin(.45*x)) {
          sky=mix(vec3(.99,.93,.77),vec3(1.,.988,.88),smoothstep(-3.9,-1.91,y));
          float d = length(vec2(x-.18,(y+2.61)*4.4));
          sky *= 1. - .28*(1.-smoothstep(.3,1.43,d));
        }
        gl_FragColor = vec4(sky,1.);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(width, height), ground);
  sky.position.z = -5;
  return sky;
}

export function createOrchard(aspect: number, mode: OrchardMode = "harvest") {
  const scene = new THREE.Scene();
  const pruning = mode === "prune";
  const watering = mode === "water";
  const feeding = mode === "feed";
  const height = feeding ? Math.max(12, 5.5 / aspect) : watering ? Math.max(11.6, 5.45 / aspect)
    : pruning ? Math.max(10.5, 4.38 / aspect) : Math.max(9.05, 4.17 / aspect);
  const width = height * aspect;
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 30);
  camera.position.z = 10;
  camera.updateMatrixWorld();
  const sun = new THREE.DirectionalLight(0xfff4da, 2.25);
  sun.position.set(-4, 6, 4);
  const rim = new THREE.DirectionalLight(0xfff8d6, 1.65);
  rim.position.set(3, 3, -4);
  const tree = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.x = 0.17;
  if (pruning) tilt.position.y = 0.32;
  if (watering || feeding) {
    tilt.rotation.x = 0.235;
    tilt.position.y = 0.63;
    tilt.position.x = -0.33;
    tree.position.y = 0.24;
    tree.scale.y = 0.94;
  }
  if (feeding) {
    tilt.rotation.x = 0.31;
    tilt.position.x = -0.37;
    tilt.position.y = 0.72;
    tree.position.y = 0.13;
    tree.scale.set(0.94, 0.89, 0.94);
  }
  tilt.add(tree);
  const backdrop = landscape(width, height, tilt.position.y - (watering ? 0.31 : 0));
  scene.add(backdrop, new THREE.HemisphereLight(0xfffdee, 0xd8f6ee, 1.9), sun, rim, tilt);
  const pot = watering ? createWateringPot(tilt) : null;
  const feeder = feeding ? createFeedingPot(tilt) : null;
  const wood = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const { frame, limbs } = treeGeometry(mode);
  tree.add(new THREE.Mesh(frame, wood));
  const items: THREE.Mesh[] = [];
  const anchors: THREE.Vector3[] = [];
  if (pruning) {
    limbs.forEach((geometry, i) => {
      items.push(new THREE.Mesh(geometry, wood.clone()));
      anchors.push(branchTip(i));
    });
  } else {
    const peel = orange();
    const skins = [0xff8700, 0x95c82c].map((color) => new THREE.MeshPhongMaterial({
      color, vertexColors: true, specular: 0x573716, shininess: 28,
    }));
    crop.forEach(({ angle, radius, height, ripe }) => {
      const mesh = new THREE.Mesh(peel, skins[ripe ? 0 : 1]);
      mesh.position.copy(polar(angle * PI / 180, height, radius));
      items.push(mesh);
      anchors.push(mesh.position);
    });
  }
  tree.add(...items);

  // A high-contrast sight stays circular as its branch turns.
  const sight = new THREE.Group();
  if (pruning) {
    for (const [inner, outer, color] of [[0.271, 0.33, 0x075744], [0.284, 0.317, 0xfffce0]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 56),
        new THREE.MeshBasicMaterial({ color, depthTest: false }));
      ring.renderOrder = sight.children.length + 1;
      sight.add(ring);
    }
    scene.add(sight);
  }

  function pose(angle: number, finished: number[], progress = 1, active = -1) {
    tree.rotation.y = angle;
    items.forEach((mesh, index) => {
      const removed = finished.includes(index) && (!pruning || branches[index].answer === "prune");
      const travel = !removed ? 0 : index === finished[finished.length - 1] ? progress : 1;
      mesh.visible = travel < 1;
      if (pruning) {
        const mat = mesh.material as THREE.MeshLambertMaterial;
        mat.emissive.setHex(active === index ? 0x483318 : 0);
        mesh.position.y = -travel * travel * 1.2;
        mesh.rotation.z = travel * 0.35;
        mesh.scale.setScalar(1 - travel ** 3);
      } else {
        mesh.scale.setScalar((crop[index].ripe ? 1 : 0.89) * (1 - travel * travel));
        mesh.position.y = crop[index].height + travel * 0.52;
      }
    });
    tilt.updateMatrixWorld();
    if (pruning) {
      sight.visible = active >= 0 && !finished.includes(active);
      if (sight.visible) sight.position.copy(tree.localToWorld(anchors[active].clone()));
    }
  }
  function targets(w: number, h: number) {
    return anchors.map((point) => {
      const center = tree.localToWorld(point.clone());
      // The camera tilt changes screen Y but must not move a high fruit
      // onto the picking side on both halves of a turn.
      const depth = point.z * cos(tree.rotation.y) - point.x * sin(tree.rotation.y);
      return { x: w * (0.5 + center.x / width), y: h * (0.5 - center.y / height), z: depth };
    });
  }
  function dispose() {
    const resources = new Set<THREE.BufferGeometry | THREE.Material>();
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        resources.add(object.geometry);
        resources.add(object.material);
      }
    });
    resources.forEach((resource) => resource.dispose());
  }
  return { scene, camera, pose, targets, width, items, pot, feeder, dispose };
}
