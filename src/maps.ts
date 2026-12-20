export type MapId = 'gaon' | 'shehar' | 'ghaat';
export type BossKind = 'frogKing' | 'queen' | 'crabKing';

export interface MapDef {
  id: MapId;
  seed: number;
  sky: number;
  hemiSky: number;
  hemiGround: number;
  /** [elevation, colour] stops for the ground. */
  stops: [number, number][];
  yard: number;
  outer: number;
  deep: number;
  shallow: number;
  /** final water level (in elevation units) and the time it is reached */
  levelTop: number;
  levelAt: number;
  rats: boolean;
  crabs: boolean;
  boss: BossKind;
  name: { en: string; hi: string };
  blurb: { en: string; hi: string };
}

export const MAPS: MapDef[] = [
  {
    id: 'gaon', seed: 7, sky: 0x9fb4bd, hemiSky: 0xdfeaf0, hemiGround: 0x51633f,
    stops: [[-0.2, 0x5d4a33], [0.3, 0x6e6a35], [0.55, 0x5f9a3e], [0.85, 0x77b04b], [1.2, 0x8fc25a]],
    yard: 0xc4a26a, outer: 0x2f6f8f, deep: 0x1f5f86, shallow: 0x4f9fb8,
    levelTop: 1.2, levelAt: 255, rats: false, crabs: false, boss: 'frogKing',
    name: { en: 'Village', hi: 'गाँव' },
    blurb: { en: 'Mud hut, palm trees and a stream that overflows.', hi: 'मिट्टी का घर, ताड़ के पेड़ और उफनती नाली।' },
  },
  {
    id: 'shehar', seed: 21, sky: 0x8fa2ad, hemiSky: 0xd8e2ea, hemiGround: 0x5a5a52,
    stops: [[-0.2, 0x4f4a40], [0.4, 0x6a6a48], [0.7, 0x6f9a48], [1.0, 0x82a856], [1.3, 0x94b462]],
    yard: 0xb8b4ac, outer: 0x3a6878, deep: 0x2a5a70, shallow: 0x6a98a4,
    levelTop: 1.22, levelAt: 284, rats: true, crabs: false, boss: 'queen',
    name: { en: 'Town', hi: 'शहर' },
    blurb: { en: 'Roads turn into rivers. Rats come out of the drains.', hi: 'सड़कें नदी बन जाती हैं। नालियों से चूहे निकलते हैं।' },
  },
  {
    id: 'ghaat', seed: 33, sky: 0xa6b6bc, hemiSky: 0xe6eef0, hemiGround: 0x5f6a4a,
    stops: [[-0.4, 0x6a5a40], [0.2, 0xc8b48a], [0.5, 0x7aa850], [0.9, 0x86b85a], [1.3, 0x98c468]],
    yard: 0xd8d0bc, outer: 0x3f7f8a, deep: 0x2a6a7a, shallow: 0x5aa0a8,
    levelTop: 1.2, levelAt: 266, rats: false, crabs: true, boss: 'crabKing',
    name: { en: 'River Ghat', hi: 'घाट' },
    blurb: { en: 'The river climbs the steps toward the temple.', hi: 'नदी सीढ़ियाँ चढ़कर मंदिर की ओर आती है।' },
  },
];

export const mapById = (id: MapId) => MAPS.find(m => m.id === id) ?? MAPS[0];

/** Daily challenge twists. */
export type Twist = 'fastWater' | 'swarm' | 'fewBags' | 'giants' | 'batStart';
export const TWISTS: { id: Twist; en: string; hi: string }[] = [
  { id: 'fastWater', en: 'Water rises faster', hi: 'पानी तेज़ी से बढ़ेगा' },
  { id: 'swarm', en: 'Double mosquitoes', hi: 'दोगुने मच्छर' },
  { id: 'fewBags', en: 'Only a few sandbags', hi: 'बोरियाँ कम मिलेंगी' },
  { id: 'giants', en: 'Big frogs everywhere', hi: 'हर तरफ बड़े मेंढक' },
  { id: 'batStart', en: 'Start with the bat, no slingshot', hi: 'गुलेल नहीं, बैट से शुरू' },
];

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function daily(): { key: string; map: MapId; twist: Twist; seed: number } {
  const key = todayKey();
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h >>>= 0;
  return { key, map: MAPS[h % MAPS.length].id, twist: TWISTS[(h >>> 4) % TWISTS.length].id, seed: h % 1000 };
}
