import * as THREE from 'three';
import { part, merge, ico, box, cyl, cone, P } from './models';

/** Extra low-poly models for the town and riverside maps, new pests, bosses and weapons. */

const WHITE = 0xf2f0ea;

function puccaHouse() {
  const blue = 0x5b8fc9, blueDark = 0x3f6ea6, trim = 0xf2e6c9;
  return merge([
    part(box(4.4, 0.3, 4.4), 0x9a9690, { p: [0, 0.15, 0] }),
    part(box(3.6, 2.2, 3.4), blue, { p: [0, 1.4, 0] }),
    part(box(3.8, 0.25, 3.6), trim, { p: [0, 2.6, 0] }),
    part(box(3.2, 1.6, 3.0), blueDark, { p: [0, 3.5, -0.1] }),
    part(box(3.4, 0.2, 3.2), trim, { p: [0, 4.4, -0.1] }),
    // parapet and black water tank
    part(cyl(0.45, 0.45, 0.8, 8), 0x222428, { p: [0.9, 4.9, -0.6] }),
    part(cyl(0.48, 0.48, 0.08, 8), 0x3a3c40, { p: [0.9, 5.32, -0.6] }),
    // door, windows, balcony
    part(box(0.8, 1.4, 0.1), 0x7a4a2a, { p: [0, 1.0, 1.72] }),
    part(box(0.7, 0.6, 0.1), 0x2a3a4a, { p: [-1.1, 1.5, 1.72] }),
    part(box(0.7, 0.6, 0.1), 0x2a3a4a, { p: [1.1, 1.5, 1.72] }),
    part(box(0.8, 0.7, 0.1), 0x2a3a4a, { p: [-0.7, 3.5, 1.42] }),
    part(box(2.2, 0.12, 0.8), trim, { p: [0.3, 2.85, 1.75] }),
    part(box(2.2, 0.4, 0.06), 0x8a8a8a, { p: [0.3, 3.1, 2.12] }),
    // steps and a flower pot
    part(box(1.2, 0.2, 0.5), 0xb0aca4, { p: [0, 0.4, 2.0] }),
    part(cyl(0.22, 0.16, 0.35, 6), 0xa0522d, { p: [1.6, 0.55, 2.0] }),
    part(ico(0.28, 0), P.leaf, { p: [1.6, 0.9, 2.0] }),
  ]);
}

function temple() {
  const saffron = 0xf08a24, stone = 0xd8d2c4;
  const parts = [
    part(box(4.6, 0.6, 4.6), 0xb8b0a0, { p: [0, 0.3, 0] }),
    part(box(4.0, 0.3, 4.0), stone, { p: [0, 0.75, 0] }),
    part(box(1.6, 0.3, 0.6), 0xb8b0a0, { p: [0, 0.15, 2.5] }),
    part(box(2.6, 1.8, 2.6), WHITE, { p: [0, 1.8, 0] }),
    part(box(1.0, 1.3, 0.1), 0x7a3a1a, { p: [0, 1.55, 1.32] }),
    part(box(2.8, 0.2, 2.8), saffron, { p: [0, 2.8, 0] }),
  ];
  // stacked shikhara
  for (let k = 0; k < 4; k++) {
    const s = 2.3 - k * 0.5;
    parts.push(part(cyl(s * 0.42, s * 0.55, 0.7, 8), k % 2 ? 0xeae4d6 : WHITE, { p: [0, 3.25 + k * 0.62, 0] }));
  }
  parts.push(part(cone(0.42, 0.9, 8), saffron, { p: [0, 5.95, 0] }));
  parts.push(part(ico(0.16, 0), P.gold, { p: [0, 6.5, 0] }));
  // flag
  parts.push(part(cyl(0.03, 0.03, 1.6, 4), P.wood, { p: [0.4, 6.4, 0] }));
  parts.push(part(box(0.6, 0.38, 0.03), saffron, { p: [0.72, 6.95, 0], r: [0, 0, -0.15] }));
  // bell and diyas
  parts.push(part(cone(0.18, 0.3, 6), P.gold, { p: [0.9, 2.3, 1.45] }));
  for (const x of [-1.6, 1.6]) parts.push(part(cyl(0.12, 0.08, 0.12, 6), 0xa0522d, { p: [x, 1.0, 1.8] }), part(cone(0.05, 0.16, 4), 0xffc040, { p: [x, 1.14, 1.8] }));
  return merge(parts);
}

