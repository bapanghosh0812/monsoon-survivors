import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cloudy, swaying } from './fx';

type V3 = [number, number, number];
interface PartOpts { p?: V3; r?: V3; s?: V3 }

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/** A coloured, transformed, non-indexed piece of a model. */
export function part(geo: THREE.BufferGeometry, color: number, o: PartOpts = {}): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const p = o.p ?? [0, 0, 0], r = o.r ?? [0, 0, 0], s = o.s ?? [1, 1, 1];
  _e.set(r[0], r[1], r[2]);
  _q.setFromEuler(_e);
  _m.compose(new THREE.Vector3(...p), _q, new THREE.Vector3(...s));
  g.applyMatrix4(_m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export const ico = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (t: number, b: number, h: number, seg = 6) => new THREE.CylinderGeometry(t, b, h, seg);
export const cone = (r: number, h: number, seg = 5) => new THREE.ConeGeometry(r, h, seg);

// Palette
export const P = {
  coat: 0xf2c230, coatDark: 0xd9a21f, skin: 0xb9784a, hair: 0x2a1d17, boot: 0xc8402f, pant: 0x2e4a7a,
  scarf: 0xe86a2a, frog: 0x5fae3b, frogDark: 0x3f8a2a, belly: 0xd5e68a, eyeW: 0xf4f1e6, black: 0x1c1a1f,
  mosq: 0x3a3340, mosqBelly: 0x9a2f3a, wood: 0x7a5233, thatch: 0xd0a64e, thatchDark: 0xb08a3a,
  wallMud: 0xc79763, wallBand: 0xeee3cf, door: 0x5a3a22, leaf: 0x3f8f3a, leafLight: 0x5aae45,
  sand: 0xcaa56a, sandDark: 0xb38f55, rock: 0x8a8a82, gold: 0xf5c542, racket: 0xc9e03a, handle: 0x2b2b33,
  pebble: 0x9a958c, red: 0xd94a3a,
};

function buildPlayerBody() {
  return merge([
    part(cyl(0.3, 0.46, 0.9, 8), P.coat, { p: [0, 0.78, 0] }),
    part(box(0.5, 0.06, 0.05), P.coatDark, { p: [0, 0.6, 0.38], r: [0.2, 0, 0] }),
    part(cyl(0.34, 0.36, 0.16, 8), P.scarf, { p: [0, 1.2, 0] }),
    part(ico(0.3, 1), P.skin, { p: [0, 1.48, 0.02] }),
    part(new THREE.SphereGeometry(0.36, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), P.coat, { p: [0, 1.5, -0.04], r: [-0.35, 0, 0] }),
    part(box(0.07, 0.09, 0.04), P.black, { p: [-0.11, 1.5, 0.29] }),
    part(box(0.07, 0.09, 0.04), P.black, { p: [0.11, 1.5, 0.29] }),
    part(box(0.12, 0.03, 0.03), P.red, { p: [0, 1.38, 0.3] }),
    // sleeves / arms
    part(cyl(0.09, 0.11, 0.55, 5), P.coat, { p: [-0.38, 0.9, 0], r: [0, 0, 0.35] }),
    part(cyl(0.09, 0.11, 0.55, 5), P.coat, { p: [0.38, 0.9, 0], r: [0, 0, -0.35] }),
    part(ico(0.08), P.skin, { p: [-0.48, 0.64, 0] }),
    part(ico(0.08), P.skin, { p: [0.48, 0.64, 0] }),
    // slingshot in right hand
    part(cyl(0.025, 0.025, 0.35, 4), P.wood, { p: [0.5, 0.75, 0.1] }),
    part(cyl(0.02, 0.02, 0.18, 4), P.wood, { p: [0.45, 0.95, 0.1], r: [0, 0, 0.5] }),
    part(cyl(0.02, 0.02, 0.18, 4), P.wood, { p: [0.55, 0.95, 0.1], r: [0, 0, -0.5] }),
  ]);
}

function buildPlayerLeg() {
  return merge([
    part(cyl(0.09, 0.09, 0.35, 5), P.pant, { p: [0, -0.18, 0] }),
    part(box(0.2, 0.22, 0.3), P.boot, { p: [0, -0.38, 0.04] }),
  ]);
}

function buildFrog() {
  const spot = 0x4a8f2e;
  return merge([
    part(ico(0.55, 1), P.frog, { p: [0, 0.38, 0], s: [1, 0.64, 1.12] }),
    part(ico(0.44, 1), P.belly, { p: [0, 0.25, 0.14], s: [0.9, 0.48, 0.98] }),
    // bulging eyes
    part(ico(0.19, 1), P.frog, { p: [-0.25, 0.66, 0.3] }),
    part(ico(0.19, 1), P.frog, { p: [0.25, 0.66, 0.3] }),
    part(ico(0.15, 1), 0xf0d040, { p: [-0.27, 0.71, 0.38] }),
    part(ico(0.15, 1), 0xf0d040, { p: [0.27, 0.71, 0.38] }),
    part(box(0.05, 0.16, 0.04), P.black, { p: [-0.29, 0.72, 0.52] }),
    part(box(0.05, 0.16, 0.04), P.black, { p: [0.29, 0.72, 0.52] }),
    // wide mouth
    part(box(0.5, 0.04, 0.05), 0x2f5a1e, { p: [0, 0.4, 0.6], r: [0.3, 0, 0] }),
    // back spots
    part(ico(0.1, 0), spot, { p: [-0.15, 0.62, -0.1], s: [1, 0.4, 1] }),
    part(ico(0.13, 0), spot, { p: [0.18, 0.6, -0.28], s: [1, 0.4, 1] }),
    part(ico(0.08, 0), spot, { p: [0.05, 0.64, 0.08], s: [1, 0.4, 1] }),
    // big folded back legs with webbed feet
    part(ico(0.24, 0), P.frogDark, { p: [-0.48, 0.2, -0.22], s: [0.9, 0.8, 1.5] }),
    part(ico(0.24, 0), P.frogDark, { p: [0.48, 0.2, -0.22], s: [0.9, 0.8, 1.5] }),
    part(box(0.26, 0.04, 0.22), P.frogDark, { p: [-0.56, 0.03, 0.08], r: [0, 0.3, 0] }),
    part(box(0.26, 0.04, 0.22), P.frogDark, { p: [0.56, 0.03, 0.08], r: [0, -0.3, 0] }),
    // front legs
    part(cyl(0.06, 0.05, 0.28, 5), P.frogDark, { p: [-0.3, 0.13, 0.42], r: [0.2, 0, 0.15] }),
    part(cyl(0.06, 0.05, 0.28, 5), P.frogDark, { p: [0.3, 0.13, 0.42], r: [0.2, 0, -0.15] }),
    part(box(0.16, 0.03, 0.12), P.frogDark, { p: [-0.33, 0.01, 0.48] }),
    part(box(0.16, 0.03, 0.12), P.frogDark, { p: [0.33, 0.01, 0.48] }),
  ]);
}

function buildMosquito() {
  // an Aedes "dengue" mosquito: black body with white stripes on legs and belly
  const legs: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const z of [-0.08, 0.05, 0.18]) {
      for (let k = 0; k < 3; k++) {
        const y = -0.06 - k * 0.13, x = sx * (0.1 + k * 0.08);
        legs.push(part(box(0.025, 0.14, 0.025), k % 2 ? 0xf2f2f2 : P.black, { p: [x, y, z], r: [0, 0, sx * 0.55] }));
      }
    }
  }
  const belly: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    belly.push(part(cyl(0.16 - k * 0.025, 0.16 - k * 0.025, 0.1, 6), k % 2 ? 0xf2f2f2 : P.mosq, { p: [0, 0.02 - k * 0.01, -0.2 - k * 0.11], r: [Math.PI / 2, 0, 0] }));
  }
  return merge([
    part(ico(0.2, 0), P.mosqBelly, { p: [0, 0.0, -0.3], s: [0.75, 0.7, 1.6] }),
    ...belly,
    part(ico(0.19, 1), P.mosq, { p: [0, 0.07, 0.06] }),
    part(box(0.05, 0.03, 0.2), 0xf2f2f2, { p: [0, 0.25, 0.04] }),
    part(ico(0.13, 1), P.mosq, { p: [0, 0.1, 0.3] }),
    part(ico(0.07, 1), P.red, { p: [-0.09, 0.15, 0.36] }),
    part(ico(0.07, 1), P.red, { p: [0.09, 0.15, 0.36] }),
    part(cone(0.03, 0.55, 4), P.black, { p: [0, 0.02, 0.64], r: [Math.PI / 2 + 0.25, 0, 0] }),
    part(box(0.015, 0.015, 0.25), 0x5a5a60, { p: [-0.05, 0.16, 0.5], r: [-0.4, 0.3, 0] }),
    part(box(0.015, 0.015, 0.25), 0x5a5a60, { p: [0.05, 0.16, 0.5], r: [-0.4, -0.3, 0] }),
    ...legs,
  ]);
}

