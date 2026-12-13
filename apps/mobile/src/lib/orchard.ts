import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { crop } from "./harvest";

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

// Bake the stationary parts together so every twig and petal doesn't need
// its own draw call. Only the nine individually pickable fruit move.
function treeGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  function add(geometry: THREE.BufferGeometry, tint: number) {
    const color = new THREE.Color(tint);
    const colors: number[] = [];
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  function stem(from: THREE.Vector3, to: THREE.Vector3, thickness: number) {
    const tip = thickness * 0.64;
    const branch = new THREE.CylinderGeometry(tip, thickness, from.distanceTo(to) + tip, 9);
    branch.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), to.clone().sub(from).normalize()));
    branch.translate(...from.clone().lerp(to, 0.5).toArray());
    add(branch, thickness < 0.04 ? 0x628137 : 0x915133);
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
  crop.forEach(({ angle, height, radius }, i) => {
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
  return mergeGeometries(parts);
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
function landscape(width: number, height: number) {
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
        float y = p.y;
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

export function createOrchard(aspect: number) {
  const scene = new THREE.Scene();
  const height = Math.max(9.05, 4.17 / aspect);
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
  tilt.add(tree);
  scene.add(landscape(width, height), new THREE.HemisphereLight(0xfffdee, 0xd8f6ee, 1.9), sun, rim, tilt);
  tree.add(new THREE.Mesh(treeGeometry(), new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide,
  })));
  const peel = orange();
  const skins = [0xff8700, 0x95c82c].map((color) => new THREE.MeshPhongMaterial({
    color, vertexColors: true, specular: 0x573716, shininess: 28,
  }));
  const fruit = crop.map(({ angle, radius, height, ripe }) => {
    const mesh = new THREE.Mesh(peel, skins[ripe ? 0 : 1]);
    mesh.position.copy(polar(angle * PI / 180, height, radius));
    tree.add(mesh);
    return mesh;
  });

  function pose(angle: number, basket: number[], progress = 1) {
    tree.rotation.y = angle;
    fruit.forEach((mesh, index) => {
      const picked = basket.includes(index);
      const travel = !picked ? 0 : index === basket[basket.length - 1] ? progress : 1;
      mesh.visible = travel < 1;
      mesh.scale.setScalar((crop[index].ripe ? 1 : 0.89) * (1 - travel * travel));
      mesh.position.y = crop[index].height + travel * 0.52;
    });
    tilt.updateMatrixWorld();
  }
  function targets(w: number, h: number) {
    return fruit.map((mesh) => {
      const center = mesh.getWorldPosition(new THREE.Vector3());
      // The camera tilt changes screen Y but must not move a high fruit
      // onto the picking side on both halves of a turn.
      const depth = mesh.position.z * cos(tree.rotation.y) - mesh.position.x * sin(tree.rotation.y);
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
  return { scene, camera, pose, targets, width, dispose };
}
