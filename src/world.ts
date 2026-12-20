import * as THREE from 'three';
import { models } from './models';
import { models2 } from './models2';
import { MapDef } from './maps';
import { wavy } from './fx';

/** Grid: N x N cells, each CS world units wide. World spans [-HALF, HALF] on x and z. */
export const N = 40;
export const CS = 2;
export const HALF = (N * CS) / 2;
/** World units of height per unit of elevation. */
export const HS = 2.4;

const MAX_WALLS = 900;

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function vnoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  corner = new Float32Array((N + 1) * (N + 1));
  elev = new Float32Array(N * N);
  lowH = new Float32Array(N * N);
  wall = new Uint8Array(N * N);
  ghar = new Uint8Array(N * N);
  solid = new Uint8Array(N * N);
  road = new Uint8Array(N * N);
  stone = new Uint8Array(N * N);
  wet = new Float32Array(N * N);
  target = new Uint8Array(N * N);
  wallCount = 0;
  level = 0.05;
  floodedFrac = 0;
  dryFrac = 1;

  group = new THREE.Group();
  private waterMesh: THREE.InstancedMesh;
  private wallMesh: THREE.InstancedMesh;
  private queue = new Int32Array(N * N);
  private waterTimer = 0;
  private tmpM = new THREE.Matrix4();
  private tmpC = new THREE.Color();
  private outerWater: THREE.Mesh[] = [];
  private waterTime = 0;
  private boats: { m: THREE.Object3D; c: number; x: number; z: number; ph: number }[] = [];
  private deepC: THREE.Color;
  private shallowC: THREE.Color;

  constructor(public map: MapDef) {
    const seed = map.seed;
    this.deepC = new THREE.Color(map.deep);
    this.shallowC = new THREE.Color(map.shallow);
    this.buildElevation(seed);
    this.group.add(this.buildTerrain(seed));
    this.group.add(this.buildDecor(seed));

    const gharGeo = map.id === 'shehar' ? models2.pucca : map.id === 'ghaat' ? models2.temple : models.hut;
    const hut = new THREE.Mesh(gharGeo, models.matFlat);
    hut.castShadow = true; hut.receiveShadow = true;
    hut.position.set(0, this.cornerH(N / 2, N / 2), 0);
    this.group.add(hut);

    const waterMat = wavy(new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true, shininess: 70, specular: 0x6a8aa0, transparent: true, opacity: 0.9 }));
    const wg = new THREE.BoxGeometry(CS * 1.002, 4, CS * 1.002, 2, 1, 2);
    wg.translate(0, -2, 0);
    this.waterMesh = new THREE.InstancedMesh(wg, waterMat, N * N);
    this.waterMesh.frustumCulled = false;
    this.waterMesh.count = 0;
    this.waterMesh.receiveShadow = true;
    this.waterMesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.group.add(this.waterMesh);

    // Open water around the map edges
    const om = wavy(new THREE.MeshPhongMaterial({ color: map.outer, flatShading: true, shininess: 60, specular: 0x5a7a90 }));
    const big = 400;
    const quads: [number, number, number, number][] = [
      [0, -HALF - big / 2, big * 2, big],
      [0, HALF + big / 2, big * 2, big],
      [-HALF - big / 2, 0, big, N * CS],
      [HALF + big / 2, 0, big, N * CS],
    ];
    for (const [x, z, w, d] of quads) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, Math.max(4, Math.round(w / 9)), Math.max(4, Math.round(d / 9))).rotateX(-Math.PI / 2), om);
      m.position.set(x, 0, z);
      this.group.add(m);
      this.outerWater.push(m);
    }

    this.wallMesh = new THREE.InstancedMesh(models.sandbags, models.matFlat, MAX_WALLS);
    this.wallMesh.frustumCulled = false;
    this.wallMesh.count = 0;
    this.wallMesh.castShadow = true; this.wallMesh.receiveShadow = true;
    this.group.add(this.wallMesh);

    this.updateFlood(0);
    this.updateWater(1, true);
  }

  dispose(): void {
    this.group.traverse(o => {
      const m = o as THREE.Mesh;
      if (m instanceof THREE.InstancedMesh) m.dispose();
      if (m.geometry && !Object.values(models).includes(m.geometry as never) && !Object.values(models2).includes(m.geometry as never)) m.geometry.dispose();
    });
  }

  reset(): void {
    this.wall.fill(0);
    this.wallCount = 0;
    this.wallMesh.count = 0;
    this.wet.fill(0);
    this.level = 0.05;
    this.updateFlood(0);
    this.updateWater(0, true);
  }

  private buildElevation(seed: number) {
    const C = N / 2;
    const id = this.map.id;
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const dx = (i - C) / C, dz = (j - C) / C;
        const d = Math.sqrt(dx * dx + dz * dz);
        let e: number;
        if (id === 'shehar') {
          e = 1.24 - 0.7 * Math.pow(d, 1.7);
          e += (vnoise(i * 0.15, j * 0.15, seed) - 0.5) * 0.26;
        } else if (id === 'ghaat') {
          const z01 = j / N;
          const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
          e = -0.35 + 1.62 * ss(0.06, 0.52, z01);
          e -= 0.55 * ss(0.72, 1.0, z01);
          e -= 0.5 * ss(0.62, 1.0, Math.abs(dx));
          e += (vnoise(i * 0.17, j * 0.17, seed) - 0.5) * 0.22;
          // the ghat: stone steps down to the river
          if (z01 > 0.2 && z01 < 0.44 && Math.abs(dx) < 0.55) e = Math.round(e / 0.14) * 0.14;
          // a creek on the west side
          const cx = -0.55 + 0.12 * Math.sin(z01 * 6 + seed);
          const cd = (dx - cx) * C;
          e -= 0.45 * Math.exp(-(cd * cd) / 3) * ss(0.2, 0.5, z01) * (1 - ss(0.7, 0.9, z01));
        } else {
          e = 1.22 - 0.78 * Math.pow(d, 1.6);
          e += (vnoise(i * 0.18, j * 0.18, seed) - 0.5) * 0.36;
          e += (vnoise(i * 0.45, j * 0.45, seed + 7) - 0.5) * 0.12;
          // A nala (stream bed) curving around the village
          const ang = Math.atan2(dz, dx);
          const ringR = 0.52 + 0.08 * Math.sin(ang * 3 + seed);
          const nd = (d - ringR) * C;
          const cut = Math.exp(-(nd * nd) / (2 * 1.3 * 1.3));
          const gap = 0.5 + 0.5 * Math.sin(ang * 2 + seed * 0.7);
          e -= 0.42 * cut * (0.35 + 0.65 * gap);
        }
        this.corner[j * (N + 1) + i] = e;
      }
    }
    if (id === 'shehar') {
      // roads every 8 cells sit a little lower, so water runs along them first
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (i % 8 === 0 || j % 8 === 0) this.road[j * N + i] = 1;
      }
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const onRoad = (i % 8 === 0 || i % 8 === 1) || (j % 8 === 0 || j % 8 === 1);
        if (onRoad) this.corner[j * (N + 1) + i] -= 0.16;
      }
    }
    // Flatten the courtyard around the home
    for (let j = C - 2; j <= C + 2; j++) {
      for (let i = C - 2; i <= C + 2; i++) {
        this.corner[j * (N + 1) + i] = 0.9;
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const a = this.corner[j * (N + 1) + i], b = this.corner[j * (N + 1) + i + 1];
        const c = this.corner[(j + 1) * (N + 1) + i], d = this.corner[(j + 1) * (N + 1) + i + 1];
        this.elev[j * N + i] = (a + b + c + d) / 4;
        this.lowH[j * N + i] = Math.min(a, b, c, d) * HS;
        if (id === 'ghaat') {
          const z01 = (j + 0.5) / N, dx = (i + 0.5 - C) / C;
          if (z01 > 0.2 && z01 < 0.44 && Math.abs(dx) < 0.55) this.stone[j * N + i] = 1;
        }
      }
    }
    for (const j of [C - 1, C]) for (const i of [C - 1, C]) { this.ghar[j * N + i] = 1; this.road[j * N + i] = 0; }
    if (id === 'shehar') {
      // town buildings: solid blocks between roads
      const r = rng(seed * 13 + 1);
      for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
        const c = j * N + i;
        if (this.road[c] || Math.hypot(i - C + 0.5, j - C + 0.5) < 4.2) continue;
        const bi = i % 8, bj = j % 8;
        const edge = bi === 1 || bi === 7 || bj === 1 || bj === 7;
        if (edge && r() < 0.42) this.solid[c] = 1;
      }
    }
  }

  cornerH(i: number, j: number): number {
    return this.corner[j * (N + 1) + i] * HS;
  }

  /** Terrain height at world position (bilinear on cell corners). */
  heightAt(x: number, z: number): number {
    const fx = Math.min(N - 0.0001, Math.max(0, (x + HALF) / CS));
    const fz = Math.min(N - 0.0001, Math.max(0, (z + HALF) / CS));
    const i = Math.floor(fx), j = Math.floor(fz);
    const u = fx - i, v = fz - j;
    const a = this.corner[j * (N + 1) + i], b = this.corner[j * (N + 1) + i + 1];
    const c = this.corner[(j + 1) * (N + 1) + i], d = this.corner[(j + 1) * (N + 1) + i + 1];
    return (a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v) * HS;
  }

  cellOf(x: number, z: number): number {
    const i = Math.floor((x + HALF) / CS), j = Math.floor((z + HALF) / CS);
    if (i < 0 || j < 0 || i >= N || j >= N) return -1;
    return j * N + i;
  }

  cellCenter(c: number): [number, number] {
    return [(c % N) * CS - HALF + CS / 2, Math.floor(c / N) * CS - HALF + CS / 2];
  }

  /** Height of the water top at a cell (0 if dry). */
  waterTop(c: number): number {
    if (c < 0) return this.level * HS;
    const w = this.wet[c];
    if (w <= 0.001) return -99;
    const lh = this.lowH[c];
    return lh + (this.level * HS - lh) * w;
  }

  /** Standing surface: terrain or water top, whichever is higher. */
  surfaceAt(x: number, z: number): number {
    return Math.max(this.heightAt(x, z), this.waterTop(this.cellOf(x, z)));
  }

  /** Water depth at a position (0 if dry). */
  depthAt(x: number, z: number): number {
    const c = this.cellOf(x, z);
    const top = this.waterTop(c);
    return Math.max(0, top - this.heightAt(x, z));
  }

  blocked(x: number, z: number): boolean {
    const c = this.cellOf(x, z);
    return c >= 0 && (this.wall[c] === 1 || this.ghar[c] === 1 || this.solid[c] === 1);
  }

  /** Solid for walkers: home and buildings (walls block pests, not the player). */
  hard(c: number): boolean {
    return c >= 0 && (this.ghar[c] === 1 || this.solid[c] === 1);
  }

  placeWall(c: number): boolean {
    if (c < 0 || this.wall[c] || this.ghar[c] || this.solid[c] || this.wallCount >= MAX_WALLS) return false;
    this.wall[c] = 1;
    const [x, z] = this.cellCenter(c);
    const y = this.heightAt(x, z);
    const rot = ((c * 7919) % 4) * (Math.PI / 2);
    this.tmpM.makeRotationY(rot);
    this.tmpM.setPosition(x, Math.max(y, this.lowH[c]) - 0.05, z);
    this.wallMesh.setMatrixAt(this.wallCount, this.tmpM);
    this.wallCount++;
    this.wallMesh.count = this.wallCount;
    this.wallMesh.instanceMatrix.needsUpdate = true;
    return true;
  }

  /** Recompute which cells the sea can reach, then ease each cell's wetness toward it. */
  updateFlood(dt: number) {
    const lvl = this.level;
    const t = this.target, q = this.queue;
    t.fill(0);
    let qh = 0, qt = 0;
    const tryPush = (c: number) => {
      if (t[c] || this.wall[c] || this.ghar[c] || this.solid[c] || this.elev[c] >= lvl) return;
      t[c] = 1;
      q[qt++] = c;
    };
    for (let k = 0; k < N; k++) {
      tryPush(k);
      tryPush((N - 1) * N + k);
      tryPush(k * N);
      tryPush(k * N + N - 1);
    }
    while (qh < qt) {
      const c = q[qh++];
      const i = c % N, j = (c / N) | 0;
      if (i > 0) tryPush(c - 1);
      if (i < N - 1) tryPush(c + 1);
      if (j > 0) tryPush(c - N);
      if (j < N - 1) tryPush(c + N);
    }
    let flooded = 0, dry = 0;
    for (let c = 0; c < N * N; c++) {
      const w = this.wet[c];
      if (t[c]) this.wet[c] = Math.min(1, w + dt * 0.55);
      else if (w > 0) this.wet[c] = Math.max(0, w - dt * 0.4);
      if (this.wet[c] > 0.5) flooded++;
      else if (!this.wall[c] && !this.solid[c]) dry++;
    }
    this.floodedFrac = flooded / (N * N);
    this.dryFrac = dry / (N * N);
  }

  /** Is any cell next to the hut under water? */
  gharWet(): number {
    const C = N / 2;
    let m = 0;
    for (let j = C - 2; j <= C + 1; j++) {
      for (let i = C - 2; i <= C + 1; i++) {
        const c = j * N + i;
        if (!this.ghar[c]) m = Math.max(m, this.wet[c]);
      }
    }
    return m;
  }

  updateWater(dt: number, force = false) {
    this.waterTime += dt;
    this.waterTimer -= dt;
    const lh = this.level * HS;
    for (const m of this.outerWater) m.position.y = lh;
    for (const b of this.boats) {
      const top = this.wet[b.c] > 0.3 ? this.waterTop(b.c) : this.heightAt(b.x, b.z);
      b.m.position.y = top - 0.05 + Math.sin(this.waterTime * 1.6 + b.ph) * 0.06;
      b.m.rotation.z = Math.sin(this.waterTime * 1.2 + b.ph) * 0.05;
    }
    if (this.waterTimer > 0 && !force) return;
    this.waterTimer = 0.1;
    let n = 0;
    const deep = this.deepC, shallow = this.shallowC;
    const tt = this.waterTime;
    for (let c = 0; c < N * N; c++) {
      const w = this.wet[c];
      if (w <= 0.01) continue;
      const top = this.waterTop(c);
      const [x, z] = this.cellCenter(c);
      this.tmpM.makeTranslation(x, top, z);
      this.waterMesh.setMatrixAt(n, this.tmpM);
      const depth = Math.max(0, lh - this.elev[c] * HS);
      const k = Math.min(1, depth / 2.2);
      this.tmpC.copy(shallow).lerp(deep, k);
      const sh = 1 + 0.05 * Math.sin(tt * 2.1 + c * 1.7);
      this.tmpC.multiplyScalar(sh);
      this.waterMesh.setColorAt(n, this.tmpC);
      n++;
    }
    this.waterMesh.count = n;
    this.waterMesh.instanceMatrix.needsUpdate = true;
    if (this.waterMesh.instanceColor) this.waterMesh.instanceColor.needsUpdate = true;
  }

  private buildTerrain(seed: number): THREE.Mesh {
    const r = rng(seed * 31 + 5);
    const pos: number[] = [];
    const col: number[] = [];
    const stops: [number, THREE.Color][] = this.map.stops.map(([e, c]) => [e, new THREE.Color(c)]);
    const yardC = new THREE.Color(this.map.yard);
    const roadC = new THREE.Color(0x5a5c60), roadEdge = new THREE.Color(0x8a8884);
    const stoneC = new THREE.Color(0xc9bfa8), stoneD = new THREE.Color(0xb3a88f);
    const tmp = new THREE.Color();
    const colorFor = (e: number) => {
      for (let k = 1; k < stops.length; k++) {
        if (e <= stops[k][0]) {
          const [e0, c0] = stops[k - 1], [e1, c1] = stops[k];
          return tmp.copy(c0).lerp(c1, Math.max(0, (e - e0) / (e1 - e0)));
        }
      }
      return tmp.copy(stops[stops.length - 1][1]);
    };
    const C = N / 2;
    const v = (i: number, j: number) => [i * CS - HALF, this.cornerH(i, j), j * CS - HALF];
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const cc = j * N + i;
        const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1);
        const flip = (i + j) % 2 === 0;
        const tris = flip ? [[a, c, b], [b, c, d]] : [[a, c, d], [a, d, b]];
        for (const tri of tris) {
          const e = (tri[0][1] + tri[1][1] + tri[2][1]) / 3 / HS;
          const yard = Math.abs(i - C + 0.5) < 3 && Math.abs(j - C + 0.5) < 3;
          let base: THREE.Color;
          if (yard) base = yardC;
          else if (this.road[cc]) base = ((i % 8 === 0 && j % 2 === 0) || (j % 8 === 0 && i % 2 === 0)) ? roadC : tmp.copy(roadC).lerp(roadEdge, 0.12);
          else if (this.solid[cc]) base = tmp.set(0x8a8478);
          else if (this.stone[cc]) base = (Math.round(e / 0.14) % 2) ? stoneC : stoneD;
          else base = colorFor(e);
          const f = 0.92 + r() * 0.14;
          for (const p of tri) {
            pos.push(p[0], p[1], p[2]);
            col.push(base.r * f, base.g * f, base.b * f);
          }
        }
      }
    }
    // Skirt around the edge so the land reads as a thick slab
    const skirt = (i0: number, j0: number, i1: number, j1: number) => {
      const p0 = v(i0, j0), p1 = v(i1, j1);
      const b0 = [p0[0], -6, p0[2]], b1 = [p1[0], -6, p1[2]];
      const mud = new THREE.Color(0x4a3a28);
      for (const p of [p0, b0, p1, p1, b0, b1]) {
        pos.push(p[0], p[1], p[2]);
        col.push(mud.r, mud.g, mud.b);
      }
    };
    for (let k = 0; k < N; k++) {
      skirt(k + 1, 0, k, 0);
      skirt(k, N, k + 1, N);
      skirt(0, k, 0, k + 1);
      skirt(N, k + 1, N, k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const tm = new THREE.Mesh(g, models.matFlat);
    tm.receiveShadow = true;
    return tm;
  }

  private buildDecor(seed: number): THREE.Group {
    const g = new THREE.Group();
    const r = rng(seed * 17 + 3);
    const C = N / 2;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const used = new Uint8Array(N * N);
    const okCell = (c: number) => !this.road[c] && !this.solid[c] && !this.ghar[c] && !used[c];
    const place = (geo: THREE.BufferGeometry, count: number, minE: number, maxE: number, minD: number, scaleMin: number, scaleMax: number, filter?: (c: number) => boolean) => {
      const plant = geo === models.palm || geo === models.banana || geo === models.bush || geo === models.reeds || geo === models2.neem || geo === models2.peepal;
      const mesh = new THREE.InstancedMesh(geo, plant ? models.matSway : models.matFlat, count);
      mesh.castShadow = geo !== models.reeds && geo !== models.bush;
      mesh.receiveShadow = true;
      let n = 0, tries = 0;
      while (n < count && tries++ < count * 40) {
        const i = Math.floor(r() * N), j = Math.floor(r() * N);
        const c = j * N + i;
        const e = this.elev[c];
        if (e < minE || e > maxE || !okCell(c) || (filter && !filter(c))) continue;
        if (Math.hypot(i - C + 0.5, j - C + 0.5) < minD) continue;
        const x = i * CS - HALF + 0.3 + r() * 1.4, z = j * CS - HALF + 0.3 + r() * 1.4;
        p.set(x, this.heightAt(x, z) - 0.05, z);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2);
        const sc = scaleMin + r() * (scaleMax - scaleMin);
        s.set(sc, sc, sc);
        m.compose(p, q, s);
        mesh.setMatrixAt(n++, m);
        if (sc > 1.4 || geo === models2.peepal) used[c] = 1;
      }
      mesh.count = n;
      g.add(mesh);
    };
    const id = this.map.id;
    if (id === 'gaon') {
      place(models.palm, 34, 0.35, 2, 4, 0.85, 1.2);
      place(models.banana, 30, 0.3, 2, 3.5, 0.8, 1.1);
      place(models.bush, 60, 0.15, 2, 3, 0.7, 1.3);
      place(models.rock, 40, -1, 2, 3, 0.6, 1.4);
      place(models.reeds, 60, -1, 0.55, 2, 0.8, 1.3);
    } else if (id === 'shehar') {
      // buildings on solid cells, tinted in pastel colours
      const tints = [0xf4d6a0, 0xa8d4e8, 0xf0b4b4, 0xc8e4b0, 0xe8e0d0, 0xd8c0e8, 0xf8f0a8];
      const geos = [models2.house1, models2.house2, models2.house3];
      const meshes = geos.map(gg => new THREE.InstancedMesh(gg, models.matFlat, N * N));
      const counts = [0, 0, 0];
      const col = new THREE.Color();
      for (let c = 0; c < N * N; c++) {
        if (!this.solid[c]) continue;
        const [x, z] = this.cellCenter(c);
        const k = Math.floor(r() * 3);
        const i = c % N, j = Math.floor(c / N);
        // face the nearest road
        const bi = i % 8, bj = j % 8;
        const rot = bi === 7 ? Math.PI / 2 : bi === 1 ? -Math.PI / 2 : bj === 7 ? 0 : Math.PI;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
        p.set(x, this.lowH[c] - 0.05, z);
        s.set(1, 1, 1);
        m.compose(p, q, s);
        meshes[k].setMatrixAt(counts[k], m);
        meshes[k].setColorAt(counts[k], col.set(tints[Math.floor(r() * tints.length)]));
        counts[k]++;
      }
      meshes.forEach((mm, k) => { mm.count = counts[k]; mm.castShadow = true; mm.receiveShadow = true; g.add(mm); });
      // autos parked on roads, poles and lamps at road edges
      const roadFilter = (c: number) => this.road[c] === 1;
      const autoMesh = new THREE.InstancedMesh(models2.auto, models.matFlat, 14);
      let na = 0;
      for (let t = 0; t < 400 && na < 14; t++) {
        const c = Math.floor(r() * N * N);
        if (!roadFilter(c) || used[c] || Math.hypot((c % N) - C + 0.5, Math.floor(c / N) - C + 0.5) < 4) continue;
        used[c] = 1;
        const [x, z] = this.cellCenter(c);
        const along = (c % N) % 8 === 0 ? 0 : Math.PI / 2;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), along + (r() < 0.5 ? 0 : Math.PI));
        p.set(x + (r() - 0.5) * 0.6, this.heightAt(x, z), z + (r() - 0.5) * 0.6);
        m.compose(p, q, s.set(1, 1, 1));
        autoMesh.setMatrixAt(na++, m);
      }
      autoMesh.count = na;
      autoMesh.castShadow = true;
      g.add(autoMesh);
      place(models2.pole, 26, -2, 3, 3, 1, 1.1, c => { const i = c % N, j = Math.floor(c / N); return i % 8 === 7 || j % 8 === 7; });
      place(models2.lamp, 18, -2, 3, 3, 1, 1, c => { const i = c % N, j = Math.floor(c / N); return i % 8 === 1 || j % 8 === 1; });
      place(models2.neem, 30, 0.2, 3, 3.5, 0.8, 1.15);
      place(models.bush, 40, 0.1, 3, 3, 0.6, 1.1);
    } else {
      place(models2.peepal, 6, 0.6, 3, 4, 0.9, 1.1);
      place(models.palm, 18, 0.45, 3, 4, 0.85, 1.2);
      place(models2.neem, 16, 0.5, 3, 4, 0.8, 1.1);
      place(models2.shrine, 5, 0.6, 3, 4, 0.9, 1.0, c => !this.stone[c]);
      place(models2.lamp, 10, 0.3, 3, 3.5, 1, 1, c => this.stone[c] === 1);
      place(models.bush, 40, 0.3, 3, 3, 0.6, 1.2);
      place(models.reeds, 50, -1, 0.35, 2, 0.8, 1.3);
      place(models.rock, 24, -1, 3, 3, 0.6, 1.3);
      // boats on the river
      for (let k = 0; k < 7; k++) {
        const i = 4 + Math.floor(r() * (N - 8)), j = 1 + Math.floor(r() * 4);
        const c = j * N + i;
        const [x, z] = this.cellCenter(c);
        const b = new THREE.Mesh(models2.boat, models.matFlat);
        b.castShadow = true;
        b.position.set(x, 0, z);
        b.rotation.y = (r() - 0.5) * 0.6 + (r() < 0.5 ? 0 : Math.PI);
        g.add(b);
        this.boats.push({ m: b, c, x, z, ph: r() * 6 });
      }
    }
    return g;
  }
}
