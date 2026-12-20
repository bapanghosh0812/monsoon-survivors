import { load, save } from './storage';

/** Progress kept between runs: the gullak (piggy bank) of coins, shop levels and heroes. */

export type ShopId = 'health' | 'speed' | 'power' | 'bags' | 'magnet';
export type HeroId = 'raju' | 'munni' | 'chotu';

export const SHOP: { id: ShopId; max: number; base: number; name: { en: string; hi: string }; desc: { en: string; hi: string }; icon: string }[] = [
  { id: 'health', max: 5, base: 60, name: { en: 'Strong body', hi: 'मज़बूत शरीर' }, desc: { en: '+10 max health', hi: '+10 हेल्थ' }, icon: '<svg viewBox="0 0 24 24"><path d="M12 21 C5 15 2 12 2 8 a5 5 0 0 1 10 -2 a5 5 0 0 1 10 2 c0 4 -3 7 -10 13z" fill="#e2493a"/></svg>' },
  { id: 'power', max: 5, base: 80, name: { en: 'Strong arm', hi: 'मज़बूत हाथ' }, desc: { en: '+6% damage', hi: '+6% ताकत' }, icon: '<svg viewBox="0 0 24 24"><path d="M4 12 L10 4 L13 7 L9 12 L20 12 L20 16 L8 20 Z" fill="#f5a020" stroke="#7a4a12" stroke-width="1.5"/></svg>' },
  { id: 'speed', max: 5, base: 70, name: { en: 'Quick feet', hi: 'तेज़ कदम' }, desc: { en: '+4% speed', hi: '+4% रफ़्तार' }, icon: '<svg viewBox="0 0 24 24"><path d="M3 15 L5 8 L10 9 L12 12 L21 14 L21 18 L3 18 Z" fill="#c8402f" stroke="#7a2418" stroke-width="1.5"/><path d="M2 9 H5 M1 12 H4" stroke="#4a8ad0" stroke-width="2"/></svg>' },
  { id: 'bags', max: 5, base: 50, name: { en: 'Extra sandbags', hi: 'ज़्यादा बोरियाँ' }, desc: { en: '+3 sandbags at start', hi: 'शुरू में +3 बोरी' }, icon: '<svg viewBox="0 0 24 24"><ellipse cx="8" cy="16" rx="6" ry="4" fill="#caa56a" stroke="#6a4a22" stroke-width="1.5"/><ellipse cx="16" cy="16" rx="6" ry="4" fill="#b38f55" stroke="#6a4a22" stroke-width="1.5"/><ellipse cx="12" cy="10" rx="6" ry="4" fill="#d9b77e" stroke="#6a4a22" stroke-width="1.5"/></svg>' },
  { id: 'magnet', max: 5, base: 50, name: { en: 'Coin magnet', hi: 'सिक्का चुंबक' }, desc: { en: '+12% pickup range', hi: '+12% खींचने की दूरी' }, icon: '<svg viewBox="0 0 24 24"><path d="M5 3 V12 a7 7 0 0 0 14 0 V3 H14 V12 a2 2 0 0 1 -4 0 V3 Z" fill="#d94a3a"/><rect x="5" y="3" width="5" height="4" fill="#ddd"/><rect x="14" y="3" width="5" height="4" fill="#ddd"/></svg>' },
];

export interface HeroDef {
  id: HeroId; cost: number; coat: number; coatDark: number; scarf: number; start: 'gulel' | 'bat' | 'kanche';
  hp: number; speed: number; name: { en: string; hi: string }; desc: { en: string; hi: string };
}

export const HEROES: HeroDef[] = [
  { id: 'raju', cost: 0, coat: 0xf2c230, coatDark: 0xd99a18, scarf: 0xe86a2a, start: 'gulel', hp: 100, speed: 1,
    name: { en: 'Raju', hi: 'राजू' }, desc: { en: 'Starts with the slingshot. All-rounder.', hi: 'गुलेल से शुरू। हर काम में ठीक।' } },
  { id: 'munni', cost: 400, coat: 0xe8608a, coatDark: 0xc04068, scarf: 0x5ac0e8, start: 'bat', hp: 90, speed: 1.1,
    name: { en: 'Munni', hi: 'मुन्नी' }, desc: { en: 'Starts with the mosquito bat. 10% faster.', hi: 'मच्छर बैट से शुरू। 10% तेज़।' } },
  { id: 'chotu', cost: 800, coat: 0x4aae5a, coatDark: 0x2f8a40, scarf: 0xf2c230, start: 'kanche', hp: 130, speed: 0.95,
    name: { en: 'Chotu', hi: 'छोटू' }, desc: { en: 'Starts with marbles. 130 health.', hi: 'कंचों से शुरू। 130 हेल्थ।' } },
];

export const heroById = (id: HeroId) => HEROES.find(h => h.id === id) ?? HEROES[0];

class Meta {
  coins = load<number>('coins', 0);
  shop = load<Record<ShopId, number>>('shop', { health: 0, speed: 0, power: 0, bags: 0, magnet: 0 });
  owned = load<HeroId[]>('heroes', ['raju']);
  hero = load<HeroId>('hero', 'raju');

  price(id: ShopId): number {
    const s = SHOP.find(x => x.id === id)!;
    return Math.round(s.base * Math.pow(1.6, this.shop[id]));
  }
  buy(id: ShopId): boolean {
    const s = SHOP.find(x => x.id === id)!;
    const p = this.price(id);
    if (this.shop[id] >= s.max || this.coins < p) return false;
    this.coins -= p;
    this.shop[id]++;
    this.persist();
    return true;
  }
  buyHero(id: HeroId): boolean {
    const h = heroById(id);
    if (this.owned.includes(id) || this.coins < h.cost) return false;
    this.coins -= h.cost;
    this.owned.push(id);
    this.hero = id;
    this.persist();
    return true;
  }
  pick(id: HeroId): void {
    if (!this.owned.includes(id)) return;
    this.hero = id;
    this.persist();
  }
  add(n: number): void {
    this.coins += Math.max(0, Math.round(n));
    this.persist();
  }
  spend(n: number): boolean {
    if (this.coins < n) return false;
    this.coins -= n;
    this.persist();
    return true;
  }
  persist(): void {
    save('coins', this.coins);
    save('shop', this.shop);
    save('heroes', this.owned);
    save('hero', this.hero);
  }
}

export const meta = new Meta();
