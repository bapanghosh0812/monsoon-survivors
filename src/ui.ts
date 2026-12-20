import { T, lang, setLang } from './i18n';
import { Input } from './input';
import { sfx } from './audio';
import { UPGRADES, UpgradeId, upDesc, upName } from './upgrades';
import { MapId, Twist, TWISTS, mapById } from './maps';
import { meta, SHOP, HEROES, HeroId, ShopId } from './meta';

export interface MenuData {
  maps: { id: MapId; name: { en: string; hi: string }; blurb: { en: string; hi: string }; best: number; stars: boolean[] }[];
  selected: MapId;
  daily: { map: MapId; twist: Twist; best: number };
}
export interface MenuActions { select: (id: MapId) => void; play: (id: MapId) => void; daily: () => void; hero: () => void }

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;

export interface HudState {
  hp: number; maxHp: number; xp: number; need: number; level: number; time: number; run: number;
  kills: number; bags: number; home: number; homeWet: boolean; combo: number;
}

export interface EndStats { win: boolean; reason: 'hp' | 'home' | 'win'; time: number; kills: number; land: number; score: number; best: number; newBest: boolean; earned: boolean[]; daily: boolean; coins: number; total: number; ad: boolean }

const COIN = '<svg class="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#f5c542" stroke="#8a6a1a" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#c99a2a" stroke-width="2"/></svg>';
const AD = '<svg class="adi" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3" fill="#1d1a17"/><path d="M10 9 L16 12 L10 15 Z" fill="#fff"/></svg>';

