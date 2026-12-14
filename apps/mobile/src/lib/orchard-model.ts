import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const { PI } = Math;

export function cylinder(top: number, bottom: number, height: number, open = false, gap = 0) {
  return new THREE.CylinderGeometry(top, bottom, height, 56, 1, open, gap, PI * 2 - 2 * gap);
}

export function tube(path: THREE.Vector3[], radius: number) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 14, radius, 7);
}

// Batch the pieces of each moving model into one vertex-coloured mesh.
export function model() {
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