function buildWing(side: number) {
  const g = new THREE.BoxGeometry(0.62, 0.015, 0.24);
  g.translate(side * 0.31, 0, 0);
  g.rotateY(side * -0.35);
  return g;
}

function buildHut() {
  const parts: THREE.BufferGeometry[] = [
    part(box(4.6, 0.3, 4.2), P.sandDark, { p: [0, 0.15, 0] }),
    part(box(3.6, 1.7, 3.2), P.wallMud, { p: [0, 1.15, 0] }),
    part(box(3.64, 0.35, 3.24), P.wallBand, { p: [0, 0.47, 0] }),
    part(box(0.8, 1.25, 0.1), P.door, { p: [0, 0.93, 1.62] }),
    part(box(0.55, 0.45, 0.1), P.door, { p: [-1.1, 1.3, 1.62] }),
    part(box(0.1, 0.45, 0.55), P.door, { p: [1.82, 1.3, 0.2] }),
    part(cone(3.25, 2.1, 4), P.thatch, { p: [0, 3.05, 0], r: [0, Math.PI / 4, 0], s: [1.05, 1, 0.95] }),
    part(cone(3.3, 0.3, 4), P.thatchDark, { p: [0, 2.12, 0], r: [0, Math.PI / 4, 0], s: [1.08, 1, 0.98] }),
    // posts of the verandah
    part(cyl(0.08, 0.08, 1.9, 5), P.wood, { p: [-1.9, 1.1, 2.05] }),
    part(cyl(0.08, 0.08, 1.9, 5), P.wood, { p: [1.9, 1.1, 2.05] }),
    // tulsi pot
    part(box(0.45, 0.55, 0.45), P.wallBand, { p: [1.3, 0.55, 2.6] }),
    part(ico(0.32, 0), P.leaf, { p: [1.3, 1.05, 2.6] }),
    // clay pots
    part(ico(0.25, 1), 0xa0522d, { p: [-1.5, 0.5, 2.5], s: [1, 0.85, 1] }),
    part(ico(0.2, 1), 0xa0522d, { p: [-1.05, 0.45, 2.7], s: [1, 0.85, 1] }),
  ];
  return merge(parts);
}

