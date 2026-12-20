import * as THREE from 'three';
import { part, merge, ico, box, cyl } from './models';

/** The hero: a kid in a yellow raincoat, built from jointed low-poly parts so it can be animated. */

const C = {
  coat: 0xf2c230, coatDark: 0xd99a18, coatLight: 0xffd84a, skin: 0xb9784a, skinDark: 0x9a5f38, hair: 0x2a1d17,
  boot: 0xc8402f, bootDark: 0x8a2a1e, pant: 0x2e4a7a, scarf: 0xe86a2a, bag: 0x2f6a8a, bagDark: 0x234f68,
  black: 0x1c1a1f, white: 0xf4f1e6, wood: 0x7a5233, red: 0xc8402f, rubber: 0x8a3a2a,
};

function torsoGeo() {
  return merge([
    // raincoat body, flared hem
    part(cyl(0.27, 0.42, 0.78, 8), C.coat, { p: [0, 0.32, 0] }),
    part(cyl(0.43, 0.45, 0.1, 8), C.coatDark, { p: [0, -0.07, 0] }),
    // buttons and a pocket
    part(box(0.05, 0.05, 0.03), C.coatDark, { p: [0, 0.5, 0.3] }),
    part(box(0.05, 0.05, 0.03), C.coatDark, { p: [0, 0.34, 0.33] }),
    part(box(0.05, 0.05, 0.03), C.coatDark, { p: [0, 0.18, 0.37] }),
    part(box(0.18, 0.12, 0.03), C.coatDark, { p: [0.2, 0.14, 0.36], r: [0.22, 0.4, 0] }),
    // scarf
    part(cyl(0.3, 0.32, 0.13, 8), C.scarf, { p: [0, 0.72, 0] }),
    part(box(0.12, 0.32, 0.06), C.scarf, { p: [0.14, 0.55, 0.28], r: [0.25, 0, 0.15] }),
    // school bag on the back
    part(box(0.46, 0.5, 0.2), C.bag, { p: [0, 0.38, -0.36] }),
    part(box(0.4, 0.2, 0.06), C.bagDark, { p: [0, 0.26, -0.48] }),
    part(box(0.06, 0.5, 0.06), C.bagDark, { p: [-0.17, 0.48, -0.24], r: [-0.2, 0, 0] }),
    part(box(0.06, 0.5, 0.06), C.bagDark, { p: [0.17, 0.48, -0.24], r: [-0.2, 0, 0] }),
  ]);
}

function headGeo() {
  return merge([
    part(ico(0.27, 1), C.skin, { p: [0, 0.2, 0.02], s: [1, 1.05, 0.98] }),
    // hair fringe under the hood
    part(box(0.44, 0.1, 0.14), C.hair, { p: [0, 0.38, 0.17], r: [0.4, 0, 0] }),
    part(ico(0.26, 0), C.hair, { p: [0, 0.32, -0.02], s: [1, 0.7, 1] }),
    // hood
    part(new THREE.SphereGeometry(0.32, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), C.coat, { p: [0, 0.22, -0.07], r: [-0.95, 0, 0] }),
    part(new THREE.TorusGeometry(0.3, 0.04, 4, 12), C.coatDark, { p: [0, 0.3, 0.05], r: [-0.95 + Math.PI / 2, 0, 0] }),
    // face
    part(box(0.09, 0.11, 0.03), C.black, { p: [-0.1, 0.22, 0.26] }),
    part(box(0.09, 0.11, 0.03), C.black, { p: [0.1, 0.22, 0.26] }),
    part(box(0.025, 0.03, 0.02), C.white, { p: [-0.085, 0.245, 0.28] }),
    part(box(0.025, 0.03, 0.02), C.white, { p: [0.115, 0.245, 0.28] }),
    part(box(0.07, 0.04, 0.04), 0xd8806a, { p: [-0.17, 0.14, 0.22] }),
    part(box(0.07, 0.04, 0.04), 0xd8806a, { p: [0.17, 0.14, 0.22] }),
    part(box(0.1, 0.025, 0.03), 0x6a2a20, { p: [0, 0.1, 0.26] }),
    part(ico(0.04, 0), C.skinDark, { p: [0, 0.17, 0.28] }),
    // ears
    part(ico(0.05, 0), C.skin, { p: [-0.27, 0.2, 0.02] }),
    part(ico(0.05, 0), C.skin, { p: [0.27, 0.2, 0.02] }),
  ]);
}

