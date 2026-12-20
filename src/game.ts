import * as THREE from 'three';
import { World, N, HALF, CS } from './world';
import { models } from './models';
import { models2, frogKingGeo, crabKingGeo, queenGeo } from './models2';
import { Input } from './input';
import { UI, MenuData } from './ui';
import { sfx } from './audio';
import { T } from './i18n';
import { UPGRADES, UpgradeId, WEAPONS, upName, isEvo } from './upgrades';
import { meta, heroById, HeroDef } from './meta';
import { platform } from './platform';
import { load, save } from './storage';
import { MapId, MapDef, mapById, MAPS, Twist, daily, BossKind } from './maps';
import { buildRig, pose, Rig, paintRig, RIG_BASE } from './rig';
import { storm, cloudy } from './fx';

const RUN = 300; // seconds of monsoon
const BOSS_AT = 205;
const MAX_E = 340;
const MAX_P = 120;
const MAX_COINS = 400;
const MAX_FX = 600;
const MAX_RINGS = 180;
const MAX_BOLT_SEG = 160;

const enum Kind { Mosq = 0, Frog = 1, Big = 2, Rat = 3, Crab = 4, Boss = 5 }

interface BossState {
  type: BossKind; maxHp: number; act: 'move' | 'tele' | 'leap' | 'dash'; at: number;
  sx: number; sz: number; tx: number; tz: number; hops: number; summon: number; next: number;
}
interface Enemy {
  kind: Kind; x: number; z: number; y: number;
  hp: number; r: number; spd: number; dmg: number; xp: number;
  hop: number; hopT: number; hx: number; hz: number;
  atk: number; flash: number; seed: number; face: number; scale: number;
  batCd: number; kx: number; kz: number; boss?: BossState; slow?: number;
}
interface Shot { x: number; y: number; z: number; vx: number; vz: number; life: number; dmg: number; pierce: number; hit: Enemy[]; marble: boolean; c: THREE.Color }
interface Chappal { x: number; z: number; y: number; dx: number; dz: number; t: number; out: number; back: boolean; dmg: number; hit: Map<Enemy, number> }
interface Cracker { x0: number; z0: number; x1: number; z1: number; t: number; dur: number; dmg: number; r: number }
interface Coin { x: number; z: number; y: number; v: number; t: number; pull: boolean }
type PickType = 'bag' | 'heal' | 'chest';
interface Pick { x: number; z: number; life: number; t: number; type: PickType }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; c: THREE.Color; s: number; g: number }
interface Ring { x: number; y: number; z: number; life: number; max: number; r0: number; r1: number; c: THREE.Color }
interface Bolt { pts: number[]; life: number }

type State = 'menu' | 'play' | 'pause' | 'levelup' | 'revive' | 'ad' | 'over';

const tmpM = new THREE.Matrix4();
const tmpM2 = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const tmpC = new THREE.Color();
const tmpC2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const BOOM = new THREE.Color(1.6, 0.9, 0.4);
const MARBLE_COLORS = [0x5ab0e8, 0xe85a6a, 0x6ad07a, 0xf5c542, 0xc07ae8].map(c => new THREE.Color(c));

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, n: number): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.frustumCulled = false;
  m.count = 0;
  m.setColorAt(0, WHITE);
  return m;
}

const BASE_UPS = (): Record<UpgradeId, number> => ({
  gulel: 1, bat: 0, coil: 0, chappal: 0, bijli: 0, kanche: 0, patakha: 0, chhata: 0,
  boots: 0, chai: 0, magnet: 0, bags: 0, haldi: 0, lassi: 0, evoGulel: 0, evoBat: 0, evoCoil: 0,
});