/** One-cell town building. Walls are near-white so an instance colour tints them. */
function cityHouse(floors: number) {
  const h = 1.5 * floors;
  const parts = [
    part(box(1.84, h, 1.84), 0xffffff, { p: [0, h / 2, 0] }),
    part(box(1.96, 0.16, 1.96), 0xd8d4cc, { p: [0, h + 0.08, 0] }),
    part(box(0.5, 0.9, 0.06), 0x6a4a32, { p: [0.4, 0.45, 0.93] }),
  ];
  for (let f = 0; f < floors; f++) {
    const y = 0.95 + f * 1.5;
    if (f > 0) parts.push(part(box(0.45, 0.45, 0.06), 0x2a3a4a, { p: [0.4, y, 0.93] }));
    parts.push(part(box(0.45, 0.45, 0.06), 0x2a3a4a, { p: [-0.45, y, 0.93] }));
    parts.push(part(box(0.06, 0.45, 0.45), 0x2a3a4a, { p: [0.93, y, 0] }));
    parts.push(part(box(0.06, 0.45, 0.45), 0x2a3a4a, { p: [-0.93, y, 0] }));
  }
  parts.push(part(cyl(0.28, 0.28, 0.5, 7), 0x222428, { p: [-0.45, h + 0.4, -0.45] }));
  return merge(parts);
}

function pole() {
  return merge([
    part(cyl(0.07, 0.09, 4.2, 5), 0x8a8478, { p: [0, 2.1, 0] }),
    part(box(1.3, 0.08, 0.08), 0x5a5650, { p: [0, 3.9, 0] }),
    part(box(0.08, 0.16, 0.08), 0xdedad0, { p: [-0.55, 4.02, 0] }),
    part(box(0.08, 0.16, 0.08), 0xdedad0, { p: [0.55, 4.02, 0] }),
  ]);
}

function lamp() {
  return merge([
    part(cyl(0.06, 0.08, 3.2, 5), 0x4a4a50, { p: [0, 1.6, 0] }),
    part(box(0.9, 0.06, 0.08), 0x4a4a50, { p: [0.4, 3.15, 0] }),
    part(box(0.36, 0.14, 0.24), 0xfff0b0, { p: [0.8, 3.05, 0] }),
  ]);
}

function auto() {
  const yellow = 0xf2c230, green = 0x2f8a4a;
  return merge([
    part(box(1.1, 0.7, 1.8), green, { p: [0, 0.65, 0] }),
    part(box(1.15, 0.1, 1.9), yellow, { p: [0, 1.55, -0.05] }),
    part(box(1.1, 0.75, 0.08), yellow, { p: [0, 1.15, -0.9] }),
    part(box(0.08, 0.6, 0.08), 0x222222, { p: [-0.5, 1.25, 0.8] }),
    part(box(0.08, 0.6, 0.08), 0x222222, { p: [0.5, 1.25, 0.8] }),
    part(box(0.9, 0.35, 0.06), 0x9fd0e8, { p: [0, 1.25, 0.86] }),
    part(cyl(0.22, 0.22, 0.14, 8), 0x1c1a1f, { p: [0, 0.22, 0.85], r: [0, 0, Math.PI / 2] }),
    part(cyl(0.22, 0.22, 0.14, 8), 0x1c1a1f, { p: [-0.55, 0.22, -0.55], r: [0, 0, Math.PI / 2] }),
    part(cyl(0.22, 0.22, 0.14, 8), 0x1c1a1f, { p: [0.55, 0.22, -0.55], r: [0, 0, Math.PI / 2] }),
  ]);
}

function neem() {
  return merge([
    part(cyl(0.16, 0.24, 1.6, 6), 0x6b4a2a, { p: [0, 0.8, 0] }),
    part(ico(0.95, 0), 0x3f8a3a, { p: [0, 2.2, 0] }),
    part(ico(0.7, 0), 0x56a645, { p: [0.6, 2.0, 0.3] }),
    part(ico(0.65, 0), 0x357a2e, { p: [-0.55, 2.1, -0.2] }),
  ]);
}