const upperArmGeo = () => merge([
  part(cyl(0.085, 0.1, 0.34, 6), C.coat, { p: [0, -0.15, 0] }),
  part(ico(0.1, 0), C.coat, { p: [0, 0, 0] }),
]);
const foreArmGeo = (sling: boolean) => {
  const parts = [
    part(cyl(0.075, 0.085, 0.3, 6), C.coat, { p: [0, -0.14, 0] }),
    part(cyl(0.09, 0.09, 0.06, 6), C.coatLight, { p: [0, -0.28, 0] }),
    part(ico(0.075, 0), C.skin, { p: [0, -0.35, 0.01] }),
  ];
  if (sling) {
    parts.push(
      part(cyl(0.022, 0.022, 0.26, 4), C.wood, { p: [0, -0.38, 0.13], r: [Math.PI / 2, 0, 0] }),
      part(cyl(0.02, 0.02, 0.16, 4), C.wood, { p: [-0.05, -0.38, 0.3], r: [Math.PI / 2, 0, 0.5], s: [1, 1, 1] }),
      part(cyl(0.02, 0.02, 0.16, 4), C.wood, { p: [0.05, -0.38, 0.3], r: [Math.PI / 2, 0, -0.5] }),
      part(box(0.14, 0.015, 0.015), C.rubber, { p: [0, -0.38, 0.36] }),
    );
  }
  return merge(parts);
};
const thighGeo = () => merge([part(cyl(0.1, 0.09, 0.3, 6), C.pant, { p: [0, -0.15, 0] })]);
const shinGeo = () => merge([
  part(cyl(0.11, 0.1, 0.26, 6), C.boot, { p: [0, -0.13, 0] }),
  part(cyl(0.12, 0.12, 0.05, 6), C.bootDark, { p: [0, 0, 0] }),
  part(box(0.21, 0.13, 0.32), C.boot, { p: [0, -0.28, 0.05] }),
  part(box(0.22, 0.04, 0.34), C.bootDark, { p: [0, -0.34, 0.05] }),
]);

export interface Rig {
  root: THREE.Group; hips: THREE.Group; torso: THREE.Group; head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; foreL: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; kneeL: THREE.Group; kneeR: THREE.Group;
  meshes: THREE.Mesh[];
}

export function buildRig(mat: THREE.Material): Rig {
  const meshes: THREE.Mesh[] = [];
  const mk = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, mat); meshes.push(m); return m; };
  const grp = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };
  const root = grp();
  const hips = grp(0, 0.66, 0);
  root.add(hips);
  const torso = grp(0, 0.02, 0);
  hips.add(torso);
  torso.add(mk(torsoGeo()));
  const head = grp(0, 0.78, 0.02);
  const hm = mk(headGeo());
  hm.scale.setScalar(1.22);
  head.add(hm);
  torso.add(head);
  const armL = grp(-0.33, 0.62, 0); const armR = grp(0.33, 0.62, 0);
  armL.add(mk(upperArmGeo())); armR.add(mk(upperArmGeo()));
  const foreL = grp(0, -0.3, 0); const foreR = grp(0, -0.3, 0);
  foreL.add(mk(foreArmGeo(false))); foreR.add(mk(foreArmGeo(true)));
  armL.add(foreL); armR.add(foreR);
  armL.rotation.z = 0.25; armR.rotation.z = -0.25;
  torso.add(armL, armR);
  const legL = grp(-0.14, 0, 0); const legR = grp(0.14, 0, 0);
  legL.add(mk(thighGeo())); legR.add(mk(thighGeo()));
  const kneeL = grp(0, -0.3, 0); const kneeR = grp(0, -0.3, 0);
  kneeL.add(mk(shinGeo())); kneeR.add(mk(shinGeo()));
  legL.add(kneeL); legR.add(kneeR);
  hips.add(legL, legR);
  return { root, hips, torso, head, armL, armR, foreL, foreR, legL, legR, kneeL, kneeR, meshes };
}