export class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 1, 0.5, 300);
  world!: World;
  map: MapDef = MAPS[0];
  input = new Input();
  ui: UI;

  // player
  px = 0; pz = 4.2; pFace = 0; pWalk = 0;
  hp = 100; maxHp = 100; hurtT = 0; hitCd = 0;
  player = new THREE.Group();
  rig: Rig;
  pMat: THREE.MeshLambertMaterial;
  private shootT = 0; private bagT = 0; private dashT = 0; private dashCd = 0; private endT = 0; private stepCd = 0;
  private stormK = 0.3; private strikeCd = 2; private strikes: { x: number; z: number; t: number }[] = [];
  private nums: { x: number; y: number; z: number; life: number; el: number }[] = [];
  /** fixed camera used only to render store art */
  posterCam: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;
  private shadowsOn = true; private animT = 0;
  private hero: HeroDef = heroById(meta.hero); private paint = RIG_BASE;
  private dmgMul = 1; private spdMul = 1; private magMul = 1; private revived = false; private runs = 0; private earnedCoins = 0; private dashDir: [number, number] = [0, 1];

  // run state
  state: State = 'menu';
  t = 0; kills = 0; level = 1; xp = 0; need = 10; bags = 10; homeMeter = 0;
  pendingLevels = 0;
  lastOffer: UpgradeId[] = [];
  ups: Record<UpgradeId, number> = BASE_UPS();
  autoUp = load<boolean>('autoUp', false);
  twist: Twist | null = null;
  dailyKey: string | null = null;
  bossKilled = false;
  boss: Enemy | null = null;
  private gulelCd = 0.5; private coilCd = 0; private spawnCd = 0; private bagSpawnCd = 8;
  private chappalCd = 1; private bijliCd = 2; private kancheCd = 1.5; private patakhaCd = 2; private chhataCd = 0;
  private batAng = 0; private lastBagCell = -1; private killBagCounter = 0;
  private events = new Set<string>();
  private heavy = 0; private flashT = 0; private warnCd = 0; private shake = 0;
  private placedFirstBag = load<boolean>('placedBag', false); private moveTime = 0;
  private combo = 0; private comboT = 9; private comboTier = 0;
  private levelDelay = -1;
  private menuAng = 0;

  enemies: Enemy[] = [];
  shots: Shot[] = [];
  chappals: Chappal[] = [];
  crackers: Cracker[] = [];
  coins: Coin[] = [];
  picks: Pick[] = [];
  bits: Bit[] = [];
  rings: Ring[] = [];
  bolts: Bolt[] = [];

  // render pools
  private frogMesh = instanced(models.frog, models.matFlat, MAX_E);
  private mosqMesh = instanced(models.mosquito, models.matFlat, MAX_E);
  private ratMesh = instanced(models2.rat, models.matFlat, MAX_E);
  private crabMesh = instanced(models2.crab, models.matFlat, MAX_E);
  private wingMat = new THREE.MeshLambertMaterial({ color: 0xe8f2ff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  private wingL = instanced(models.wingL, this.wingMat, MAX_E);
  private wingR = instanced(models.wingR, this.wingMat, MAX_E);
  private shadowMesh = instanced(models.shadow, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }), MAX_E + 10);
  private shotMesh = instanced(models.pebble, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), MAX_P);
  private chappalMesh = instanced(models2.chappal, models.matFlat, 8);
  private crackerMesh = instanced(models2.cracker, models.matFlat, 16);
  private coinMesh = instanced(models.coin, models.matFlat, MAX_COINS);
  private gemMesh = instanced(models2.gem, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x222222 }), MAX_COINS);
  private bagMesh = instanced(models.bag, models.matFlat, 8);
  private healMesh = instanced(models2.gem, new THREE.MeshLambertMaterial({ color: 0xff6a8a, flatShading: true, emissive: 0x551122 }), 8);
  private chestMesh = instanced(models2.chest, models.matFlat, 2);
  private bitMesh = instanced(models.bit, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), MAX_FX);
  private ringMesh = instanced(models.ring, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAX_RINGS);
  private boltPos = new Float32Array(MAX_BOLT_SEG * 6);
  private boltLines: THREE.LineSegments;
  private shield: THREE.Mesh;
  private bossMeshes: Record<BossKind, THREE.Group>;
  private rackets: THREE.Mesh[] = [];
  private rain: THREE.LineSegments;
  private rainPos: Float32Array;
  private hemi = new THREE.HemisphereLight(0xdfeaf0, 0x51633f, 1.5);
  private sun = new THREE.DirectionalLight(0xfff1d6, 1.5);
  private fog: THREE.Fog;
  private camDist = 30;
  private spawnR = 20;
  private grid = new Int32Array(N * N);
  private nextIdx = new Int32Array(MAX_E);
  private gridList: Enemy[] = [];
  private lastFrame = performance.now();
  private slowFrames = 0;
  private pr = 1;
  private gharPos = new THREE.Vector3(0, 2.5, 0);

  constructor(canvas: HTMLCanvasElement) {
    this.pr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.pr < 1.5, powerPreference: 'high-performance' });
    this.renderer.debug.checkShaderErrors = false;
    this.renderer.setPixelRatio(this.pr);
    this.scene.background = new THREE.Color(this.map.sky);
    this.fog = new THREE.Fog(this.map.sky, 30, 90);
    this.scene.fog = this.fog;
    this.sun.position.set(-12, 30, 14);
    this.scene.add(this.hemi, this.sun);

    this.pMat = cloudy(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    this.rig = buildRig(this.pMat);
    for (const m of this.rig.meshes) { m.castShadow = true; m.receiveShadow = true; }
    this.rig.root.scale.setScalar(1.15);
    this.applyHeroLook();
    this.player.add(this.rig.root);
    this.scene.add(this.player);

    // real shadows from the sun, following the player
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 2; sc.far = 90;
    this.sun.shadow.bias = -0.0015;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun.target);
    for (const m of [this.frogMesh, this.mosqMesh, this.ratMesh, this.crabMesh, this.chestMesh, this.bagMesh]) m.castShadow = true;

    this.shield = new THREE.Mesh(models2.umbrella, new THREE.MeshLambertMaterial({ color: 0x5a9ae8, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, emissive: 0x1a3a6a }));
    this.shield.visible = false;
    this.scene.add(this.shield);

    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(models.racket, models.matFlat);
      r.visible = false;
      this.rackets.push(r);
      this.scene.add(r);
    }
    this.scene.add(this.frogMesh, this.mosqMesh, this.ratMesh, this.crabMesh, this.wingL, this.wingR, this.shadowMesh, this.shotMesh,
      this.chappalMesh, this.crackerMesh, this.coinMesh, this.gemMesh, this.bagMesh, this.healMesh, this.chestMesh, this.bitMesh, this.ringMesh);

    // bosses: one mesh each, shown only when that boss is out
    const mkBoss = (geo: THREE.BufferGeometry, wings: boolean) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(geo, cloudy(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
      body.name = 'body';
      body.castShadow = true;
      g.add(body);
      if (wings) {
        const wl = new THREE.Mesh(models.wingL, this.wingMat); wl.name = 'wl'; wl.position.y = 0.1;
        const wr = new THREE.Mesh(models.wingR, this.wingMat); wr.name = 'wr'; wr.position.y = 0.1;
        g.add(wl, wr);
      }
      g.visible = false;
      this.scene.add(g);
      return g;
    };
    this.bossMeshes = {
      frogKing: mkBoss(frogKingGeo(models.frog), false),
      queen: mkBoss(queenGeo(models.mosquito), true),
      crabKing: mkBoss(crabKingGeo(models2.crab), false),
    };

    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(this.boltPos, 3));
    this.boltLines = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: 0xfff6a0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.boltLines.frustumCulled = false;
    this.scene.add(this.boltLines);

    // rain streaks around the camera target
    const RN = 900;
    this.rainPos = new Float32Array(RN * 6);
    for (let i = 0; i < RN; i++) this.resetDrop(i, true);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xdfeaf5, transparent: true, opacity: 0.35, depthWrite: false }));
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);

    this.ui = new UI(this.input);
    this.input.onPause = () => this.togglePause();
    this.ui.onResume = () => this.togglePause();
    this.ui.onRestart = () => this.startRun(this.map.id, this.twist, this.dailyKey);
    this.ui.onMenu = () => this.toMenu();
    this.ui.onAutoUp = (v: boolean) => { this.autoUp = v; save('autoUp', v); };
    this.ui.getAutoUp = () => this.autoUp;
    this.input.onFirstGesture = () => sfx.unlock();
    // iOS: an interrupted AudioContext only resumes inside touchend/click
    for (const ev of ['touchend', 'click']) document.addEventListener(ev, () => sfx.unlock(), { passive: true });
    platform.onAd = running => { sfx.adMute(running); if (running) { this.input.keys.clear(); this.input.bagHeld = false; } };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.state === 'play') this.togglePause();
        sfx.suspend(true);
      } else if (this.state !== 'pause') sfx.suspend(false);
    });

    window.addEventListener('resize', () => this.resize());
    this.setMap(load<MapId>('lastMap', 'gaon'));
    this.resize();
    this.toMenu();
    requestAnimationFrame(n => this.frame(n));
  }

  // ---------- flow ----------
  private setMap(id: MapId): void {
    const def = mapById(id);
    if (this.world && this.map.id === def.id) return;
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
    }
    this.map = def;
    this.world = new World(def);
    this.scene.add(this.world.group);
    this.gharPos.y = this.world.heightAt(0, 0) + 2;
    (this.scene.background as THREE.Color).set(def.sky);
    this.fog.color.set(def.sky);
    this.hemi.color.set(def.hemiSky);
    this.hemi.groundColor.set(def.hemiGround);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#' + def.sky.toString(16).padStart(6, '0'));
  }

  private menuData(): MenuData {
    const d = daily();
    return {
      maps: MAPS.map(m => ({
        id: m.id, name: m.name, blurb: m.blurb,
        best: load<number>('best:' + m.id, m.id === 'gaon' ? load<number>('best', 0) : 0),
        stars: load<boolean[]>('stars:' + m.id, [false, false, false]),
      })),
      selected: this.map.id,
      daily: { map: d.map, twist: d.twist, best: load<number>('daily:' + d.key, 0) },
    };
  }

  private applyHeroLook(): void {
    this.hero = heroById(meta.hero);
    const to = { coat: this.hero.coat, coatDark: this.hero.coatDark, scarf: this.hero.scarf };
    paintRig(this.rig, this.paint, to);
    this.paint = to;
  }

  toMenu(): void {
    platform.gameplayStop();
    this.state = 'menu';
    this.clearRun();
    this.world.reset();
    this.world.level = 0.05;
    document.body.classList.add('inmenu');
    sfx.setIntensity(0);
    this.ui.showMenu(this.menuData(), {
      select: (id: MapId) => { this.setMap(id); save('lastMap', id); },
      play: (id: MapId) => this.startRun(id, null, null),
      daily: () => { const d = daily(); this.startRun(d.map, d.twist, d.key); },
      hero: () => this.applyHeroLook(),
    });
    // show the hero standing by the home in the menu
    this.px = 1.6; this.pz = 4.4; this.pFace = 0.4;
  }

  private clearRun(): void {
    this.enemies.length = 0; this.shots.length = 0; this.coins.length = 0; this.chappals.length = 0; this.crackers.length = 0;
    this.picks.length = 0; this.bits.length = 0; this.rings.length = 0; this.bolts.length = 0;
    this.boss = null;
    for (const g of Object.values(this.bossMeshes)) g.visible = false;
    for (const r of this.rackets) r.visible = false;
    this.shield.visible = false;
    this.ui.bossBar(null, 0);
  }

  startRun(id: MapId, twist: Twist | null, dailyKey: string | null): void {
    // an ad may show between runs (never before the first one)
    if (this.runs++ > 0 && platform.hasAds) {
      this.state = 'ad';
      this.ui.hidePanel();
      platform.commercialBreak().then(() => this.beginRun(id, twist, dailyKey));
      return;
    }
    this.beginRun(id, twist, dailyKey);
  }

  private beginRun(id: MapId, twist: Twist | null, dailyKey: string | null): void {
    this.setMap(id);
    this.world.reset();
    this.clearRun();
    this.twist = twist; this.dailyKey = dailyKey;
    this.t = 0; this.kills = 0; this.level = 1; this.xp = 0; this.need = 8;
    this.applyHeroLook();
    const H = this.hero, S = meta.shop;
    this.bags = (twist === 'fewBags' ? 4 : 10) + 3 * S.bags;
    this.homeMeter = 0; this.pendingLevels = 0; this.hp = this.maxHp = H.hp + 10 * S.health; this.hurtT = 0; this.hitCd = 0;
    this.dmgMul = 1 + 0.06 * S.power; this.spdMul = H.speed * (1 + 0.04 * S.speed); this.magMul = 1 + 0.12 * S.magnet;
    this.revived = false; this.earnedCoins = 0;
    this.ups = BASE_UPS();
    if (H.start !== 'gulel') { this.ups.gulel = 0; this.ups[H.start] = 1; }
    if (twist === 'batStart') { this.ups.gulel = 0; this.ups.kanche = 0; this.ups.bat = Math.max(1, this.ups.bat); }
    this.gulelCd = 0.5; this.coilCd = 0; this.spawnCd = 0; this.bagSpawnCd = twist === 'fewBags' ? 24 : 8; this.killBagCounter = 0;
    this.chappalCd = 1; this.bijliCd = 2; this.kancheCd = 1.5; this.patakhaCd = 2; this.chhataCd = 0;
    this.events.clear(); this.heavy = 0; this.lastBagCell = -1; this.bossKilled = false;
    this.combo = 0; this.comboT = 9; this.comboTier = 0; this.levelDelay = -1; this.shake = 0;
    this.shootT = 0; this.bagT = 0; this.dashT = 0; this.dashCd = 0; this.endT = 0; this.strikes.length = 0; this.strikeCd = 3; this.input.dashQueued = false;
    for (const n of this.nums) this.ui.hideNum(n.el);
    this.nums.length = 0;
    this.px = 0; this.pz = 4.2; this.pFace = 0;
    this.ui.hidePanel();
    document.body.classList.remove('inmenu');
    this.state = 'play';
    sfx.suspend(false);
    sfx.setIntensity(1);
    const touchLike = platform.isTouchDevice();
    this.ui.showHint(touchLike, !this.placedFirstBag);
    this.ui.say(twist ? `${T.daily}: ${this.ui.twistName(twist)}` : T.start, 2.6);
    platform.gameplayStart();
  }

  togglePause(): void {
    if (this.state === 'play') {
      this.state = 'pause';
      this.ui.showPause();
      this.input.bagHeld = false;
      platform.gameplayStop();
    } else if (this.state === 'pause') {
      this.state = 'play';
      this.ui.hidePanel();
      sfx.suspend(false);
      platform.gameplayStart();
    }
  }

  private resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? 50 : 40;
    this.camera.updateProjectionMatrix();
    const vHalf = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * aspect);
    this.camDist = Math.max(7.8 / Math.tan(hHalf), 7.8 / Math.tan(vHalf));
    this.camDist = Math.min(this.camDist, 44);
    this.fog.near = this.camDist * 0.95;
    this.fog.far = this.camDist * 2.4;
    this.spawnR = Math.max(Math.tan(hHalf), Math.tan(vHalf) * 1.25) * this.camDist + 3;
  }

  // ---------- helpers ----------
  private resetDrop(i: number, anywhere: boolean): void {
    const p = this.rainPos;
    const cx = this.px ?? 0, cz = this.pz ?? 0;
    const x = cx + (Math.random() - 0.5) * 50, z = cz + (Math.random() - 0.5) * 44;
    const y = anywhere ? Math.random() * 22 : 18 + Math.random() * 6;
    p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z;
    p[i * 6 + 3] = x + 0.12; p[i * 6 + 4] = y - 0.9; p[i * 6 + 5] = z + 0.06;
  }

  private burst(x: number, y: number, z: number, color: number, n: number, speed = 4, size = 1, grav = 14): void {
    for (let i = 0; i < n && this.bits.length < MAX_FX; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
      this.bits.push({ x, y, z, vx: Math.cos(a) * s, vy: 2 + Math.random() * speed, vz: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, max: 0.8, c: new THREE.Color(color), s: size * (0.6 + Math.random() * 0.6), g: grav });
    }
  }

  private ring(x: number, y: number, z: number, color: number, r0: number, r1: number, life: number): void {
    if (this.rings.length >= MAX_RINGS) return;
    this.rings.push({ x, y, z, r0, r1, life, max: life, c: new THREE.Color(color) });
  }

  private bolt(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, life = 0.18): void {
    const pts: number[] = [];
    const segs = 6;
    let px = x0, py = y0, pz = z0;
    for (let k = 1; k <= segs; k++) {
      const f = k / segs;
      const j = k === segs ? 0 : 0.6;
      const nx = x0 + (x1 - x0) * f + (Math.random() - 0.5) * j;
      const ny = y0 + (y1 - y0) * f + (Math.random() - 0.5) * j * 0.5;
      const nz = z0 + (z1 - z0) * f + (Math.random() - 0.5) * j;
      pts.push(px, py, pz, nx, ny, nz);
      px = nx; py = ny; pz = nz;
    }
    this.bolts.push({ pts, life });
  }

  private buildGrid(): void {
    this.grid.fill(-1);
    this.gridList = this.enemies;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const c = this.clampCell(e.x, e.z);
      this.nextIdx[i] = this.grid[c];
      this.grid[c] = i;
    }
  }

  private clampCell(x: number, z: number): number {
    const i = Math.min(N - 1, Math.max(0, Math.floor((x + HALF) / CS)));
    const j = Math.min(N - 1, Math.max(0, Math.floor((z + HALF) / CS)));
    return j * N + i;
  }

  /** Calls fn for enemies whose cell is within r of (x,z). */
  private near(x: number, z: number, r: number, fn: (e: Enemy) => void): void {
    const i0 = Math.max(0, Math.floor((x - r + HALF) / CS)), i1 = Math.min(N - 1, Math.floor((x + r + HALF) / CS));
    const j0 = Math.max(0, Math.floor((z - r + HALF) / CS)), j1 = Math.min(N - 1, Math.floor((z + r + HALF) / CS));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        for (let k = this.grid[j * N + i]; k !== -1; k = this.nextIdx[k]) {
          const e = this.gridList[k];
          if (e && e.hp > 0) fn(e);
        }
      }
    }
  }

  private nearest(x: number, z: number, range: number): Enemy | null {
    let best: Enemy | null = null, bd = range * range;
    this.near(x, z, range, e => {
      const d = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d < bd) { bd = d; best = e; }
    });
    if (this.boss && this.boss.hp > 0) {
      const d = (this.boss.x - x) ** 2 + (this.boss.z - z) ** 2;
      if (d < bd) best = this.boss;
    }
    return best;
  }

  /** Visits every enemy (and the boss) within radius r. */
  private inRadius(x: number, z: number, r: number, fn: (e: Enemy) => void): void {
    this.near(x, z, r + 1, e => {
      const rr = r + e.r * e.scale;
      if ((e.x - x) ** 2 + (e.z - z) ** 2 < rr * rr) fn(e);
    });
    const b = this.boss;
    if (b && b.hp > 0) {
      const rr = r + b.r * b.scale;
      if ((b.x - x) ** 2 + (b.z - z) ** 2 < rr * rr) fn(b);
    }
  }

  // ---------- spawning ----------
  private spawn(kind: Kind, ax?: number, az?: number, at?: [number, number]): Enemy | null {
    if (this.enemies.length >= MAX_E) return null;
    let x = 0, z = 0;
    if (at) { x = at[0]; z = at[1]; }
    else {
      for (let tries = 0; tries < 12; tries++) {
        const a = ax ?? Math.random() * Math.PI * 2;
        const rr = this.spawnR + Math.random() * 4;
        x = this.px + Math.sin(a) * rr;
        z = this.pz + Math.cos(a) * rr * 0.9;
        x = Math.max(-HALF + 1, Math.min(HALF - 1, x));
        z = Math.max(-HALF + 1, Math.min(HALF - 1, z));
        if (Math.hypot(x - this.px, z - this.pz) < 8) continue;
        if (kind !== Kind.Mosq && this.world.blocked(x, z)) continue;
        break;
      }
      if (az !== undefined) { x += (Math.random() - 0.5) * az; z += (Math.random() - 0.5) * az; }
    }
    const mul = 1 + this.t / 200;
    const base = {
      [Kind.Mosq]: { hp: 5, r: 0.38, spd: 3.3, dmg: 3, xp: 1, scale: 1 },
      [Kind.Frog]: { hp: 15, r: 0.55, spd: 7.5, dmg: 6, xp: 2, scale: 1 },
      [Kind.Big]: { hp: 100, r: 1.1, spd: 7, dmg: 12, xp: 10, scale: 2.1 },
      [Kind.Rat]: { hp: 7, r: 0.42, spd: 5.0, dmg: 3, xp: 1, scale: 1 },
      [Kind.Crab]: { hp: 26, r: 0.62, spd: 2.4, dmg: 6, xp: 3, scale: 1.1 },
      [Kind.Boss]: { hp: 1, r: 1, spd: 1, dmg: 1, xp: 1, scale: 1 },
    }[kind];
    const e: Enemy = {
      kind, x, z, y: this.world.surfaceAt(x, z), hp: base.hp * mul, r: base.r, spd: base.spd * (0.9 + Math.random() * 0.2),
      dmg: base.dmg, xp: base.xp, hop: Math.random() * 0.8, hopT: 0, hx: 0, hz: 0, atk: 0, flash: 0,
      seed: Math.random() * 100, face: 0, scale: base.scale, batCd: 0, kx: 0, kz: 0,
    };
    this.enemies.push(e);
    return e;
  }

  private spawnBoss(): void {
    const type = this.map.boss;
    const a = Math.random() * Math.PI * 2;
    const x = Math.max(-HALF + 3, Math.min(HALF - 3, this.px + Math.sin(a) * (this.spawnR - 2)));
    const z = Math.max(-HALF + 3, Math.min(HALF - 3, this.pz + Math.cos(a) * (this.spawnR - 2)));
    const hp = type === 'queen' ? 3000 : type === 'crabKing' ? 4000 : 3600;
    const stats = {
      frogKing: { r: 0.6, scale: 3.2, spd: 6, dmg: 16 },
      queen: { r: 0.45, scale: 3.6, spd: 4.2, dmg: 14 },
      crabKing: { r: 0.7, scale: 3.0, spd: 2.8, dmg: 16 },
    }[type];
    this.boss = {
      kind: Kind.Boss, x, z, y: this.world.surfaceAt(x, z), hp, r: stats.r, spd: stats.spd, dmg: stats.dmg, xp: 40,
      hop: 1, hopT: 0, hx: 0, hz: 0, atk: 0, flash: 0, seed: 0, face: 0, scale: stats.scale, batCd: 0, kx: 0, kz: 0,
      boss: { type, maxHp: hp, act: 'move', at: 0, sx: x, sz: z, tx: x, tz: z, hops: 0, summon: 6, next: 4 },
    };
    this.bossMeshes[type].visible = true;
    this.ui.say(type === 'queen' ? T.bossQueen : type === 'crabKing' ? T.bossCrab : T.bossFrog, 3);
    this.ui.bossBar(T[('bossName_' + type) as 'bossName_frogKing'], 1);
    sfx.roar();
    sfx.setIntensity(2);
    this.shake = Math.max(this.shake, 0.6);
    this.flashT = 0.3;
  }

  private spawning(dt: number): void {
    const t = this.t;
    let target = Math.min(260, t < 90 ? 5 + t * 0.45 : 45 + (t - 90) * 0.95);
    if (this.boss) target *= 0.6;
    this.spawnCd -= dt;
    const rate = this.heavy > 0 ? 0.07 : 0.12;
    const tw = this.twist;
    while (this.spawnCd <= 0) {
      this.spawnCd += rate;
      if (this.enemies.length >= target) break;
      const r = Math.random();
      const bigChance = tw === 'giants' ? (t > 40 ? 0.04 + t / 5000 : 0) : (t > 110 ? 0.012 + t / 9000 : 0);
      const mosqChance = (0.45 + this.world.floodedFrac * 0.5 + (this.heavy > 0 ? 0.2 : 0)) * (tw === 'swarm' ? 1.35 : 1);
      if (r < bigChance) this.spawn(Kind.Big);
      else if (Math.random() < mosqChance) this.spawn(Kind.Mosq);
      else if (this.map.rats && t > 45 && Math.random() < 0.4) this.spawn(Kind.Rat);
      else if (this.map.crabs && t > 70 && Math.random() < 0.3) this.spawn(Kind.Crab);
      else this.spawn(Kind.Frog);
    }
    const once = (key: string, at: number, fn: () => void) => {
      if (t >= at && !this.events.has(key)) { this.events.add(key); fn(); }
    };
    for (const at of [60, 150, 190]) {
      once('swarm' + at, at, () => {
        this.ui.say(T.swarm);
        sfx.warn();
        const a = Math.random() * Math.PI * 2;
        const n = (18 + at / 10) * (tw === 'swarm' ? 2 : 1);
        for (let i = 0; i < n; i++) this.spawn(Kind.Mosq, a + (Math.random() - 0.5) * 0.5, 3);
      });
    }
    for (const at of [40, 100, 165, 235]) {
      once('rain' + at, at, () => { this.heavy = 16; this.ui.say(T.heavyRain); this.lightning(); });
    }
    if (this.map.rats) once('rats', 45, () => { this.ui.say(T.ratsOut); const a = Math.random() * 6.28; for (let i = 0; i < 8; i++) this.spawn(Kind.Rat, a + (Math.random() - 0.5) * 0.6, 3); });
    if (this.map.crabs) once('crabs', 70, () => { this.ui.say(T.crabsOut); for (let i = 0; i < 6; i++) this.spawn(Kind.Crab, Math.PI + (Math.random() - 0.5) * 0.8, 3); });
    once('bhola', 120, () => { this.ui.say(T.bigFrog); this.spawn(Kind.Big); sfx.croak(); });
    once('boss', BOSS_AT, () => this.spawnBoss());
    once('end', RUN - 12, () => this.ui.say(T.rainStops, 3));
  }

  /** In heavy rain, lightning hits marked spots near the player. It hurts pests and the player alike. */
  private updateStrikes(dt: number): void {
    if (this.heavy > 0) {
      this.strikeCd -= dt;
      if (this.strikeCd <= 0) {
        this.strikeCd = 1.6 + Math.random() * 1.6;
        const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 7;
        const x = Math.max(-HALF + 2, Math.min(HALF - 2, this.px + Math.sin(a) * r)), z = Math.max(-HALF + 2, Math.min(HALF - 2, this.pz + Math.cos(a) * r));
        this.strikes.push({ x, z, t: 0 });
      }
    }
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i];
      s.t += dt;
      const y = this.world.surfaceAt(s.x, s.z);
      if (Math.floor((s.t - dt) / 0.25) !== Math.floor(s.t / 0.25)) this.ring(s.x, y + 0.08, s.z, 0xfff2a0, 2.3, 0.4, 0.25);
      if (s.t >= 1.1) {
        this.bolt(s.x + (Math.random() - 0.5) * 3, y + 24, s.z - 2, s.x, y, s.z, 0.28);
        this.bolt(s.x, y + 10, s.z, s.x + 1.2, y + 0.2, s.z + 0.8, 0.2);
        this.ring(s.x, y + 0.1, s.z, 0xfff6c0, 0.3, 3, 0.4);
        this.burst(s.x, y + 0.3, s.z, 0xfff0a0, 16, 7, 0.6, 10);
        this.burst(s.x, y + 0.3, s.z, 0x5a4a3a, 10, 5, 0.7);
        this.flashT = 0.12;
        this.shake = Math.max(this.shake, 0.5);
        sfx.bolt(); sfx.thunder();
        this.inRadius(s.x, s.z, 2.3, e => this.damage(e, 80, 0, 0));
        if ((this.px - s.x) ** 2 + (this.pz - s.z) ** 2 < 2.3 * 2.3) this.hurtPlayer(14);
        this.strikes.splice(i, 1);
      }
    }
  }

  /** A sky-to-ground lightning flash somewhere near the player. */
  private lightning(): void {
    this.flashT = 0.35;
    sfx.thunder();
    const x = this.px + (Math.random() - 0.5) * 24, z = this.pz - 6 - Math.random() * 10;
    const y = this.world.heightAt(x, z);
    this.bolt(x + (Math.random() - 0.5) * 4, y + 22, z, x, y, z, 0.3);
    this.bolt(x + (Math.random() - 0.5) * 6, y + 14, z, x + 1, y + 4, z + 1, 0.25);
  }

  // ---------- combat ----------
  private damage(e: Enemy, d: number, kx: number, kz: number): void {
    if (e.hp <= 0) return;
    const crit = Math.random() < 0.1;
    d *= this.dmgMul;
    if (crit) d *= 2;
    e.hp -= d;
    if ((crit || d >= 30 || e.kind === Kind.Boss) && this.nums.length < 20) {
      this.nums.push({ x: e.x, y: e.y + 1 + e.r * e.scale, z: e.z, life: 0.7, el: this.ui.num(String(Math.round(d)), crit) });
    }
    e.flash = 0.12;
    const kb = e.kind === Kind.Boss ? 0.03 : e.kind === Kind.Big ? 0.15 : e.kind === Kind.Crab ? 0.5 : 1;
    e.kx += kx * kb; e.kz += kz * kb;
    if (e.hp <= 0) this.kill(e);
    else sfx.hit();
  }

  private kill(e: Enemy): void {
    this.kills++;
    this.combo = this.comboT < 1.6 ? this.combo + 1 : 1;
    this.comboT = 0;
    const tiers = [30, 80, 150];
    if (this.comboTier < 3 && this.combo >= tiers[this.comboTier]) {
      this.ui.say([T.combo1, T.combo2, T.combo3][this.comboTier], 1.4);
      this.comboTier++;
    }
    if (e.kind === Kind.Boss) {
      this.bossKilled = true;
      this.burst(e.x, e.y + 1, e.z, 0xf5c542, 40, 8, 1.6);
      this.burst(e.x, e.y + 1, e.z, e.boss!.type === 'queen' ? 0x9a2f3a : e.boss!.type === 'crabKing' ? 0xd8522e : 0x5fae3b, 30, 7, 1.4);
      this.ring(e.x, e.y + 0.3, e.z, 0xffe080, 0.5, 8, 0.8);
      this.picks.push({ x: e.x, z: e.z, life: 60, t: 0, type: 'chest' });
      for (let k = 0; k < 14; k++) this.coins.push({ x: e.x + (Math.random() - 0.5) * 4, z: e.z + (Math.random() - 0.5) * 4, y: e.y, v: 5, t: Math.random() * 6, pull: false });
      this.bossMeshes[e.boss!.type].visible = false;
      this.boss = null;
      this.ui.bossBar(null, 0);
      this.ui.say(T.bossDown, 3);
      sfx.boom(); sfx.chest();
      sfx.setIntensity(1);
      this.shake = 0.8;
      return;
    }
    if (e.kind === Kind.Mosq) { this.burst(e.x, e.y, e.z, 0x3a3340, 5, 3, 0.8); this.burst(e.x, e.y, e.z, 0x9a2f3a, 3, 3, 0.7); sfx.pop(); }
    else if (e.kind === Kind.Rat) { this.burst(e.x, e.y + 0.2, e.z, 0x6f6a66, 6, 3, 0.7); sfx.pop(); }
    else if (e.kind === Kind.Crab) { this.burst(e.x, e.y + 0.3, e.z, 0xd8522e, 8, 4, 0.8); sfx.croak(); }
    else { this.burst(e.x, e.y + 0.4, e.z, 0x5fae3b, e.kind === Kind.Big ? 16 : 7, 4, e.scale); sfx.croak(); }
    if (this.coins.length < MAX_COINS) this.coins.push({ x: e.x, z: e.z, y: e.y, v: e.xp, t: Math.random() * 6, pull: false });
    if (e.kind === Kind.Big) this.picks.push({ x: e.x, z: e.z, life: 30, t: 0, type: Math.random() < 0.4 ? 'heal' : 'bag' });
    else if (Math.random() < (this.twist === 'fewBags' ? 0.006 : 0.012)) this.picks.push({ x: e.x, z: e.z, life: 30, t: 0, type: 'bag' });
    else if (Math.random() < 0.004) this.picks.push({ x: e.x, z: e.z, life: 30, t: 0, type: 'heal' });
    this.killBagCounter++;
    if (this.killBagCounter >= (this.twist === 'fewBags' ? 24 : 14)) { this.killBagCounter = 0; this.bags++; }
  }

  private hurtPlayer(d: number): void {
    if (this.hitCd > 0 || this.dashT > 0) return;
    this.hitCd = 0.18;
    if (this.ups.chhata > 0 && this.chhataCd <= 0) {
      // the umbrella takes it and pushes pests away
      this.chhataCd = 14 - 2.5 * this.ups.chhata;
      const py = this.world.heightAt(this.px, this.pz);
      this.ring(this.px, py + 0.3, this.pz, 0x6aaaff, 0.5, 4.5, 0.45);
      this.burst(this.px, py + 1.5, this.pz, 0x9fc8ff, 12, 5, 0.6);
      sfx.block();
      this.inRadius(this.px, this.pz, 4, e => {
        const dx = e.x - this.px, dz = e.z - this.pz, l = Math.hypot(dx, dz) || 1;
        this.damage(e, 10 * this.ups.chhata, (dx / l) * 9, (dz / l) * 9);
      });
      return;
    }
    this.hp -= d;
    this.hurtT = 0.25;
    this.shake = Math.max(this.shake, Math.min(0.4, d / 40));
    sfx.hurt();
  }

  private weapons(dt: number): void {
    const L = this.ups;
    const py = this.world.heightAt(this.px, this.pz);
    // Gulel: shoot at the nearest pest
    this.gulelCd -= dt;
    if (L.gulel > 0 && this.gulelCd <= 0) {
      const range = 11;
      const cand: Enemy[] = [];
      this.near(this.px, this.pz, range, e => {
        const d = (e.x - this.px) ** 2 + (e.z - this.pz) ** 2;
        if (d < range * range) cand.push(e);
      });
      if (this.boss && (this.boss.x - this.px) ** 2 + (this.boss.z - this.pz) ** 2 < range * range) cand.push(this.boss);
      if (cand.length) {
        const shots = L.evoGulel ? 4 : L.gulel >= 6 ? 3 : L.gulel >= 3 ? 2 : 1;
        cand.sort((a, b) => ((a.x - this.px) ** 2 + (a.z - this.pz) ** 2) - ((b.x - this.px) ** 2 + (b.z - this.pz) ** 2));
        for (let s = 0; s < shots; s++) {
          const tgt = cand[s % cand.length];
          const dx = tgt.x - this.px, dz = tgt.z - this.pz, l = Math.hypot(dx, dz) || 1;
          const spread = s === 0 ? 0 : (s % 2 ? 0.12 : -0.12) * (cand.length > s ? 0 : 1);
          const ang = Math.atan2(dx, dz) + spread;
          if (this.shots.length < MAX_P) {
            const sp = L.evoGulel ? 40 : 22;
            this.shots.push({ x: this.px, y: py + 1.0, z: this.pz, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, life: range / sp + 0.1, dmg: 9 + 4 * (L.gulel - 1), pierce: L.gulel >= 5 ? 1 : 0, hit: [], marble: false, c: L.evoGulel ? BOOM : WHITE });
          }
          if (s === 0) this.pFace = Math.atan2(dx / l, dz / l);
        }
        sfx.shoot();
        this.shootT = 0.22;
        this.gulelCd = 0.72 * Math.pow(0.87, L.gulel - 1);
      }
    }
    // Kanche: radial bursts of marbles
    if (L.kanche > 0) {
      this.kancheCd -= dt;
      if (this.kancheCd <= 0) {
        this.kancheCd = 2.6 - 0.25 * L.kanche;
        const n = 6 + 2 * L.kanche, off = Math.random() * Math.PI;
        for (let k = 0; k < n && this.shots.length < MAX_P; k++) {
          const a = off + (k / n) * Math.PI * 2;
          this.shots.push({ x: this.px, y: py + 0.7, z: this.pz, vx: Math.sin(a) * 15, vz: Math.cos(a) * 15, life: 0.5, dmg: 6 + 3 * L.kanche, pierce: L.kanche >= 4 ? 1 : 0, hit: [], marble: true, c: MARBLE_COLORS[k % MARBLE_COLORS.length] });
        }
        sfx.shoot();
      }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
      const sc = this.world.cellOf(s.x, s.z);
      let dead = s.life <= 0 || this.world.heightAt(s.x, s.z) > s.y || (sc >= 0 && this.world.solid[sc] === 1);
      if (!dead) {
        const hitOne = (e: Enemy) => {
          if (dead || s.hit.includes(e)) return;
          const rr = e.r * e.scale * 0.8 + 0.25;
          if ((e.x - s.x) ** 2 + (e.z - s.z) ** 2 < rr * rr) {
            s.hit.push(e);
            const l = Math.hypot(s.vx, s.vz);
            this.damage(e, s.dmg, (s.vx / l) * 2.5, (s.vz / l) * 2.5);
            this.burst(s.x, s.y, s.z, s.marble ? s.c.getHex() : 0xd8d2c4, 3, 2, 0.6);
            if (s.c === BOOM) {
              const gy = this.world.surfaceAt(s.x, s.z);
              this.ring(s.x, gy + 0.15, s.z, 0xffa040, 0.2, 1.8, 0.25);
              this.burst(s.x, s.y, s.z, 0xffb020, 5, 4, 0.5, 8);
              const bx = s.x, bz = s.z, bd = s.dmg * 0.6;
              this.inRadius(bx, bz, 1.7, o => { if (o !== e) this.damage(o, bd, 0, 0); });
            }
            if (s.pierce-- <= 0) dead = true;
          }
        };
        this.near(s.x, s.z, 1.4, hitOne);
        if (this.boss && this.boss.hp > 0) hitOne(this.boss);
      }
      if (dead) this.shots.splice(i, 1);
    }

    // Mosquito bat: rackets orbit the player
    const nb = Math.min(4, L.bat);
    if (nb > 0) {
      const rad = 2.3 + (L.bat >= 5 ? 0.7 : 0);
      this.batAng += dt * (2.6 + 0.3 * L.bat);
      const dmg = 6 + 2 * L.bat;
      for (let k = 0; k < 4; k++) {
        const r = this.rackets[k];
        r.visible = k < nb;
        if (k >= nb) continue;
        const a = this.batAng + (k / nb) * Math.PI * 2;
        const x = this.px + Math.sin(a) * rad, z = this.pz + Math.cos(a) * rad;
        r.position.set(x, py + 1.0, z);
        r.rotation.set(0, a + Math.PI / 2, 0.25);
        this.inRadius(x, z, 0.6, e => {
          if (e.batCd > 0) return;
          e.batCd = 0.45;
          const dx = e.x - this.px, dz = e.z - this.pz, l = Math.hypot(dx, dz) || 1;
          this.damage(e, e.kind === Kind.Mosq ? dmg * 2 : dmg, (dx / l) * 3, (dz / l) * 3);
          this.burst(x, py + 1, z, 0xfff27a, 3, 3, 0.5, 4);
          sfx.zap();
          if (L.evoBat) {
            let n = 0;
            const from = e;
            this.near(from.x, from.z, 4, o => {
              if (o === from || n >= 2 || o.hp <= 0) return;
              n++;
              this.bolt(from.x, from.y + 0.6, from.z, o.x, o.y + 0.5, o.z, 0.14);
              this.damage(o, dmg, 0, 0);
            });
          }
        });
      }
    }

    // Coil smoke aura
    if (L.coil > 0) {
      const rad = (2.0 + 0.35 * L.coil) * (L.evoCoil ? 1.6 : 1);
      this.coilCd -= dt;
      if (L.evoCoil) this.hp = Math.min(this.maxHp, this.hp + 1.2 * dt);
      if (Math.random() < dt * 8) {
        const a = Math.random() * Math.PI * 2, rr = Math.random() * rad;
        this.bits.length < MAX_FX && this.bits.push({ x: this.px + Math.sin(a) * rr, y: py + 0.3, z: this.pz + Math.cos(a) * rr, vx: 0, vy: 1.2, vz: 0, life: 1.2, max: 1.2, c: new THREE.Color(0xbfc7c2), s: 1.3, g: -0.5 });
      }
      if (this.coilCd <= 0) {
        this.coilCd = 0.5;
        const dmg = (5 + 3 * L.coil) * 0.5;
        this.ring(this.px, py + 0.15, this.pz, 0x3a6a32, rad * 0.6, rad, 0.5);
        this.inRadius(this.px, this.pz, rad, e => {
          if (L.evoCoil && e.kind !== Kind.Boss) e.slow = 0.7;
          this.damage(e, e.kind === Kind.Mosq ? dmg * 2 : dmg, 0, 0);
        });
      }
    }

    // Chappal: thrown out and back
    if (L.chappal > 0) {
      this.chappalCd -= dt;
      if (this.chappalCd <= 0) {
        const tgt = this.nearest(this.px, this.pz, 12);
        const base = tgt ? Math.atan2(tgt.x - this.px, tgt.z - this.pz) : this.pFace;
        const n = L.chappal >= 4 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const a = base + (k === 0 ? 0 : Math.PI);
          this.chappals.push({ x: this.px, z: this.pz, y: py + 0.9, dx: Math.sin(a), dz: Math.cos(a), t: 0, out: 0.55 + 0.05 * L.chappal, back: false, dmg: 12 + 5 * L.chappal, hit: new Map() });
        }
        this.chappalCd = 2.4 - 0.2 * L.chappal;
        sfx.whoosh();
      }
    }
    for (let i = this.chappals.length - 1; i >= 0; i--) {
      const c = this.chappals[i];
      c.t += dt;
      const spd = 16;
      if (!c.back && c.t >= c.out) c.back = true;
      if (c.back) {
        const dx = this.px - c.x, dz = this.pz - c.z, l = Math.hypot(dx, dz);
        if (l < 0.8 || c.t > 3) { this.chappals.splice(i, 1); continue; }
        c.x += (dx / l) * spd * dt; c.z += (dz / l) * spd * dt;
      } else {
        const slow = 1 - (c.t / c.out) * 0.5;
        c.x += c.dx * spd * slow * dt; c.z += c.dz * spd * slow * dt;
      }
      c.y = this.world.heightAt(c.x, c.z) + 0.9;
      for (const [e, cd] of c.hit) { if (cd - dt <= 0) c.hit.delete(e); else c.hit.set(e, cd - dt); }
      this.inRadius(c.x, c.z, 0.7, e => {
        if (c.hit.has(e)) return;
        c.hit.set(e, 0.35);
        this.damage(e, c.dmg, c.dx * 3, c.dz * 3);
        this.burst(c.x, c.y, c.z, 0x3a72c8, 3, 3, 0.5);
      });
    }

    // Bijli: chain lightning
    if (L.bijli > 0) {
      this.bijliCd -= dt;
      if (this.bijliCd <= 0) {
        const cand: Enemy[] = [];
        this.near(this.px, this.pz, 12, e => cand.push(e));
        if (this.boss && this.boss.hp > 0) cand.push(this.boss);
        if (cand.length) {
          this.bijliCd = 3.4 - 0.35 * L.bijli;
          let cur = cand[Math.floor(Math.random() * cand.length)];
          const dmg = 22 + 10 * L.bijli;
          const hitSet = new Set<Enemy>();
          this.bolt(cur.x + 1, cur.y + 14, cur.z - 1, cur.x, cur.y + 0.4, cur.z, 0.22);
          this.ring(cur.x, this.world.surfaceAt(cur.x, cur.z) + 0.1, cur.z, 0xfff0a0, 0.3, 1.6, 0.3);
          for (let k = 0; k < 2 + L.bijli; k++) {
            hitSet.add(cur);
            this.damage(cur, dmg, 0, 0);
            this.burst(cur.x, cur.y + 0.4, cur.z, 0xfff6a0, 4, 4, 0.5, 4);
            let next: Enemy | null = null, nd = 5 * 5;
            const from = cur;
            this.near(from.x, from.z, 5, e => {
              if (hitSet.has(e)) return;
              const d = (e.x - from.x) ** 2 + (e.z - from.z) ** 2;
              if (d < nd) { nd = d; next = e; }
            });
            if (!next) break;
            const nx = next as Enemy;
            this.bolt(from.x, from.y + 0.5, from.z, nx.x, nx.y + 0.5, nx.z, 0.16);
            cur = nx;
          }
          this.flashT = Math.max(this.flashT, 0.06);
          sfx.bolt();
        }
      }
    }

    // Patakha: crackers into crowds
    if (L.patakha > 0) {
      this.patakhaCd -= dt;
      if (this.patakhaCd <= 0) {
        // pick the enemy with the most neighbours among a few random ones
        const cand: Enemy[] = [];
        this.near(this.px, this.pz, 11, e => cand.push(e));
        if (cand.length) {
          this.patakhaCd = 3.6 - 0.3 * L.patakha;
          let best = cand[0], bn = -1;
          for (let k = 0; k < 6; k++) {
            const e = cand[Math.floor(Math.random() * cand.length)];
            let n = 0;
            this.near(e.x, e.z, 2.5, () => n++);
            if (n > bn) { bn = n; best = e; }
          }
          const count = L.patakha >= 5 ? 2 : 1;
          for (let k = 0; k < count; k++) {
            const tx = best.x + (k ? (Math.random() - 0.5) * 4 : 0), tz = best.z + (k ? (Math.random() - 0.5) * 4 : 0);
            this.crackers.push({ x0: this.px, z0: this.pz, x1: tx, z1: tz, t: 0, dur: 0.6, dmg: 20 + 10 * L.patakha, r: 2.2 + 0.3 * L.patakha });
          }
          sfx.whoosh();
        }
      }
    }
    for (let i = this.crackers.length - 1; i >= 0; i--) {
      const c = this.crackers[i];
      c.t += dt;
      if (c.t >= c.dur) {
        const y = this.world.surfaceAt(c.x1, c.z1);
        this.ring(c.x1, y + 0.2, c.z1, 0xffa040, 0.3, c.r * 1.2, 0.35);
        this.ring(c.x1, y + 0.25, c.z1, 0xffe080, 0.2, c.r * 0.8, 0.25);
        this.burst(c.x1, y + 0.6, c.z1, 0xffb020, 12, 7, 0.6, 8);
        this.burst(c.x1, y + 0.6, c.z1, 0xd23a2a, 8, 6, 0.5, 8);
        this.inRadius(c.x1, c.z1, c.r, e => {
          const dx = e.x - c.x1, dz = e.z - c.z1, l = Math.hypot(dx, dz) || 1;
          this.damage(e, c.dmg, (dx / l) * 5, (dz / l) * 5);
        });
        this.shake = Math.max(this.shake, 0.15);
        sfx.boom();
        this.crackers.splice(i, 1);
      }
    }

    // Chhata: shield recharge
    if (L.chhata > 0) this.chhataCd = Math.max(0, this.chhataCd - dt);
  }

  // ---------- update ----------
  private updatePlayer(dt: number): void {
    const [mx, my] = this.input.move();
    const moving = mx !== 0 || my !== 0;
    if (moving) {
      this.moveTime += dt;
      if (this.moveTime > 1.2 && this.ui.hintVisible) this.ui.hideHint();
    }
    const depth = this.world.depthAt(this.px, this.pz);
    let spd = 5.4 * (1 + 0.1 * this.ups.boots) * this.spdMul;
    if (depth > 0.15) spd *= Math.max(0.5, 0.75 - depth * 0.12) + 0.06 * this.ups.boots;
    // dash: a quick burst you cannot be hit during
    this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.input.dashQueued) {
      this.input.dashQueued = false;
      if (this.dashCd <= 0) {
        this.dashT = 0.24; this.dashCd = 2.4;
        if (!moving) { this.dashDir = [Math.sin(this.pFace), Math.cos(this.pFace)]; } else this.dashDir = [mx, my];
        sfx.whoosh();
      }
    }
    let ax = mx, ay = my;
    if (this.dashT > 0) {
      this.dashT -= dt;
      const l = Math.hypot(this.dashDir[0], this.dashDir[1]) || 1;
      ax = this.dashDir[0] / l; ay = this.dashDir[1] / l;
      spd = 17;
      this.hitCd = Math.max(this.hitCd, 0.1);
      const yy = this.world.heightAt(this.px, this.pz);
      if (this.bits.length < MAX_FX) this.bits.push({ x: this.px, y: yy + 0.8 + Math.random() * 0.6, z: this.pz, vx: 0, vy: 0.3, vz: 0, life: 0.3, max: 0.3, c: new THREE.Color(0xbfe6ff), s: 0.8, g: 0 });
      this.pFace = Math.atan2(ax, ay);
    }
    // splashes when walking through water
    this.stepCd -= dt;
    if (moving && depth > 0.1 && this.stepCd <= 0) {
      this.stepCd = 0.22;
      const wt = this.world.surfaceAt(this.px, this.pz);
      this.ring(this.px, wt + 0.03, this.pz, 0x9ac0d0, 0.2, 1.1, 0.5);
      this.burst(this.px, wt + 0.1, this.pz, 0xcfe6f0, 3, 2, 0.4, 10);
    }
    let nx = this.px + ax * spd * dt, nz = this.pz + ay * spd * dt;
    const w = this.world;
    const cellNow = w.cellOf(this.px, this.pz);
    const blockedHard = (x: number, z: number) => { const c = w.cellOf(x, z); return c >= 0 && c !== cellNow && w.hard(c); };
    if (blockedHard(nx, this.pz)) nx = this.px;
    if (blockedHard(nx, nz)) nz = this.pz;
    this.px = Math.max(-HALF + 0.6, Math.min(HALF - 0.6, nx));
    this.pz = Math.max(-HALF + 0.6, Math.min(HALF - 0.6, nz));
    if (moving && this.gulelCd > 0.15) this.pFace = Math.atan2(mx, my);
    if (moving) this.pWalk += dt * spd * 2.2;

    // sandbags
    const cell = w.cellOf(this.px, this.pz);
    if (this.input.bag() && this.bags > 0 && cell !== this.lastBagCell) {
      if (w.placeWall(cell)) {
        this.bags--;
        sfx.bag();
        this.bagT = 0.3;
        const [cx, cz] = w.cellCenter(cell);
        this.burst(cx, w.heightAt(cx, cz) + 0.3, cz, 0xcaa56a, 8, 3, 0.9);
        if (!this.placedFirstBag) { this.placedFirstBag = true; save('placedBag', true); this.ui.stopBagPulse(); }
      }
      this.lastBagCell = cell;
    }
    if (!this.input.bag()) this.lastBagCell = -1;

    // regen + hurt
    if (this.ups.haldi > 0) this.hp = Math.min(this.maxHp, this.hp + 0.5 * this.ups.haldi * dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.hitCd = Math.max(0, this.hitCd - dt);
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b || !b.boss) return;
    const s = b.boss, w = this.world;
    b.flash = Math.max(0, b.flash - dt);
    b.batCd = Math.max(0, b.batCd - dt);
    b.atk = Math.max(0, b.atk - dt);
    s.at += dt;
    s.summon -= dt;
    let dx = this.px - b.x, dz = this.pz - b.z;
    const dist = Math.hypot(dx, dz) || 1;
    dx /= dist; dz /= dist;
    const ground = () => w.surfaceAt(b.x, b.z);
    const reachPlayer = (r: number, d: number) => {
      if ((this.px - b.x) ** 2 + (this.pz - b.z) ** 2 < r * r) this.hurtPlayer(d);
    };
    // keep up with a player who ran far away
    if (dist > this.spawnR + 6 && s.act === 'move') { b.x = this.px - dx * (this.spawnR - 2); b.z = this.pz - dz * (this.spawnR - 2); }

    if (s.type === 'frogKing') {
      if (s.act === 'move') {
        b.face = Math.atan2(dx, dz);
        if (b.hopT > 0) {
          b.hopT -= dt;
          b.x += b.hx * b.spd * dt; b.z += b.hz * b.spd * dt;
          b.y = ground() + Math.sin((1 - b.hopT / 0.5) * Math.PI) * 1.2;
        } else {
          b.y = ground();
          b.hop -= dt;
          if (b.hop <= 0) {
            s.hops++;
            if (s.hops % 4 === 0) {
              s.act = 'tele'; s.at = 0; s.tx = this.px; s.tz = this.pz; s.sx = b.x; s.sz = b.z;
              this.ring(s.tx, w.surfaceAt(s.tx, s.tz) + 0.1, s.tz, 0xff3a2a, 0.5, 3.6, 0.95);
              sfx.warn();
            } else { b.hopT = 0.5; b.hop = 1.0; b.hx = dx; b.hz = dz; }
          }
        }
      } else if (s.act === 'tele') {
        b.y = ground();
        if (s.at > 0.9) { s.act = 'leap'; s.at = 0; }
      } else if (s.act === 'leap') {
        const f = Math.min(1, s.at / 0.7);
        b.x = s.sx + (s.tx - s.sx) * f; b.z = s.sz + (s.tz - s.sz) * f;
        b.y = w.surfaceAt(b.x, b.z) + Math.sin(f * Math.PI) * 7;
        if (f >= 1) {
          s.act = 'move'; b.hop = 1.2;
          const y = w.surfaceAt(b.x, b.z);
          this.ring(b.x, y + 0.2, b.z, 0xc8a070, 0.6, 4.2, 0.5);
          this.burst(b.x, y + 0.3, b.z, 0x7a5a3a, 18, 6, 1);
          this.shake = Math.max(this.shake, 0.6);
          sfx.boom();
          reachPlayer(3.6, 20);
          for (let k = 0; k < 3; k++) this.spawn(Kind.Frog, undefined, undefined, [b.x + (Math.random() - 0.5) * 5, b.z + (Math.random() - 0.5) * 5]);
        }
      }
      if (s.summon <= 0) { s.summon = 9; sfx.croak(); for (let k = 0; k < 5; k++) this.spawn(Kind.Frog, undefined, undefined, [b.x + (Math.random() - 0.5) * 6, b.z + (Math.random() - 0.5) * 6]); }
    } else if (s.type === 'queen') {
      const fly = 2.4;
      if (s.act === 'move') {
        const wob = Math.sin(this.t * 2) * 0.6;
        b.x += (dx - dz * wob) * b.spd * dt; b.z += (dz + dx * wob) * b.spd * dt;
        b.face = Math.atan2(dx, dz);
        if (s.at > 4.5) { s.act = 'tele'; s.at = 0; sfx.warn(); }
      } else if (s.act === 'tele') {
        b.face = Math.atan2(dx, dz);
        b.flash = Math.sin(s.at * 30) > 0 ? 0.05 : 0;
        if (s.at > 0.7) { s.act = 'dash'; s.at = 0; s.tx = dx; s.tz = dz; sfx.whoosh(); }
      } else if (s.act === 'dash') {
        b.x += s.tx * 19 * dt; b.z += s.tz * 19 * dt;
        if (Math.random() < 0.6) this.burst(b.x, b.y, b.z, 0x9a2f3a, 1, 1, 0.6, 2);
        if (s.at > 0.55) { s.act = 'move'; s.at = 0; }
      }
      b.y = w.surfaceAt(b.x, b.z) + fly + Math.sin(this.t * 5) * 0.25;
      if (s.summon <= 0) { s.summon = 6; sfx.warn(); for (let k = 0; k < 9; k++) this.spawn(Kind.Mosq, undefined, undefined, [b.x + (Math.random() - 0.5) * 4, b.z + (Math.random() - 0.5) * 4]); }
    } else {
      if (s.act === 'move') {
        b.x += dx * b.spd * dt; b.z += dz * b.spd * dt;
        b.face = Math.atan2(dx, dz);
        if (s.at > 5.5) { s.act = 'tele'; s.at = 0; sfx.warn(); }
      } else if (s.act === 'tele') {
        b.face = Math.atan2(dx, dz);
        if (s.at > 0.6) { s.act = 'dash'; s.at = 0; s.tx = dx; s.tz = dz; }
      } else if (s.act === 'dash') {
        b.x += s.tx * 15 * dt; b.z += s.tz * 15 * dt;
        if (Math.random() < 0.5) this.burst(b.x, b.y + 0.2, b.z, 0xb8a070, 1, 2, 0.6);
        if (s.at > 0.8) {
          s.act = 'move'; s.at = 0;
          const y = w.surfaceAt(b.x, b.z);
          this.ring(b.x, y + 0.2, b.z, 0xffa070, 0.5, 3.4, 0.4);
          this.shake = Math.max(this.shake, 0.4);
          sfx.boom();
          reachPlayer(3.4, 18);
        }
      }
      b.y = w.surfaceAt(b.x, b.z);
      if (s.summon <= 0) { s.summon = 10; for (let k = 0; k < 4; k++) this.spawn(Kind.Crab, undefined, undefined, [b.x + (Math.random() - 0.5) * 5, b.z + (Math.random() - 0.5) * 5]); }
    }
    b.x = Math.max(-HALF + 1, Math.min(HALF - 1, b.x + b.kx * dt));
    b.z = Math.max(-HALF + 1, Math.min(HALF - 1, b.z + b.kz * dt));
    b.kx *= Math.pow(0.001, dt); b.kz *= Math.pow(0.001, dt);
    const reach = b.r * b.scale + 0.5;
    if (b.atk <= 0 && s.act !== 'leap' && (b.x - this.px) ** 2 + (b.z - this.pz) ** 2 < reach * reach) {
      b.atk = 0.9;
      this.hurtPlayer(b.dmg);
    }
    this.ui.bossBar(T[('bossName_' + s.type) as 'bossName_frogKing'], b.hp / s.maxHp);
  }

  private updateEnemies(dt: number): void {
    const w = this.world;
    const time = this.t;
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      e.batCd = Math.max(0, e.batCd - dt);
      e.atk = Math.max(0, e.atk - dt);
      let dx = this.px - e.x, dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      dx /= dist; dz /= dist;
      let vx = 0, vz = 0;
      if (e.kind === Kind.Mosq) {
        const wob = Math.sin(time * 4 + e.seed) * 0.55;
        vx = (dx - dz * wob) * e.spd;
        vz = (dz + dx * wob) * e.spd;
        e.face = Math.atan2(dx, dz);
      } else if (e.kind === Kind.Rat) {
        const wet = w.depthAt(e.x, e.z) > 0.25 ? 0.6 : 1;
        const wob = Math.sin(time * 7 + e.seed) * 0.25;
        vx = (dx - dz * wob) * e.spd * wet; vz = (dz + dx * wob) * e.spd * wet;
        e.face = Math.atan2(vx, vz);
      } else if (e.kind === Kind.Crab) {
        vx = dx * e.spd; vz = dz * e.spd;
        e.face = Math.atan2(dx, dz) + Math.PI / 2;
      } else {
        if (e.hopT > 0) {
          e.hopT -= dt;
          const wet = w.depthAt(e.x, e.z) > 0.2 ? 1.4 : 1;
          vx = e.hx * e.spd * wet; vz = e.hz * e.spd * wet;
        } else {
          e.hop -= dt;
          if (e.hop <= 0) {
            e.hopT = e.kind === Kind.Big ? 0.5 : 0.36;
            e.hop = (e.kind === Kind.Big ? 1.1 : 0.7) + Math.random() * 0.35;
            e.hx = dx; e.hz = dz;
            e.face = Math.atan2(dx, dz);
          }
        }
      }
      if (e.slow && e.slow > 0) { e.slow -= dt; vx *= 0.45; vz *= 0.45; }
      vx += e.kx; vz += e.kz;
      e.kx *= Math.pow(0.0005, dt); e.kz *= Math.pow(0.0005, dt);
      let nx = e.x + vx * dt, nz = e.z + vz * dt;
      if (e.kind !== Kind.Mosq) {
        const here = w.cellOf(e.x, e.z);
        const bl = (x: number, z: number) => { const c = w.cellOf(x, z); return c >= 0 && c !== here && (w.wall[c] === 1 || w.hard(c)); };
        if (bl(nx, e.z)) nx = e.x;
        if (bl(nx, nz)) nz = e.z;
      }
      e.x = Math.max(-HALF + 0.3, Math.min(HALF - 0.3, nx));
      e.z = Math.max(-HALF + 0.3, Math.min(HALF - 0.3, nz));
      const surf = w.surfaceAt(e.x, e.z);
      if (e.kind === Kind.Mosq) e.y = surf + 1.1 + Math.sin(time * 6 + e.seed) * 0.15;
      else if (e.kind === Kind.Rat) e.y = surf + Math.abs(Math.sin(time * 14 + e.seed)) * 0.08;
      else if (e.kind === Kind.Crab) e.y = surf + Math.abs(Math.sin(time * 9 + e.seed)) * 0.05;
      else {
        const hopDur = e.kind === Kind.Big ? 0.5 : 0.36;
        const ph = e.hopT > 0 ? 1 - e.hopT / hopDur : 0;
        e.y = surf + Math.sin(ph * Math.PI) * 0.6 * Math.sqrt(e.scale);
      }
      // contact
      const reach = e.r * e.scale + 0.4;
      if (e.atk <= 0 && this.hitCd <= 0 && (e.x - this.px) ** 2 + (e.z - this.pz) ** 2 < reach * reach) {
        e.atk = 0.8;
        this.hurtPlayer(e.dmg);
        if (e.kind === Kind.Mosq) this.burst(this.px, w.heightAt(this.px, this.pz) + 1.3, this.pz, 0xd94a3a, 3, 2, 0.5);
      }
    }
    this.buildGrid();
    // separation within each kind group
    for (const e of this.enemies) {
      const fly = e.kind === Kind.Mosq;
      this.near(e.x, e.z, 1.5, o => {
        if (o === e || (o.kind === Kind.Mosq) !== fly) return;
        const ddx = e.x - o.x, ddz = e.z - o.z;
        const rr = (e.r * e.scale + o.r * o.scale) * 0.9;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < rr * rr && d2 > 0.0001) {
          const d = Math.sqrt(d2), push = (rr - d) * 0.5;
          const wE = e.kind === Kind.Big ? 0.2 : 1;
          e.x += (ddx / d) * push * wE; e.z += (ddz / d) * push * wE;
        }
      });
    }
    // remove dead / very far
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const far = (e.x - this.px) ** 2 + (e.z - this.pz) ** 2 > (this.spawnR + 14) ** 2;
      if (e.hp <= 0 || far) {
        this.enemies[i] = this.enemies[this.enemies.length - 1];
        this.enemies.pop();
      }
    }
  }

  private updatePickups(dt: number): void {
    const mag = 2.3 * (1 + 0.45 * this.ups.magnet) * (1 + 0.05 * this.ups.lassi) * this.magMul;
    const py = this.world.heightAt(this.px, this.pz);
    const xpMul = 1 + 0.2 * this.ups.lassi;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.t += dt;
      const dx = this.px - c.x, dz = this.pz - c.z, d = Math.hypot(dx, dz);
      if (d < mag) c.pull = true;
      if (c.pull) {
        const s = Math.min(d, (8 + c.t * 2) * dt);
        c.x += (dx / (d || 1)) * s; c.z += (dz / (d || 1)) * s;
      }
      c.y = this.world.surfaceAt(c.x, c.z) + 0.45 + Math.sin(c.t * 3) * 0.08;
      if (d < 0.6) {
        this.xp += c.v * xpMul;
        sfx.coin();
        this.coins.splice(i, 1);
      }
    }
    while (this.xp >= this.need) {
      this.xp -= this.need;
      this.level++;
      this.need = 8 + (this.level - 1) * 6;
      this.pendingLevels++;
    }
    for (let i = this.picks.length - 1; i >= 0; i--) {
      const p = this.picks[i];
      p.t += dt; p.life -= dt;
      if ((p.x - this.px) ** 2 + (p.z - this.pz) ** 2 < 1.5 * 1.5) {
        if (p.type === 'bag') { this.bags += 3; sfx.bag(); this.ring(p.x, py + 0.2, p.z, 0xcaa56a, 0.3, 1.6, 0.4); this.ui.toast(`${T.bagsGot} 3`); }
        else if (p.type === 'heal') { this.hp = Math.min(this.maxHp, this.hp + 30); sfx.levelUp(); this.ring(p.x, py + 0.2, p.z, 0xff6a8a, 0.3, 1.8, 0.4); this.ui.toast(`${T.healed} 30`); }
        else this.openChest(p);
        this.picks.splice(i, 1);
        continue;
      }
      if (p.life <= 0) this.picks.splice(i, 1);
    }
    this.bagSpawnCd -= dt;
    if (this.bagSpawnCd <= 0 && this.picks.filter(p => p.type === 'bag').length < 3) {
      this.bagSpawnCd = this.twist === 'fewBags' ? 30 : 16;
      for (let k = 0; k < 20; k++) {
        const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 7;
        const x = this.px + Math.sin(a) * r, z = this.pz + Math.cos(a) * r;
        const c = this.world.cellOf(x, z);
        if (c < 0 || this.world.blocked(x, z) || this.world.wet[c] > 0.3) continue;
        this.picks.push({ x, z, life: 30, t: 0, type: 'bag' });
        break;
      }
    }
  }

  private openChest(p: Pick): void {
    const py = this.world.heightAt(p.x, p.z);
    this.ring(p.x, py + 0.2, p.z, 0xffe080, 0.4, 5, 0.7);
    this.burst(p.x, py + 1, p.z, 0xf5c542, 30, 7, 1);
    sfx.chest();
    this.bags += 10;
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5);
    const got: string[] = [];
    for (let k = 0; k < 2; k++) {
      const id = this.autoChoice();
      if (!id) break;
      this.applyUpgrade(id);
      got.push(`${upName(id)} ${T.lv} ${this.ups[id]}`);
    }
    this.ui.say(T.chest, 2);
    this.ui.toast(`${T.free}: ${got.join(', ')} · ${T.bagsGot} 10`, 3.5);
  }

  private updateWater(dt: number): void {
    const w = this.world;
    const at = this.map.levelAt * (this.twist === 'fastWater' ? 0.82 : 1);
    const k = Math.min(1, this.t / at);
    w.level = 0.05 + (this.map.levelTop - 0.05) * Math.pow(k, 1.5);
    w.updateFlood(dt);
    w.updateWater(dt);
    this.ripples(dt);
    // home danger
    const gw = w.gharWet();
    const wet = gw > 0.45;
    if (wet) {
      this.homeMeter = Math.min(1, this.homeMeter + dt / 12);
      this.warnCd -= dt;
      if (this.warnCd <= 0) { this.warnCd = 3; sfx.warn(); this.ui.say(T.homeDanger, 1.6); }
    } else this.homeMeter = Math.max(0, this.homeMeter - dt / 25);
    this.homeWet = wet;
  }
  private homeWet = false;

  private ripples(dt: number): void {
    const w = this.world;
    const n = (this.heavy > 0 ? 50 : 22) * dt * 2;
    for (let k = 0; k < n; k++) {
      if (Math.random() > 0.5) continue;
      const x = this.px + (Math.random() - 0.5) * 34, z = this.pz + (Math.random() - 0.5) * 30;
      const c = w.cellOf(x, z);
      if (c < 0) continue;
      if (w.wet[c] >= 0.6) this.ring(x, w.waterTop(c) + 0.02, z, 0x6f8f9a, 0.05, 0.45, 0.6);
      else if (Math.random() < 0.3 && this.bits.length < MAX_FX - 40) {
        // little splashes on dry ground
        const y = w.heightAt(x, z) + 0.05;
        this.bits.push({ x, y, z, vx: (Math.random() - 0.5), vy: 2.2, vz: (Math.random() - 0.5), life: 0.25, max: 0.3, c: new THREE.Color(0xcfe0ea), s: 0.35, g: 14 });
      }
    }
  }

  private updateFx(dt: number): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.life -= dt;
      if (b.life <= 0) { this.bits[i] = this.bits[this.bits.length - 1]; this.bits.pop(); continue; }
      b.vy -= b.g * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const floor = this.world.surfaceAt(b.x, b.z);
      if (b.y < floor) { b.y = floor; b.vy *= -0.3; b.vx *= 0.6; b.vz *= 0.6; }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings[i] = this.rings[this.rings.length - 1]; this.rings.pop(); }
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
    this.shake = Math.max(0, this.shake - dt * 1.8);
    // rain
    const p = this.rainPos;
    const fall = (22 + this.stormK * 16) * dt;
    const n = p.length / 6;
    const wind = storm.uWind.value * 0.22;
    const show = this.state === 'over' && this.t >= RUN ? 0 : Math.floor(n * (0.3 + this.stormK * 0.7));
    for (let i = 0; i < n; i++) {
      if (i >= show) { p[i * 6 + 1] = p[i * 6 + 4] = -50; continue; }
      p[i * 6 + 1] -= fall; p[i * 6 + 4] -= fall;
      p[i * 6] += fall * wind; p[i * 6 + 3] = p[i * 6] + 0.9 * wind * 1.3;
      if (p[i * 6 + 4] < -1 || Math.abs(p[i * 6] - this.px) > 30 || Math.abs(p[i * 6 + 2] - this.pz) > 26) this.resetDrop(i, p[i * 6 + 4] < -40);
    }
    (this.rain.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    sfx.rain(0.25 + this.stormK * 0.75);
  }

  // ---------- level up ----------
  private applyUpgrade(id: UpgradeId): void {
    this.ups[id]++;
    if (isEvo(id)) {
      const py = this.world.heightAt(this.px, this.pz);
      this.ring(this.px, py + 0.2, this.pz, 0x9ad0ff, 0.5, 8, 0.8);
      this.burst(this.px, py + 1.5, this.pz, 0x9ad0ff, 30, 6, 0.9);
      this.ui.say(upName(id) + '!', 2.4);
      platform.happyTime();
    }
    if (id === 'chai') { this.maxHp += 20; this.hp = Math.min(this.maxHp, this.hp + 30); }
    if (id === 'bags') this.bags += 8;
  }

  /** Picks 3 options: owned weapons to grow, new weapons while there is room, and helpers. */
  private rollOptions(): UpgradeId[] {
    const pool = UPGRADES.filter(u => this.ups[u.id] < u.max && (!u.needs || Object.entries(u.needs).every(([k, v]) => this.ups[k as UpgradeId] >= (v as number))));
    const ownedW = WEAPONS.filter(w => this.ups[w] > 0).length;
    const weights = pool.map(u => {
      const lv = this.ups[u.id];
      if (isEvo(u.id)) return 6;
      const isW = WEAPONS.includes(u.id);
      if (u.id === 'bags') return this.bags < 6 ? 1.8 : 0.5;
      if (isW && lv === 0) return ownedW >= 5 ? 0.15 : 1.4;
      if (isW) return 1.3;
      return 0.9;
    });
    const picks: UpgradeId[] = [];
    while (picks.length < 3 && picks.length < pool.length) {
      let total = 0;
      pool.forEach((u, i) => { if (!picks.includes(u.id)) total += weights[i]; });
      let r = Math.random() * total;
      for (let i = 0; i < pool.length; i++) {
        if (picks.includes(pool[i].id)) continue;
        r -= weights[i];
        if (r <= 0) { picks.push(pool[i].id); break; }
      }
    }
    return picks;
  }

  /** What auto upgrade would choose: grow an owned weapon, else a new one, else a helper. */
  private autoChoice(): UpgradeId | null {
    const opts = this.rollOptions();
    if (!opts.length) return null;
    const score = (id: UpgradeId) => {
      const lv = this.ups[id];
      if (isEvo(id)) return 10;
      if (id === 'bags') return this.bags < 5 ? 5 : 0.5;
      if (id === 'chai' && this.hp < this.maxHp * 0.5) return 4;
      if (WEAPONS.includes(id)) return lv > 0 ? 3 + lv * 0.2 : 2.5;
      return 1.5;
    };
    return opts.sort((a, b) => score(b) - score(a))[0];
  }

  private levelUpReady(): void {
    const py = this.world.heightAt(this.px, this.pz);
    this.ring(this.px, py + 0.2, this.pz, 0xffe080, 0.4, 6, 0.5);
    // a push that clears some room
    this.near(this.px, this.pz, 6.5, e => {
      const dx = e.x - this.px, dz = e.z - this.pz, l = Math.hypot(dx, dz) || 1;
      if (l < 6) { e.kx += (dx / l) * 12; e.kz += (dz / l) * 12; }
    });
    this.burst(this.px, py + 1.2, this.pz, 0xf5c542, 14, 4, 0.7, 6);
    sfx.levelUp();
    if (this.autoUp) {
      // no pause: pick straight away and show a small note
      while (this.pendingLevels > 0) {
        const id = this.autoChoice();
        this.pendingLevels--;
        if (!id) break;
        this.applyUpgrade(id);
        this.ui.toast(`${T.levelUp} ${upName(id)} ${T.lv} ${this.ups[id]}`);
      }
      return;
    }
    const opts = this.rollOptions();
    this.lastOffer = opts;
    if (!opts.length) { this.pendingLevels = 0; return; }
    this.state = 'levelup';
    this.input.bagHeld = false;
    this.ui.showLevelUp(opts.map(id => ({ id, level: this.ups[id] })), this.pendingLevels, id => {
      this.applyUpgrade(id);
      this.pendingLevels--;
      this.ui.hidePanel();
      this.state = 'play';
      if (this.pendingLevels > 0) this.levelDelay = 0.35;
    });
  }

  private offerRevive(): void {
    this.state = 'revive';
    this.input.bagHeld = false;
    platform.gameplayStop();
    sfx.hurt();
    const cost = 150;
    this.ui.showRevive({ ad: platform.hasAds, cost, coins: meta.coins }, choice => {
      if (choice === 'ad') {
        this.state = 'ad';
        platform.rewarded().then(ok => { if (ok) this.doRevive(); else this.end(false, 'hp'); });
      } else if (choice === 'coins' && meta.spend(cost)) this.doRevive();
      else this.end(false, 'hp');
    });
  }

  private doRevive(): void {
    this.revived = true;
    this.hp = this.maxHp * 0.6;
    this.hitCd = 2.5;
    const py = this.world.heightAt(this.px, this.pz);
    this.ring(this.px, py + 0.2, this.pz, 0xfff0a0, 0.5, 9, 0.7);
    this.burst(this.px, py + 1.2, this.pz, 0xfff0a0, 30, 7, 0.8);
    this.near(this.px, this.pz, 8, e => {
      const dx = e.x - this.px, dz = e.z - this.pz, l = Math.hypot(dx, dz) || 1;
      if (l < 5) this.damage(e, 9999, 0, 0);
      else { e.kx += (dx / l) * 16; e.kz += (dz / l) * 16; }
    });
    sfx.levelUp();
    this.ui.hidePanel();
    this.state = 'play';
    platform.gameplayStart();
  }

  private end(win: boolean, reason: 'hp' | 'home' | 'win'): void {
    this.state = 'over';
    platform.gameplayStop();
    this.input.bagHeld = false;
    const land = this.world.dryFrac;
    const score = this.kills * 10 + Math.floor(this.t) * 5 + (win ? 2000 + Math.round(land * 100) * 20 : 0) + (this.bossKilled ? 3000 : 0);
    const id = this.map.id;
    const bestKey = this.dailyKey ? 'daily:' + this.dailyKey : 'best:' + id;
    const prevBest = load<number>(bestKey, id === 'gaon' && !this.dailyKey ? load<number>('best', 0) : 0);
    const newBest = score > prevBest;
    const best = Math.max(score, prevBest);
    if (newBest) save(bestKey, score);
    const earned = [win, win && land >= 0.4, this.bossKilled];
    const oldStars = load<boolean[]>('stars:' + id, [false, false, false]);
    const stars = oldStars.map((s, i) => s || earned[i]);
    if (!this.dailyKey) save('stars:' + id, stars);
    // coins for the gullak
    const starCount = earned.filter(Boolean).length;
    const coinsEarned = Math.round((Math.floor(this.kills / 4) + (win ? 100 : 0) + (this.bossKilled ? 80 : 0) + starCount * 20) * (this.dailyKey ? 1.5 : 1));
    meta.add(coinsEarned);
    this.earnedCoins = coinsEarned;
    if (newBest || this.bossKilled) platform.happyTime();
    if (win) {
      sfx.win();
      for (const e of this.enemies) this.burst(e.x, e.y, e.z, e.kind === Kind.Mosq ? 0x3a3340 : 0x5fae3b, 3, 3, 0.7);
      this.enemies.length = 0;
      if (this.boss) { this.bossMeshes[this.boss.boss!.type].visible = false; this.boss = null; this.ui.bossBar(null, 0); }
    } else sfx.lose();
    sfx.setIntensity(0);
    setTimeout(() => this.ui.showEnd({
      win, reason, time: this.t, kills: this.kills, land, score, best, newBest, earned, daily: !!this.dailyKey,
      coins: coinsEarned, total: meta.coins, ad: platform.hasAds,
    }, () => platform.rewarded().then(ok => { if (ok) meta.add(this.earnedCoins); return ok ? meta.coins : -1; })), win ? 900 : 600);
  }

  // ---------- render ----------
  private render(dt: number): void {
    const w = this.world;
    // player
    const py = w.heightAt(this.px, this.pz);
    this.player.visible = true;
    this.player.position.set(this.px, py, this.pz);
    const cur = this.player.rotation.y;
    let diff = this.pFace - cur;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.player.rotation.y = cur + diff * Math.min(1, dt * 14);
    const [mx, my] = this.input.move();
    const walking = this.state === 'play' && (mx !== 0 || my !== 0);
    this.animT += dt;
    const over = this.state === 'over';
    const won = over && this.t >= RUN && this.hp > 0;
    pose(this.rig, {
      t: this.animT, walk: this.pWalk, moving: walking, speed: Math.hypot(mx, my) * 5.4,
      shoot: this.shootT > 0 ? 1 - this.shootT / 0.22 : 0, hurt: Math.min(1, this.hurtT * 4), bag: this.bagT > 0 ? 1 - this.bagT / 0.3 : 0,
      dash: this.dashT > 0 ? 1 : 0, win: won ? 1 : 0, lose: over && !won ? this.endT : 0,
      inWater: Math.min(1, w.depthAt(this.px, this.pz) * 0.5),
    });
    this.pMat.emissive.setRGB(this.hurtT > 0 ? 0.6 : this.dashT > 0 ? 0.25 : 0, this.dashT > 0 ? 0.25 : 0, this.dashT > 0 ? 0.35 : 0);
    // sun and shadow camera follow the player
    this.sun.position.set(this.px - 12, py + 30, this.pz + 14);
    this.sun.target.position.set(this.px, py, this.pz);
    this.shield.visible = this.state !== 'menu' && this.ups.chhata > 0 && this.chhataCd <= 0;
    if (this.shield.visible) {
      this.shield.position.set(this.px, py + 0.2, this.pz);
      this.shield.rotation.y += dt * 0.8;
      (this.shield.material as THREE.MeshLambertMaterial).opacity = 0.2 + 0.08 * Math.sin(this.t * 4);
    }

    // camera
    if (this.posterCam) {
      this.camera.position.copy(this.posterCam.pos);
      this.camera.lookAt(this.posterCam.look);
    } else if (this.state === 'menu') {
      this.menuAng += dt * 0.12;
      const r = 30, a = this.menuAng;
      this.camera.position.set(Math.sin(a) * r, 22, Math.cos(a) * r);
      const aspect = this.camera.aspect;
      const pull = aspect < 1 ? 11 : 5;
      this.camera.lookAt(Math.sin(a) * pull, aspect < 1 ? -3 : 0, Math.cos(a) * pull);
    } else {
      const pitch = THREE.MathUtils.degToRad(56);
      const target = tmpV.set(this.px, py + 0.5, this.pz);
      const cx = target.x, cz = target.z + Math.cos(pitch) * this.camDist, cy = target.y + Math.sin(pitch) * this.camDist;
      const k = Math.min(1, dt * 6);
      const far = Math.hypot(this.camera.position.x - cx, this.camera.position.z - cz) > 20;
      if (far || this.camera.position.y < 1) this.camera.position.set(cx, cy, cz);
      this.camera.position.x += (cx - this.camera.position.x) * k;
      this.camera.position.y += (cy - this.camera.position.y) * k;
      this.camera.position.z += (cz - this.camera.position.z) * k;
      this.camera.lookAt(this.camera.position.x, this.camera.position.y - Math.sin(pitch) * this.camDist, this.camera.position.z - Math.cos(pitch) * this.camDist);
      if (this.shake > 0) {
        const s = this.shake * this.shake * 0.8;
        this.camera.position.x += (Math.random() - 0.5) * s;
        this.camera.position.y += (Math.random() - 0.5) * s;
      }
    }

    // enemies
    let nf = 0, nm = 0, ns = 0, nr = 0, nc = 0;
    const flashC = tmpC;
    for (const e of this.enemies) {
      tmpQ.setFromAxisAngle(UP, e.face);
      if (e.kind === Kind.Mosq) {
        tmpS.setScalar(e.scale);
        tmpM.compose(tmpV.set(e.x, e.y, e.z), tmpQ, tmpS);
        this.mosqMesh.setMatrixAt(nm, tmpM);
        this.mosqMesh.setColorAt(nm, e.flash > 0 ? flashC.setRGB(4, 4, 4) : WHITE);
        const flap = Math.sin(this.t * 60 + e.seed) * 0.6;
        tmpM2.makeRotationZ(flap).premultiply(tmpM);
        this.wingL.setMatrixAt(nm, tmpM2);
        tmpM2.makeRotationZ(-flap).premultiply(tmpM);
        this.wingR.setMatrixAt(nm, tmpM2);
        nm++;
      } else if (e.kind === Kind.Rat || e.kind === Kind.Crab) {
        const mesh = e.kind === Kind.Rat ? this.ratMesh : this.crabMesh;
        const idx = e.kind === Kind.Rat ? nr++ : nc++;
        tmpM.compose(tmpV.set(e.x, e.y, e.z), tmpQ, tmpS.setScalar(e.scale));
        mesh.setMatrixAt(idx, tmpM);
        mesh.setColorAt(idx, e.flash > 0 ? flashC.setRGB(4, 4, 4) : WHITE);
      } else {
        const hopDur = e.kind === Kind.Big ? 0.5 : 0.36;
        const ph = e.hopT > 0 ? 1 - e.hopT / hopDur : 0;
        const sq = e.hopT > 0 ? 1 + Math.sin(ph * Math.PI) * 0.18 : 1 - 0.06 * Math.max(0, Math.sin(this.t * 3 + e.seed));
        tmpS.set(e.scale / Math.sqrt(sq), e.scale * sq, e.scale / Math.sqrt(sq));
        tmpM.compose(tmpV.set(e.x, e.y, e.z), tmpQ, tmpS);
        this.frogMesh.setMatrixAt(nf, tmpM);
        if (e.flash > 0) flashC.setRGB(4, 4, 4);
        else if (e.kind === Kind.Big) flashC.setRGB(1.15, 0.78, 0.5);
        else flashC.copy(WHITE);
        this.frogMesh.setColorAt(nf, flashC);
        nf++;
      }
      if (!this.shadowsOn) {
        const sy = w.surfaceAt(e.x, e.z) + 0.03;
        const ss = e.r * e.scale * 2.2 * (e.kind === Kind.Mosq ? 0.6 : 1);
        tmpM.compose(tmpV.set(e.x, sy, e.z), tmpQ.identity(), tmpS.set(ss, 1, ss));
        this.shadowMesh.setMatrixAt(ns++, tmpM);
      }
    }
    // boss
    const b = this.boss;
    if (b && b.boss) {
      const g = this.bossMeshes[b.boss.type];
      g.position.set(b.x, b.y, b.z);
      g.rotation.y = b.face;
      let sx = b.scale, sy = b.scale;
      if (b.boss.act === 'tele') { const p = Math.sin(b.boss.at * 18) * 0.06; sy *= 0.88 + p; sx *= 1.06 - p; }
      g.scale.set(sx, sy, sx);
      const body = g.getObjectByName('body') as THREE.Mesh;
      (body.material as THREE.MeshLambertMaterial).emissive.setRGB(b.flash > 0 ? 0.8 : 0, b.flash > 0 ? 0.8 : 0, b.flash > 0 ? 0.8 : 0);
      if (b.boss.type === 'queen') {
        const flap = Math.sin(this.t * 40) * 0.6;
        (g.getObjectByName('wl') as THREE.Mesh).rotation.z = flap;
        (g.getObjectByName('wr') as THREE.Mesh).rotation.z = -flap;
        (body.material as THREE.MeshLambertMaterial).color.setRGB(1, 0.75, 1);
      }
      const sh = w.surfaceAt(b.x, b.z) + 0.04;
      const ss = b.r * b.scale * 2.4;
      tmpM.compose(tmpV.set(b.x, sh, b.z), tmpQ.identity(), tmpS.set(ss, 1, ss));
      this.shadowMesh.setMatrixAt(ns++, tmpM);
    }
    if (this.state !== 'menu' && !this.shadowsOn) {
      tmpM.compose(tmpV.set(this.px, w.surfaceAt(this.px, this.pz) + 0.03, this.pz), tmpQ.identity(), tmpS.set(1.3, 1, 1.3));
      this.shadowMesh.setMatrixAt(ns++, tmpM);
    }
    for (const [mesh, n] of [[this.frogMesh, nf], [this.mosqMesh, nm], [this.wingL, nm], [this.wingR, nm], [this.shadowMesh, ns], [this.ratMesh, nr], [this.crabMesh, nc]] as [THREE.InstancedMesh, number][]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // shots
    let n = 0;
    for (const s of this.shots) {
      tmpM.compose(tmpV.set(s.x, s.y, s.z), tmpQ.identity(), tmpS.setScalar(s.marble ? 0.9 : 1));
      this.shotMesh.setMatrixAt(n, tmpM);
      this.shotMesh.setColorAt(n, s.marble || s.c === BOOM ? s.c : tmpC.setRGB(0.62, 0.6, 0.56));
      n++;
    }
    this.shotMesh.count = n; this.shotMesh.instanceMatrix.needsUpdate = true;
    if (this.shotMesh.instanceColor) this.shotMesh.instanceColor.needsUpdate = true;

    n = 0;
    for (const c of this.chappals) {
      tmpQ.setFromAxisAngle(UP, c.t * 18);
      tmpM.compose(tmpV.set(c.x, c.y, c.z), tmpQ, tmpS.setScalar(1.3));
      this.chappalMesh.setMatrixAt(n++, tmpM);
    }
    this.chappalMesh.count = n; this.chappalMesh.instanceMatrix.needsUpdate = true;

    n = 0;
    for (const c of this.crackers) {
      const f = c.t / c.dur;
      const x = c.x0 + (c.x1 - c.x0) * f, z = c.z0 + (c.z1 - c.z0) * f;
      const y = w.heightAt(x, z) + 0.8 + Math.sin(f * Math.PI) * 3;
      tmpQ.setFromAxisAngle(tmpV.set(1, 0, 0), c.t * 12);
      tmpM.compose(tmpV.set(x, y, z), tmpQ, tmpS.setScalar(1));
      this.crackerMesh.setMatrixAt(n++, tmpM);
      if (Math.random() < 0.5) this.bits.length < MAX_FX && this.bits.push({ x, y: y + 0.3, z, vx: 0, vy: 0.5, vz: 0, life: 0.3, max: 0.3, c: new THREE.Color(0xffc040), s: 0.4, g: 0 });
    }
    this.crackerMesh.count = n; this.crackerMesh.instanceMatrix.needsUpdate = true;

    // coins and gems
    n = 0;
    let ng = 0;
    for (const c of this.coins) {
      tmpQ.setFromAxisAngle(UP, c.t * 3);
      if (c.v < 2) {
        tmpM.compose(tmpV.set(c.x, c.y, c.z), tmpQ, tmpS.setScalar(1));
        this.coinMesh.setMatrixAt(n++, tmpM);
      } else {
        tmpM.compose(tmpV.set(c.x, c.y + 0.1, c.z), tmpQ, tmpS.setScalar(c.v >= 5 ? 1.5 : 1.15));
        this.gemMesh.setMatrixAt(ng, tmpM);
        this.gemMesh.setColorAt(ng, tmpC.set(c.v >= 5 ? 0xc46aff : 0x4ad0ff));
        ng++;
      }
    }
    this.coinMesh.count = n; this.coinMesh.instanceMatrix.needsUpdate = true;
    this.gemMesh.count = ng; this.gemMesh.instanceMatrix.needsUpdate = true;
    if (this.gemMesh.instanceColor) this.gemMesh.instanceColor.needsUpdate = true;

    // pickups
    let nb = 0, nh = 0, nch = 0;
    for (const p of this.picks) {
      const blink = p.life < 6 && Math.sin(p.t * 16) < 0;
      const y = w.surfaceAt(p.x, p.z) + 0.25 + Math.sin(p.t * 3) * 0.15;
      tmpQ.setFromAxisAngle(UP, p.t * 1.5);
      if (p.type === 'bag') {
        tmpM.compose(tmpV.set(p.x, y, p.z), tmpQ, tmpS.setScalar(blink ? 0.001 : 1));
        this.bagMesh.setMatrixAt(nb++, tmpM);
        if (Math.random() < dt * 2.5) this.ring(p.x, y - 0.2, p.z, 0xe8c27a, 0.4, 1.3, 0.8);
      } else if (p.type === 'heal') {
        tmpM.compose(tmpV.set(p.x, y + 0.3, p.z), tmpQ, tmpS.setScalar(blink ? 0.001 : 1.8));
        this.healMesh.setMatrixAt(nh++, tmpM);
        if (Math.random() < dt * 2.5) this.ring(p.x, y - 0.2, p.z, 0xff6a8a, 0.4, 1.2, 0.8);
      } else if (nch < 2) {
        tmpM.compose(tmpV.set(p.x, w.surfaceAt(p.x, p.z), p.z), tmpQ.setFromAxisAngle(UP, Math.sin(p.t) * 0.3), tmpS.setScalar(1.4 + Math.sin(p.t * 4) * 0.05));
        this.chestMesh.setMatrixAt(nch++, tmpM);
        if (Math.random() < dt * 5) this.ring(p.x, y - 0.1, p.z, 0xffe080, 0.6, 2.2, 0.7);
      }
    }
    for (const [mesh, k] of [[this.bagMesh, nb], [this.healMesh, nh], [this.chestMesh, nch]] as [THREE.InstancedMesh, number][]) {
      mesh.count = k; mesh.instanceMatrix.needsUpdate = true;
    }

    // bits
    n = 0;
    for (const bt of this.bits) {
      const f = Math.min(1, bt.life / (bt.max * 0.5));
      tmpQ.setFromAxisAngle(UP, bt.life * 8);
      tmpM.compose(tmpV.set(bt.x, bt.y, bt.z), tmpQ, tmpS.setScalar(bt.s * f));
      this.bitMesh.setMatrixAt(n, tmpM);
      this.bitMesh.setColorAt(n, bt.c);
      n++;
    }
    this.bitMesh.count = n; this.bitMesh.instanceMatrix.needsUpdate = true;
    if (this.bitMesh.instanceColor) this.bitMesh.instanceColor.needsUpdate = true;

    // rings
    n = 0;
    for (const r of this.rings) {
      const f = 1 - r.life / r.max;
      const rad = r.r0 + (r.r1 - r.r0) * f;
      tmpM.compose(tmpV.set(r.x, r.y, r.z), tmpQ.identity(), tmpS.set(rad, 1, rad));
      this.ringMesh.setMatrixAt(n, tmpM);
      this.ringMesh.setColorAt(n, tmpC.copy(r.c).multiplyScalar(1 - f));
      n++;
    }
    this.ringMesh.count = n; this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    // lightning
    let seg = 0;
    for (const bo of this.bolts) {
      for (let k = 0; k < bo.pts.length && seg < MAX_BOLT_SEG; k += 6, seg++) {
        for (let q = 0; q < 6; q++) this.boltPos[seg * 6 + q] = bo.pts[k + q];
      }
    }
    this.boltLines.geometry.setDrawRange(0, seg * 2);
    (this.boltLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // light: darker in heavy rain, flash on thunder
    const k = this.stormK;
    const flash = this.flashT > 0 ? 1.6 : 0;
    this.hemi.intensity = 1.35 - 0.45 * k + flash;
    this.sun.intensity = 1.7 - 0.9 * k + flash * 0.6;
    const sky = tmpC.set(this.map.sky).lerp(tmpC2.set(0x4a5866), k * 0.6);
    if (flash) sky.lerp(tmpC2.set(0xe8f0ff), 0.6);
    (this.scene.background as THREE.Color).copy(sky);
    this.fog.color.copy(sky);
    this.fog.near = this.camDist * (0.95 - 0.35 * k);
    this.fog.far = this.camDist * (2.4 - 0.9 * k);

    this.renderer.render(this.scene, this.camera);

    // off-screen pointers
    if (this.state === 'menu') { this.ui.pointer('homeArrow', 0, 0, 0, false); this.ui.pointer('bagArrow', 0, 0, 0, false); return; }
    this.pointTo('homeArrow', this.gharPos);
    let nearest: Pick | null = null, nd = 1e9;
    for (const p of this.picks) { const d = (p.x - this.px) ** 2 + (p.z - this.pz) ** 2; if (d < nd) { nd = d; nearest = p; } }
    if (nearest) this.pointTo('bagArrow', tmpV.set((nearest as Pick).x, py + 0.5, (nearest as Pick).z));
    else this.ui.pointer('bagArrow', 0, 0, 0, false);
  }

  private pointTo(id: string, pos: THREE.Vector3): void {
    const v = pos.clone().project(this.camera);
    const W = window.innerWidth, H = window.innerHeight;
    const inside = v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.9;
    if (inside || this.state === 'over') { this.ui.pointer(id, 0, 0, 0, false); return; }
    let x = v.x, y = v.y;
    if (v.z > 1) { x = -x; y = -y; }
    const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.78);
    x /= m; y /= m;
    const sx = (x * 0.5 + 0.5) * W, sy = (-y * 0.5 + 0.5) * H;
    this.ui.pointer(id, sx, sy, Math.atan2(-y, x), true);
  }

  private frame(now: number): void {
    requestAnimationFrame(n => this.frame(n));
    const raw = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(0.05, raw);
    // adapt resolution on slow devices
    if (raw > 0.04 && raw < 0.5) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 90 && this.pr > 1) {
      this.pr = Math.max(1, this.pr - 0.25);
      this.renderer.setPixelRatio(this.pr);
      this.resize();
      this.slowFrames = 0;
    }

    // storm strength: builds through the run, peaks in heavy rain
    const stormTarget = this.state === 'menu' ? 0.55 : this.heavy > 0 ? 1 : 0.2 + Math.min(0.35, this.t / 600) + (this.boss ? 0.2 : 0);
    this.stormK += (stormTarget - this.stormK) * Math.min(1, dt * 0.8);
    storm.uTime.value += dt;
    const gust = Math.max(0, Math.sin(storm.uTime.value * 0.37) * Math.sin(storm.uTime.value * 0.13 + 1));
    storm.uWind.value = 0.35 + this.stormK * 1.1 + gust * 0.5 * this.stormK;
    storm.uCloud.value = 0.15 + this.stormK * 0.25;
    storm.uWave.value = 0.06 + this.stormK * 0.18;
    if (this.state !== 'pause' && this.state !== 'levelup') {
      this.shootT = Math.max(0, this.shootT - dt);
      this.bagT = Math.max(0, this.bagT - dt);
    }
    if (this.state === 'over') this.endT += dt;
    this.ui.screen(this.state === 'menu' ? 0.2 : this.stormK, this.state === 'play' && this.hp < this.maxHp * 0.3);
    this.ui.dash(this.dashCd / 2.4);

    if (this.state === 'play') {
      this.t += dt;
      this.comboT += dt;
      this.updateStrikes(dt);
      this.heavy = Math.max(0, this.heavy - dt);
      this.flashT = Math.max(0, this.flashT - dt);
      if (this.heavy > 0 && Math.random() < dt * 0.2) this.lightning();
      this.updatePlayer(dt);
      this.spawning(dt);
      this.updateEnemies(dt);
      this.updateBoss(dt);
      this.weapons(dt);
      this.updatePickups(dt);
      this.updateWater(dt);
      if (this.hp <= 0) { this.hp = 0; if (this.revived) this.end(false, 'hp'); else this.offerRevive(); }
      else if (this.homeMeter >= 1) this.end(false, 'home');
      else if (this.t >= RUN) { this.t = RUN; this.end(true, 'win'); }
      else if (this.pendingLevels > 0) {
        if (this.levelDelay < 0) this.levelDelay = this.autoUp ? 0 : 0.45;
        this.levelDelay -= dt;
        if (this.levelDelay <= 0) { this.levelDelay = -1; this.levelUpReady(); }
      }
    } else if (this.state === 'over' || this.state === 'menu') {
      this.world.updateWater(dt);
      this.flashT = Math.max(0, this.flashT - dt);
      if (this.state === 'menu' && Math.random() < dt * 0.05) this.lightning();
    }
    if (this.state !== 'pause') this.updateFx(this.state === 'levelup' ? dt * 0.2 : dt);
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const nm = this.nums[i];
      if (this.state !== 'pause' && this.state !== 'levelup') { nm.life -= dt; nm.y += dt * 1.6; }
      if (nm.life <= 0 || this.state === 'menu') { this.ui.hideNum(nm.el); this.nums.splice(i, 1); continue; }
      const v = tmpV.set(nm.x, nm.y, nm.z).project(this.camera);
      this.ui.moveNum(nm.el, (v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight, nm.life);
    }
    // drop real shadows first, then resolution, if the phone struggles
    if (this.slowFrames > 60 && this.shadowsOn) {
      this.shadowsOn = false;
      this.sun.castShadow = false;
      this.slowFrames = 0;
    }
    this.render(this.state === 'play' || this.state === 'over' || this.state === 'menu' ? dt : 0);
    this.ui.update({
      hp: this.hp, maxHp: this.maxHp, xp: this.xp, need: this.need, level: this.level, time: this.t, run: RUN,
      kills: this.kills, bags: this.bags, home: this.homeMeter, homeWet: this.homeWet,
      combo: this.comboT < 1.6 ? this.combo : 0,
    }, dt);
  }
}