function buildSandbags() {
  const parts: THREE.BufferGeometry[] = [];
  const tones = [P.sand, P.sandDark, 0xd4b27a, 0xbf9a60];
  let k = 0;
  for (const z of [-0.5, 0.5]) {
    for (const x of [-0.55, 0.55]) {
      parts.push(part(ico(0.5, 0), tones[k++ % 4], { p: [x, 0.22, z], s: [1.12, 0.48, 0.92] }));
    }
  }
  parts.push(part(ico(0.5, 0), tones[1], { p: [0, 0.6, -0.25], s: [1.1, 0.45, 0.9], r: [0, 0.3, 0] }));
  parts.push(part(ico(0.5, 0), tones[2], { p: [0.1, 0.62, 0.42], s: [1.1, 0.45, 0.9], r: [0, -0.4, 0] }));
  return merge(parts);
}

function buildPalm() {
  const parts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 4; s++) {
    parts.push(part(cyl(0.14 - s * 0.015, 0.17 - s * 0.015, 0.8, 5), s % 2 ? P.wood : 0x8a6240, { p: [s * 0.06, 0.4 + s * 0.78, 0], r: [0, 0, -0.06] }));
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    parts.push(part(box(0.35, 0.05, 1.7), k % 2 ? P.leaf : P.leafLight, {
      p: [0.24 + Math.sin(a) * 0.7, 3.2, Math.cos(a) * 0.7], r: [0.45, a, 0],
    }));
  }
  parts.push(part(ico(0.13, 0), 0x6b4a2a, { p: [0.3, 3.05, 0.1] }));
  parts.push(part(ico(0.13, 0), 0x6b4a2a, { p: [0.15, 3.0, -0.12] }));
  return merge(parts);
}