function peepal() {
  return merge([
    part(cyl(0.3, 0.45, 2.0, 7), 0x7a6a52, { p: [0, 1.0, 0] }),
    part(cyl(0.12, 0.16, 1.0, 5), 0x7a6a52, { p: [0.4, 2.0, 0.1], r: [0, 0, -0.6] }),
    part(ico(1.4, 0), 0x4a9a3e, { p: [0, 3.0, 0], s: [1.2, 0.8, 1.2] }),
    part(ico(1.0, 0), 0x3a8434, { p: [1.0, 2.8, 0.4] }),
    part(ico(0.9, 0), 0x5cb04a, { p: [-0.9, 2.9, -0.3] }),
    // red thread and a small platform
    part(cyl(0.47, 0.47, 0.08, 7), 0xd23a2a, { p: [0, 0.9, 0] }),
    part(cyl(1.0, 1.1, 0.35, 8), 0xc8c0b0, { p: [0, 0.17, 0] }),
  ]);
}

function boat() {
  const hull = new THREE.CylinderGeometry(0.6, 0.6, 3.2, 6, 1, false, 0, Math.PI);
  hull.rotateZ(Math.PI / 2);
  hull.rotateX(Math.PI);
  return merge([
    part(hull, 0x7a5233, { s: [1, 0.55, 1], r: [0, Math.PI / 2, 0] }),
    part(box(1.0, 0.08, 0.3), 0x9a7048, { p: [0, 0.05, 0.4] }),
    part(box(1.0, 0.08, 0.3), 0x9a7048, { p: [0, 0.05, -0.5] }),
    part(cone(0.32, 0.45, 4), 0x3a6a9a, { p: [0, 0.2, 1.5], r: [Math.PI / 2, 0, 0] }),
  ]);
}

function shrine() {
  return merge([
    part(box(0.9, 0.9, 0.9), WHITE, { p: [0, 0.45, 0] }),
    part(cone(0.6, 0.7, 4), 0xf08a24, { p: [0, 1.25, 0], r: [0, Math.PI / 4, 0] }),
    part(box(0.35, 0.4, 0.05), 0x7a3a1a, { p: [0, 0.4, 0.46] }),
  ]);
}

function rat() {
  return merge([
    part(ico(0.32, 0), 0x6f6a66, { p: [0, 0.25, 0], s: [0.85, 0.7, 1.4] }),
    part(ico(0.18, 0), 0x7d7874, { p: [0, 0.3, 0.42], s: [0.9, 0.85, 1.2] }),
    part(ico(0.09, 0), 0xe8a0a8, { p: [-0.12, 0.45, 0.36] }),
    part(ico(0.09, 0), 0xe8a0a8, { p: [0.12, 0.45, 0.36] }),
    part(ico(0.04, 0), P.black, { p: [-0.07, 0.35, 0.6] }),
    part(ico(0.04, 0), P.black, { p: [0.07, 0.35, 0.6] }),
    part(ico(0.04, 0), 0xe8a0a8, { p: [0, 0.29, 0.66] }),
    part(cyl(0.03, 0.015, 0.8, 4), 0xd890a0, { p: [0, 0.2, -0.75], r: [Math.PI / 2 - 0.2, 0, 0] }),
  ]);
}

function crab() {
  const red = 0xd8522e, dark = 0xa83a1e;
  const parts = [
    part(ico(0.5, 0), red, { p: [0, 0.32, 0], s: [1.3, 0.5, 0.95] }),
    part(ico(0.07, 0), P.black, { p: [-0.16, 0.62, 0.35] }),
    part(ico(0.07, 0), P.black, { p: [0.16, 0.62, 0.35] }),
    part(cyl(0.025, 0.025, 0.25, 4), dark, { p: [-0.16, 0.5, 0.35] }),
    part(cyl(0.025, 0.025, 0.25, 4), dark, { p: [0.16, 0.5, 0.35] }),
    // claws
    part(box(0.16, 0.12, 0.4), dark, { p: [-0.55, 0.3, 0.45], r: [0, 0.5, 0] }),
    part(box(0.16, 0.12, 0.4), dark, { p: [0.55, 0.3, 0.45], r: [0, -0.5, 0] }),
    part(ico(0.2, 0), red, { p: [-0.7, 0.32, 0.72], s: [1, 0.7, 1.3] }),
    part(ico(0.2, 0), red, { p: [0.7, 0.32, 0.72], s: [1, 0.7, 1.3] }),
  ];
  for (const sx of [-1, 1]) for (const z of [-0.3, -0.05, 0.2]) parts.push(part(box(0.5, 0.05, 0.06), dark, { p: [sx * 0.65, 0.18, z], r: [0, 0, sx * -0.5] }));
  return merge(parts);
}