export interface PoseIn {
  t: number; walk: number; moving: boolean; speed: number;
  shoot: number; hurt: number; bag: number; dash: number; win: number; lose: number; inWater: number;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Procedural animation: walk cycle, idle breathing, slingshot pull, flinch, crouch for sandbags, dash, win and lose. */
export function pose(r: Rig, p: PoseIn): void {
  const s = Math.sin(p.walk), c = Math.cos(p.walk);
  const mv = p.moving ? 1 : 0;
  const amp = Math.min(1, p.speed / 5.4) * mv;
  // legs
  r.legL.rotation.x = s * 0.75 * amp;
  r.legR.rotation.x = -s * 0.75 * amp;
  r.kneeL.rotation.x = Math.max(0, -s) * 0.9 * amp + 0.05;
  r.kneeR.rotation.x = Math.max(0, s) * 0.9 * amp + 0.05;
  // hips bob and sway
  const breathe = Math.sin(p.t * 2.2) * 0.012;
  r.hips.position.y = 0.66 + Math.abs(c) * 0.06 * amp - 0.03 * amp + breathe;
  r.hips.rotation.z = s * 0.05 * amp;
  r.torso.rotation.y = -s * 0.12 * amp;
  r.torso.rotation.x = 0.12 * amp + p.dash * 0.5 - p.hurt * 0.35;
  r.torso.scale.set(1, 1 + breathe, 1);
  // arms swing opposite the legs
  let aLx = -s * 0.6 * amp, aRx = s * 0.6 * amp;
  let aLz = 0.25 + (1 - mv) * Math.sin(p.t * 2.2) * 0.03, aRz = -0.25;
  let fLx = -0.3 * amp - 0.1, fRx = -0.3 * amp - 0.1;
  // slingshot pull: right arm forward, left arm draws back
  if (p.shoot > 0) {
    const k = Math.sin(Math.min(1, p.shoot) * Math.PI);
    aRx = lerp(aRx, -1.45, k); fRx = lerp(fRx, -0.1, k); aRz = lerp(aRz, -0.05, k);
    aLx = lerp(aLx, -1.2, k); fLx = lerp(fLx, -1.6, k); aLz = lerp(aLz, -0.25, k);
  }
  // crouch to drop a sandbag
  if (p.bag > 0) {
    const k = Math.sin(Math.min(1, p.bag) * Math.PI);
    r.hips.position.y -= 0.2 * k;
    r.torso.rotation.x += 0.5 * k;
    aLx = lerp(aLx, -1.1, k); aRx = lerp(aRx, -1.1, k);
    r.legL.rotation.x -= 0.5 * k; r.legR.rotation.x -= 0.5 * k;
    r.kneeL.rotation.x += 0.9 * k; r.kneeR.rotation.x += 0.9 * k;
  }
  if (p.dash > 0) { aLx = 0.9; aRx = 0.9; fLx = -0.2; fRx = -0.2; }
  if (p.hurt > 0) { aLz += 0.5 * p.hurt; aRz -= 0.5 * p.hurt; }
  // win: jump and wave
  if (p.win > 0) {
    const j = Math.abs(Math.sin(p.t * 6));
    r.hips.position.y = 0.66 + j * 0.35;
    aLx = -2.6 + Math.sin(p.t * 10) * 0.3; aRx = -2.6 - Math.sin(p.t * 10) * 0.3;
    aLz = 0.4; aRz = -0.4; fLx = -0.2; fRx = -0.2;
    r.torso.rotation.x = 0;
  }
  r.armL.rotation.set(aLx, 0, aLz);
  r.armR.rotation.set(aRx, 0, aRz);
  r.foreL.rotation.x = fLx; r.foreR.rotation.x = fRx;
  // head looks around a little when idle
  r.head.rotation.y = (1 - mv) * Math.sin(p.t * 0.7) * 0.35;
  r.head.rotation.x = -p.hurt * 0.4 + p.dash * -0.3;
  // lose: topple over
  r.root.rotation.z = p.lose > 0 ? -Math.min(1, p.lose * 2) * 1.45 : 0;
  r.root.position.y = p.lose > 0 ? Math.min(1, p.lose * 2) * 0.35 : 0;
  // wading: sink a little
  r.root.position.y -= p.inWater * 0.25;
}


/** Repaints a rig for another hero: swaps the raincoat and scarf colours in place. */
export function paintRig(r: Rig, from: { coat: number; coatDark: number; scarf: number }, to: { coat: number; coatDark: number; scarf: number }): void {
  const pairs: [THREE.Color, THREE.Color][] = [
    [new THREE.Color(from.coat), new THREE.Color(to.coat)],
    [new THREE.Color(from.coatDark), new THREE.Color(to.coatDark)],
    [new THREE.Color(from.scarf), new THREE.Color(to.scarf)],
  ];
  for (const m of r.meshes) {
    const col = m.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < col.count; i++) {
      const cr = col.getX(i), cg = col.getY(i), cb = col.getZ(i);
      for (const [a, b] of pairs) {
        if (Math.abs(cr - a.r) < 0.004 && Math.abs(cg - a.g) < 0.004 && Math.abs(cb - a.b) < 0.004) { col.setXYZ(i, b.r, b.g, b.b); break; }
      }
    }
    col.needsUpdate = true;
  }
}
export const RIG_BASE = { coat: C.coat, coatDark: C.coatDark, scarf: C.scarf };