function buildBanana() {
  const parts: THREE.BufferGeometry[] = [part(cyl(0.16, 0.22, 1.6, 6), 0x6f8f3a, { p: [0, 0.8, 0] })];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    parts.push(part(box(0.55, 0.04, 1.4), k % 2 ? P.leafLight : P.leaf, { p: [Math.sin(a) * 0.55, 1.8, Math.cos(a) * 0.55], r: [0.6, a, 0] }));
  }
  return merge(parts);
}

function buildBush() {
  return merge([
    part(ico(0.55, 0), P.leaf, { p: [0, 0.35, 0], s: [1, 0.8, 1] }),
    part(ico(0.4, 0), P.leafLight, { p: [0.4, 0.3, 0.2] }),
    part(ico(0.35, 0), 0x356f2c, { p: [-0.35, 0.25, -0.15] }),
  ]);
}

function buildRock() {
  return merge([
    part(ico(0.45, 0), P.rock, { p: [0, 0.2, 0], s: [1.2, 0.7, 1] }),
    part(ico(0.25, 0), 0x77776f, { p: [0.45, 0.12, 0.2] }),
  ]);
}

function buildReeds() {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a = k * 1.9;
    parts.push(part(box(0.06, 1.2 + (k % 3) * 0.25, 0.06), k % 2 ? 0x7a9a3a : 0x5a7a2a, {
      p: [Math.sin(a) * 0.25, 0.6, Math.cos(a) * 0.25], r: [Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2],
    }));
  }
  return merge(parts);
}

function buildRacket() {
  return merge([
    part(cyl(0.05, 0.05, 0.55, 5), P.handle, { p: [0, 0, 0.55], r: [Math.PI / 2, 0, 0] }),
    part(new THREE.TorusGeometry(0.42, 0.06, 4, 12), P.racket, { p: [0, 0, -0.1], r: [Math.PI / 2, 0, 0], s: [1, 1.25, 1] }),
    part(new THREE.CircleGeometry(0.4, 12), 0x9fe8ff, { p: [0, 0.01, -0.1], r: [-Math.PI / 2, 0, 0], s: [1, 1.25, 1] }),
  ]);
}

function buildCoin() {
  return merge([
    part(cyl(0.22, 0.22, 0.07, 8), P.gold, { r: [Math.PI / 2, 0, 0] }),
    part(cyl(0.12, 0.12, 0.09, 8), 0xffe28a, { r: [Math.PI / 2, 0, 0] }),
  ]);
}

function buildBagPickup() {
  return merge([
    part(ico(0.5, 0), P.sand, { p: [0, 0.3, 0], s: [1.1, 0.6, 0.85] }),
    part(cyl(0.12, 0.16, 0.18, 5), P.sandDark, { p: [0.55, 0.32, 0], r: [0, 0, Math.PI / 2] }),
    part(box(0.1, 0.12, 0.6), 0x7a5a30, { p: [0.4, 0.32, 0] }),
  ]);
}

function buildSmokeRing() {
  const g = new THREE.RingGeometry(0.88, 1, 28, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}

export const models = {
  matFlat: cloudy(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
  matSway: swaying(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
  playerBody: buildPlayerBody(),
  playerLeg: buildPlayerLeg(),
  frog: buildFrog(),
  mosquito: buildMosquito(),
  wingL: buildWing(-1),
  wingR: buildWing(1),
  hut: buildHut(),
  sandbags: buildSandbags(),
  palm: buildPalm(),
  banana: buildBanana(),
  bush: buildBush(),
  rock: buildRock(),
  reeds: buildReeds(),
  racket: buildRacket(),
  coin: buildCoin(),
  bag: buildBagPickup(),
  pebble: ico(0.15, 0),
  ring: buildSmokeRing(),
  shadow: new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2),
  bit: new THREE.BoxGeometry(0.16, 0.16, 0.16),
};