const fmt = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export class UI {
  private joy = $('joy');
  private knob = $('knob');
  private panel = $('panel');
  private banner = $('banner');
  private bannerTimer = 0;
  private last: Partial<Record<string, string>> = {};
  private joyId = -1;
  private joyBase = [0, 0];
  private hintEl = $('hint');
  hintVisible = true;
  onResume: (() => void) | null = null;
  onRestart: (() => void) | null = null;
  onMenu: (() => void) | null = null;
  onAutoUp: ((v: boolean) => void) | null = null;
  getAutoUp: () => boolean = () => false;
  private toastEl = $('toast');
  private toastTimer = 0;
  private comboEl = $('combo');
  private lastCombo = 0;

  constructor(private input: Input) {
    const touch = $('touch');
    const R = 56;
    touch.addEventListener('pointerdown', e => {
      if (this.joyId !== -1) return;
      this.joyId = e.pointerId;
      touch.setPointerCapture(e.pointerId);
      this.joyBase = [e.clientX, e.clientY];
      this.joy.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.knob.style.transform = 'translate(0px, 0px)';
      this.joy.classList.add('on');
      input.joyActive = true;
      input.joyX = input.joyY = 0;
      e.preventDefault();
    });
    const move = (e: PointerEvent) => {
      if (e.pointerId !== this.joyId) return;
      let dx = e.clientX - this.joyBase[0], dy = e.clientY - this.joyBase[1];
      const l = Math.hypot(dx, dy);
      if (l > R) {
        // let the base trail the finger so direction changes stay quick
        const over = l - R;
        this.joyBase[0] += (dx / l) * over;
        this.joyBase[1] += (dy / l) * over;
        this.joy.style.transform = `translate(${this.joyBase[0]}px, ${this.joyBase[1]}px)`;
        dx = (dx / l) * R; dy = (dy / l) * R;
      }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = 0.12;
      const len = Math.hypot(dx, dy);
      if (len < R * dead) { input.joyX = 0; input.joyY = 0; }
      else {
        const s = Math.min(1, (len / R - dead) / (1 - dead));
        input.joyX = (dx / len) * s;
        input.joyY = (dy / len) * s;
      }
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.joyId) return;
      this.joyId = -1;
      this.joy.classList.remove('on');
      input.joyActive = false;
      input.joyX = input.joyY = 0;
    };
    touch.addEventListener('pointermove', move);
    touch.addEventListener('pointerup', end);
    touch.addEventListener('pointercancel', end);
    touch.addEventListener('lostpointercapture', end);

    const bagBtn = $('bagBtn');
    let bagId = -1;
    bagBtn.addEventListener('pointerdown', e => {
      bagId = e.pointerId;
      bagBtn.setPointerCapture(e.pointerId);
      input.bagHeld = true;
      bagBtn.classList.add('down');
      e.preventDefault();
    });
    const bagEnd = (e: PointerEvent) => {
      if (e.pointerId !== bagId) return;
      bagId = -1;
      input.bagHeld = false;
      bagBtn.classList.remove('down');
    };
    bagBtn.addEventListener('pointerup', bagEnd);
    bagBtn.addEventListener('pointercancel', bagEnd);
    bagBtn.addEventListener('lostpointercapture', bagEnd);

    $('pauseBtn').addEventListener('click', () => input.onPause?.());
    $('dashBtn').addEventListener('pointerdown', e => { input.dashQueued = true; e.preventDefault(); });
    document.addEventListener('contextmenu', e => e.preventDefault());
  }

  showHint(touchDevice: boolean, pulseBag = true): void {
    this.hintEl.className = touchDevice ? 'touch' : 'keys';
    this.hintEl.innerHTML = touchDevice
      ? '<div class="hand"><div class="ring"></div><svg viewBox="0 0 48 48"><path d="M20 44 L14 30 Q12 26 16 26 L20 30 V10 Q20 6 23 6 Q26 6 26 10 V22 L36 24 Q40 25 39 30 L36 44 Z" fill="#fff" stroke="#1c1a1f" stroke-width="2.5" stroke-linejoin="round"/></svg></div>'
      : '<div class="kb"><div class="row"><span>W</span></div><div class="row"><span>A</span><span>S</span><span>D</span></div></div>';
    $('bagBtn').classList.toggle('pulse', pulseBag);
    this.hintEl.classList.remove('gone');
    this.hintVisible = true;
  }

  hideHint(): void {
    if (!this.hintVisible) return;
    this.hintVisible = false;
    this.hintEl.classList.add('gone');
  }

  stopBagPulse(): void {
    $('bagBtn').classList.remove('pulse');
  }

  private set(id: string, key: 'text' | 'width' | 'class', v: string): void {
    const k = id + key;
    if (this.last[k] === v) return;
    this.last[k] = v;
    const el = $(id);
    if (key === 'text') el.textContent = v;
    else if (key === 'width') el.style.width = v;
    else el.className = v;
  }

  update(s: HudState, dt: number): void {
    this.set('hpfill', 'width', `${Math.max(0, (s.hp / s.maxHp) * 100).toFixed(1)}%`);
    this.set('hpfill', 'class', s.hp / s.maxHp < 0.3 ? 'low' : '');
    this.set('xpfill', 'width', `${Math.min(100, (s.xp / s.need) * 100).toFixed(1)}%`);
    this.set('lvl', 'text', `${T.lv} ${s.level}`);
    this.set('timer', 'text', fmt(s.run - s.time));
    this.set('kills', 'text', String(s.kills));
    this.set('bagCount', 'text', String(s.bags));
    this.set('bagBtn', 'class', s.bags > 0 ? ($('bagBtn').classList.contains('down') ? 'down' : '') + ($('bagBtn').classList.contains('pulse') ? ' pulse' : '') : 'empty');
    this.set('homeFill', 'width', `${Math.min(100, s.home * 100).toFixed(1)}%`);
    this.set('home', 'class', s.homeWet ? 'danger' : s.home > 0 ? 'warn' : '');
    if (s.combo !== this.lastCombo) {
      this.lastCombo = s.combo;
      if (s.combo >= 5) {
        this.comboEl.textContent = `x${s.combo}`;
        this.comboEl.className = 'show' + (s.combo >= 50 ? ' hot' : '');
        this.comboEl.style.animation = 'none';
        void this.comboEl.offsetWidth;
        this.comboEl.style.animation = '';
      } else this.comboEl.className = '';
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove('show');
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner.classList.remove('show');
    }
  }

  say(text: string, secs = 2.4): void {
    this.banner.textContent = text;
    this.banner.classList.add('show');
    this.bannerTimer = secs;
  }

  private numEls: HTMLDivElement[] = [];
  private numNext = 0;
  /** Floating damage number; returns its slot so the game can move it. */
  num(text: string, crit: boolean): number {
    const host = $('nums');
    if (!this.numEls.length) for (let i = 0; i < 24; i++) { const d = document.createElement('div'); host.appendChild(d); this.numEls.push(d); }
    const i = this.numNext++ % this.numEls.length;
    const el = this.numEls[i];
    el.textContent = text;
    el.className = crit ? 'crit' : '';
    el.style.opacity = '1';
    return i;
  }
  moveNum(i: number, x: number, y: number, life: number): void {
    const el = this.numEls[i];
    if (!el) return;
    el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
    el.style.opacity = String(Math.min(1, life * 3));
  }
  hideNum(i: number): void { const el = this.numEls[i]; if (el) el.style.opacity = '0'; }

  dash(cdFrac: number): void { this.set('dashBtn', 'class', cdFrac > 0 ? 'cool' : ''); this.set('dashFill', 'width', `${(cdFrac * 100).toFixed(0)}%`); }

  /** Storm look: darker edges and drops on the lens; red edges when health is low. */
  screen(storm: number, lowHp: boolean): void {
    const v = $('vignette');
    const o = (0.25 + storm * 0.45).toFixed(2);
    this.set('vignette', 'class', lowHp ? 'low' : '');
    if (this.last.vig !== o) { this.last.vig = o; v.style.opacity = o; }
    this.set('lens', 'class', storm > 0.6 ? 'on' : '');
  }

  toast(text: string, secs = 2.2): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    this.toastTimer = secs;
  }

  bossBar(name: string | null, frac: number): void {
    const bar = $('bossbar');
    if (!name) { this.set('bossbar', 'class', ''); document.body.classList.remove('boss'); return; }
    this.set('bossbar', 'class', 'show');
    document.body.classList.add('boss');
    this.set('bossName', 'text', name);
    this.set('bossFill', 'width', `${Math.max(0, frac * 100).toFixed(1)}%`);
    void bar;
  }

  twistName(t: Twist): string {
    const d = TWISTS.find(x => x.id === t)!;
    return d[lang];
  }

  private stars(st: boolean[], cls = ''): string {
    return `<span class="stars ${cls}">${st.map(s => `<i class="${s ? 'on' : ''}">★</i>`).join('')}</span>`;
  }

  showMenu(d: MenuData, act: MenuActions): void {
    this.panel.className = 'menu';
    let sel = d.selected;
    const render = () => {
      const m = d.maps.find(x => x.id === sel)!;
      const dm = mapById(d.daily.map);
      this.panel.innerHTML = `<div class="menuwrap">
        <div class="logo"><div class="drops"><i></i><i></i><i></i></div><h1>${T.title}</h1><p>${T.tagline}</p></div>
        <div class="maps">${d.maps.map(x => `
          <button class="mapcard ${x.id === sel ? 'sel' : ''}" data-id="${x.id}">
            <div class="mapicon ${x.id}"></div>
            <b>${x.name[lang]}</b>${this.stars(x.stars)}
            <span class="mbest">${T.best}: ${x.best}</span>
          </button>`).join('')}</div>
        <p class="blurb">${m.blurb[lang]}</p>
        <div class="herorow">${HEROES.map(h => {
          const own = meta.owned.includes(h.id), cur = meta.hero === h.id;
          return `<button class="herochip ${cur ? 'sel' : ''} ${own ? '' : 'locked'}" data-hero="${h.id}" style="--coat:#${h.coat.toString(16).padStart(6, '0')};--scarf:#${h.scarf.toString(16).padStart(6, '0')}">
            <i class="face"></i><b>${h.name[lang]}</b><span>${cur ? T.picked : own ? T.select : `${COIN}${h.cost}`}</span></button>`;
        }).join('')}<button class="herochip shopbtn" id="mShop"><i class="bagicon"></i><b>${T.shop}</b><span>${COIN}${meta.coins}</span></button></div>
        <p class="herodesc">${HEROES.find(h => h.id === meta.hero)!.desc[lang]}</p>
        <button class="big primary play" id="mPlay">${T.play}</button>
        <button class="dailycard" id="mDaily"><span class="dl">${T.daily}</span><b>${dm.name[lang]} · ${this.twistName(d.daily.twist)}</b><span class="mbest">${T.best}: ${d.daily.best}</span></button>
        <div class="row3">
          <button class="small" id="mSound">${T.sound}: ${sfx.muted ? T.off : T.on}</button>
          <button class="small" id="mMusic">${T.music}: ${sfx.musicOn ? T.on : T.off}</button>
          <button class="small" id="mLang">${T.language}</button>
        </div>
        <div class="starkey">★ ${T.star1} · ★ ${T.star2} · ★ ${T.star3}</div>
      </div>`;
      this.panel.querySelectorAll<HTMLButtonElement>('.mapcard').forEach(b => b.onclick = () => {
        sfx.unlock(); sfx.click();
        sel = b.dataset.id as MapId;
        act.select(sel);
        render();
      });
      $('mPlay').onclick = () => { sfx.unlock(); sfx.click(); act.play(sel); };
      this.panel.querySelectorAll<HTMLButtonElement>('.herochip[data-hero]').forEach(b => b.onclick = () => {
        sfx.unlock();
        const id = b.dataset.hero as HeroId;
        if (meta.owned.includes(id)) { meta.pick(id); sfx.click(); }
        else if (meta.buyHero(id)) sfx.chest();
        else { this.toast(`${T.coins}: ${meta.coins}`); return; }
        act.hero();
        render();
      });
      $('mShop').onclick = () => { sfx.unlock(); sfx.click(); this.showShop(() => this.showMenu({ ...d, selected: sel }, act)); };
      $('mDaily').onclick = () => { sfx.unlock(); sfx.click(); act.daily(); };
      $('mSound').onclick = () => { sfx.unlock(); sfx.setMuted(!sfx.muted); render(); };
      $('mMusic').onclick = () => { sfx.unlock(); sfx.setMusic(!sfx.musicOn); render(); };
      $('mLang').onclick = () => { setLang(lang === 'en' ? 'hi' : 'en'); render(); };
    };
    render();
  }

  showShop(back: () => void): void {
    this.panel.className = 'shop';
    const render = () => {
      this.panel.innerHTML = `<div class="box small"><h2>${T.shop}</h2>
        <div class="wallet">${COIN}<b>${meta.coins}</b></div>
        <div class="shoplist">${SHOP.map(it => {
          const lv = meta.shop[it.id], full = lv >= it.max, price = meta.price(it.id);
          return `<button class="shopitem" data-id="${it.id}" ${full || meta.coins < price ? 'disabled' : ''}>
            <i class="si">${it.icon}</i><span class="st"><b>${it.name[lang]}</b><small>${it.desc[lang]}</small>
            <span class="pips">${Array.from({ length: it.max }, (_, k) => `<em class="${k < lv ? 'on' : ''}"></em>`).join('')}</span></span>
            <span class="sp">${full ? T.max : `${COIN}${price}`}</span></button>`;
        }).join('')}</div>
        <button class="big" id="sBack">${T.back}</button></div>`;
      this.panel.querySelectorAll<HTMLButtonElement>('.shopitem').forEach(b => b.onclick = () => {
        if (meta.buy(b.dataset.id as ShopId)) { sfx.chest(); render(); }
      });
      $('sBack').onclick = () => { sfx.click(); back(); };
    };
    render();
  }

  showRevive(o: { ad: boolean; cost: number; coins: number }, pick: (c: 'ad' | 'coins' | 'no') => void): void {
    this.panel.className = 'revive';
    this.panel.innerHTML = `<div class="box small"><h2>${T.revive}</h2>
      <button class="big primary" id="rAd">${o.ad ? `${AD} ${T.reviveAd}` : T.reviveFree}</button>
      <button class="big" id="rCoins" ${o.coins < o.cost ? 'disabled' : ''}>${T.reviveCoins} ${COIN}${o.cost}</button>
      <button class="big" id="rNo">${T.noThanks}</button></div>`;
    let armed = false;
    setTimeout(() => { armed = true; }, 500);
    const go = (c: 'ad' | 'coins' | 'no') => { if (!armed) return; armed = false; pick(c); };
    $('rAd').onclick = () => go('ad');
    $('rCoins').onclick = () => go('coins');
    $('rNo').onclick = () => go('no');
  }

  pointer(id: string, x: number, y: number, ang: number, show: boolean): void {
    const el = $(id);
    if (!show) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.style.transform = `translate(${x}px, ${y}px) rotate(${ang}rad)`;
  }

  hidePanel(): void {
    this.panel.className = 'hidden';
    this.panel.innerHTML = '';
  }

  showLevelUp(options: { id: UpgradeId; level: number }[], pending: number, pick: (id: UpgradeId) => void): void {
    const icon = (id: UpgradeId) => UPGRADES.find(u => u.id === id)!.icon;
    this.panel.className = 'levelup';
    this.panel.innerHTML = `<div class="box"><h2>${T.levelUp}${pending > 1 ? ` <small>+${pending - 1}</small>` : ''}</h2><div class="cards">${options.map((o, i) => `
      <button class="card" data-i="${i}">
        <div class="icon">${icon(o.id)}</div>
        <div class="txt"><b>${upName(o.id)}</b><span class="tag">${o.level === 0 ? T.newItem : `${T.lv} ${o.level + 1}`}</span><p>${upDesc(o.id)}</p></div>
        <kbd>${i + 1}</kbd>
      </button>`).join('')}</div>
      <label class="auto"><input type="checkbox" id="luAuto"> ${T.autoUp}</label></div>`;
    const cards = [...this.panel.querySelectorAll<HTMLButtonElement>('.card')];
    let armed = false;
    // ignore taps for a moment so a held finger does not pick by accident
    setTimeout(() => { armed = true; this.panel.classList.add('armed'); }, 450);
    const choose = (i: number) => {
      if (!armed || !options[i]) return;
      armed = false;
      this.input.onPick = null;
      sfx.click();
      pick(options[i].id);
    };
    cards.forEach((c, i) => c.addEventListener('click', () => choose(i)));
    this.input.onPick = choose;
    const auto = $<HTMLInputElement>('luAuto');
    auto.checked = this.getAutoUp();
    auto.onchange = () => this.onAutoUp?.(auto.checked);
  }

  showPause(): void {
    this.panel.className = 'pause';
    const render = () => {
      this.panel.innerHTML = `<div class="box small"><h2>${T.paused}</h2>
        <button class="big primary" id="pResume">${T.resume}</button>
        <div class="row2">
          <button class="big" id="pSound">${T.sound}: ${sfx.muted ? T.off : T.on}</button>
          <button class="big" id="pMusic">${T.music}: ${sfx.musicOn ? T.on : T.off}</button>
        </div>
        <div class="row2">
          <button class="big" id="pAuto">${T.autoUp}: ${this.getAutoUp() ? T.on : T.off}</button>
          <button class="big" id="pLang">${T.language}</button>
        </div>
        <div class="row2">
          <button class="big" id="pRestart">${T.restart}</button>
          <button class="big" id="pMenu">${T.menu}</button>
        </div></div>`;
      $('pResume').onclick = () => this.onResume?.();
      $('pRestart').onclick = () => this.onRestart?.();
      $('pMenu').onclick = () => this.onMenu?.();
      $('pSound').onclick = () => { sfx.setMuted(!sfx.muted); render(); };
      $('pMusic').onclick = () => { sfx.setMusic(!sfx.musicOn); render(); };
      $('pAuto').onclick = () => { this.onAutoUp?.(!this.getAutoUp()); render(); };
      $('pLang').onclick = () => { setLang(lang === 'en' ? 'hi' : 'en'); render(); };
    };
    render();
  }

  showEnd(s: EndStats, double?: () => Promise<number>): void {
    this.panel.className = 'end ' + (s.win ? 'win' : 'lose');
    const title = s.win ? T.win : s.reason === 'home' ? T.loseHome : T.loseHp;
    const labels = [T.star1, T.star2, T.star3];
    this.panel.innerHTML = `<div class="box small"><h2>${title}</h2>
      ${this.stars(s.earned, 'big')}
      <div class="starlist">${labels.map((l, i) => `<span class="${s.earned[i] ? 'on' : ''}">★ ${l}</span>`).join('')}</div>
      <div class="stats">
        <div><span>${T.time}</span><b>${fmt(s.time)}</b></div>
        <div><span>${T.kills}</span><b>${s.kills}</b></div>
        <div><span>${T.land}</span><b>${Math.round(s.land * 100)}%</b></div>
      </div>
      <div class="score"><span>${T.score}</span><b>${s.score}</b></div>
      <div class="best">${s.newBest ? T.newBest : `${T.best}: ${s.best}`}</div>
      <div class="earn">${T.earned}: ${COIN}<b id="eCoins">+${s.coins}</b> <small>(${T.gullak}: <span id="eTotal">${s.total}</span>)</small></div>
      ${s.coins > 0 && double ? `<button class="big" id="eDouble">${s.ad ? AD + ' ' + T.double : T.doubleFree}</button>` : ''}
      <div class="row2">
        <button class="big primary" id="eAgain">${T.again}</button>
        <button class="big" id="eMenu">${T.menu}</button>
      </div></div>`;
    let armed = false;
    setTimeout(() => { armed = true; }, 700);
    $('eAgain').onclick = () => { if (armed) this.onRestart?.(); };
    $('eMenu').onclick = () => { if (armed) this.onMenu?.(); };
    const dbl = document.getElementById('eDouble') as HTMLButtonElement | null;
    if (dbl && double) dbl.onclick = () => {
      if (!armed) return;
      dbl.disabled = true;
      double().then(total => {
        if (total < 0) { dbl.disabled = false; return; }
        dbl.remove();
        $('eCoins').textContent = `+${s.coins * 2}`;
        $('eTotal').textContent = String(total);
        this.toast(T.doubled);
      });
    };
  }
}