function crown(y: number, r: number) {
  const parts = [part(cyl(r, r * 0.9, r * 0.5, 8), P.gold, { p: [0, y, 0] })];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    parts.push(part(cone(r * 0.25, r * 0.6, 4), P.gold, { p: [Math.sin(a) * r * 0.85, y + r * 0.5, Math.cos(a) * r * 0.85] }));
  }
  parts.push(part(ico(r * 0.2, 0), 0xd23a5a, { p: [0, y + 0.05, r * 0.95] }));
  return parts;
}

function chappal() {
  return merge([
    part(box(0.36, 0.06, 0.8), 0x3a72c8, { p: [0, 0, 0] }),
    part(box(0.38, 0.03, 0.82), 0xf2f0ea, { p: [0, 0.045, 0] }),
    part(box(0.06, 0.12, 0.34), 0x3a72c8, { p: [-0.1, 0.1, 0.12], r: [0, 0.5, 0] }),
    part(box(0.06, 0.12, 0.34), 0x3a72c8, { p: [0.1, 0.1, 0.12], r: [0, -0.5, 0] }),
  ]);
}

function cracker() {
  return merge([
    part(cyl(0.14, 0.14, 0.5, 7), 0xd23a2a, {}),
    part(cyl(0.15, 0.15, 0.08, 7), P.gold, { p: [0, 0.15, 0] }),
    part(cyl(0.02, 0.02, 0.2, 3), 0x2b2b33, { p: [0, 0.34, 0] }),
  ]);
}

function chest() {
  return merge([
    part(box(1.1, 0.6, 0.75), 0x8a5a2a, { p: [0, 0.3, 0] }),
    part(box(1.14, 0.3, 0.79), 0x7a4a22, { p: [0, 0.75, 0] }),
    part(box(1.16, 0.08, 0.81), P.gold, { p: [0, 0.6, 0] }),
    part(box(0.08, 0.92, 0.81), P.gold, { p: [-0.4, 0.45, 0] }),
    part(box(0.08, 0.92, 0.81), P.gold, { p: [0.4, 0.45, 0] }),
    part(box(0.2, 0.22, 0.05), P.gold, { p: [0, 0.55, 0.41] }),
  ]);
}

function gem() {
  return merge([part(new THREE.OctahedronGeometry(0.24, 0), 0xffffff, { s: [0.8, 1.2, 0.8] })]);
}

function umbrella() {
  const g = new THREE.SphereGeometry(1.3, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2.4);
  return g;
}

export function frogKingGeo(frog: THREE.BufferGeometry) {
  return mergeWith(frog, crown(0.86, 0.26));
}
export function crabKingGeo(c: THREE.BufferGeometry) {
  return mergeWith(c, crown(0.62, 0.22));
}
export function queenGeo(m: THREE.BufferGeometry) {
  return mergeWith(m, crown(0.32, 0.12));
}
function mergeWith(base: THREE.BufferGeometry, extra: THREE.BufferGeometry[]) {
  const b = base.clone();
  b.deleteAttribute('normal');
  return merge([b, ...extra]);
}

export const models2 = {
  pucca: puccaHouse(),
  temple: temple(),
  house1: cityHouse(1),
  house2: cityHouse(2),
  house3: cityHouse(3),
  pole: pole(),
  lamp: lamp(),
  auto: auto(),
  neem: neem(),
  peepal: peepal(),
  boat: boat(),
  shrine: shrine(),
  rat: rat(),
  crab: crab(),
  chappal: chappal(),
  cracker: cracker(),
  chest: chest(),
  gem: gem(),
  umbrella: umbrella(),
};
