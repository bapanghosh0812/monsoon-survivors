import { lang } from './i18n';

export type UpgradeId = 'gulel' | 'bat' | 'coil' | 'chappal' | 'bijli' | 'kanche' | 'patakha' | 'chhata' | 'boots' | 'chai' | 'magnet' | 'bags' | 'haldi' | 'lassi' | 'evoGulel' | 'evoBat' | 'evoCoil';
export const WEAPONS: UpgradeId[] = ['gulel', 'bat', 'coil', 'chappal', 'bijli', 'kanche', 'patakha'];

interface UpgradeDef {
  id: UpgradeId;
  max: number;
  /** an evolution: offered only when these upgrades reach these levels */
  needs?: Partial<Record<UpgradeId, number>>;
  name: { en: string; hi: string };
  desc: { en: string; hi: string };
  icon: string; // inline SVG
}

const svg = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'gulel', max: 6,
    name: { en: 'Gulel', hi: 'गुलेल' },
    desc: { en: 'Slingshot hits the nearest pest. More damage, faster, more stones.', hi: 'सबसे पास वाले पर पत्थर। ज़्यादा ताकत, तेज़, ज़्यादा पत्थर।' },
    icon: svg('<path d="M18 40 L22 22 L14 8 M22 22 L30 8" stroke="#7a5233" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M14 8 Q22 18 30 8" stroke="#2b2b33" stroke-width="2" fill="none"/><circle cx="22" cy="13" r="4" fill="#9a958c"/>'),
  },
  {
    id: 'bat', max: 5,
    name: { en: 'Mosquito Bat', hi: 'मच्छर बैट' },
    desc: { en: 'Electric rackets spin around you. Double damage to mosquitoes.', hi: 'बिजली वाले रैकेट घूमते हैं। मच्छरों पर दोगुना।' },
    icon: svg('<ellipse cx="24" cy="17" rx="11" ry="13" fill="#9fe8ff" stroke="#c9e03a" stroke-width="4"/><path d="M24 30 V44" stroke="#2b2b33" stroke-width="5" stroke-linecap="round"/><path d="M20 12 L26 17 L22 19 L28 24" stroke="#f5c542" stroke-width="2.5" fill="none"/>'),
  },
  {
    id: 'coil', max: 5,
    name: { en: 'Mosquito Coil', hi: 'मच्छर कॉइल' },
    desc: { en: 'Smoke hurts every pest close to you.', hi: 'धुआँ पास के हर कीड़े को मारता है।' },
    icon: svg('<path d="M24 26 m-3 0 a3 3 0 1 1 6 0 a7 7 0 1 1 -14 0 a11 11 0 1 1 22 0 a15 15 0 1 1 -30 0" stroke="#3f8f3a" stroke-width="3.5" fill="none"/><path d="M38 20 q4 -6 0 -10 q-4 -4 0 -8" stroke="#bbb" stroke-width="2" fill="none"/>'),
  },
  {
    id: 'chappal', max: 5,
    name: { en: 'Flying Chappal', hi: 'उड़ती चप्पल' },
    desc: { en: 'A chappal flies out and comes back, hitting everything on the way.', hi: 'चप्पल जाती है और लौटती है, रास्ते में सबको मारती है।' },
    icon: svg('<path d="M15 6 Q24 2 31 8 L33 40 Q24 46 15 40 Z" fill="#3a72c8" stroke="#1d3f7a" stroke-width="2"/><path d="M17 9 Q24 6 29 10 L30 38 Q24 42 18 38 Z" fill="#f2f0ea"/><path d="M18 20 L24 26 L30 20" stroke="#3a72c8" stroke-width="4" fill="none" stroke-linecap="round"/>'),
  },
  {
    id: 'bijli', max: 5,
    name: { en: 'Lightning', hi: 'बिजली' },
    desc: { en: 'Lightning strikes a pest and jumps to the ones nearby.', hi: 'बिजली गिरती है और पास वालों पर भी कूदती है।' },
    icon: svg('<path d="M10 16 Q10 6 22 7 Q30 2 36 9 Q44 10 42 18 Z" fill="#8a96a8"/><path d="M26 16 L16 30 H24 L18 44 L34 26 H26 L32 16 Z" fill="#ffe04a" stroke="#a5821a" stroke-width="2" stroke-linejoin="round"/>'),
  },
  {
    id: 'kanche', max: 5,
    name: { en: 'Marbles', hi: 'कंचे' },
    desc: { en: 'Bursts of glass marbles fly out in every direction.', hi: 'काँच के कंचे चारों तरफ उड़ते हैं।' },
    icon: svg('<circle cx="16" cy="30" r="8" fill="#5ab0e8" stroke="#1d5a8a" stroke-width="2"/><circle cx="32" cy="30" r="8" fill="#e85a6a" stroke="#8a1d2a" stroke-width="2"/><circle cx="24" cy="16" r="8" fill="#6ad07a" stroke="#1d7a3a" stroke-width="2"/><circle cx="21" cy="13" r="2" fill="#fff"/><circle cx="13" cy="27" r="2" fill="#fff"/><circle cx="29" cy="27" r="2" fill="#fff"/>'),
  },
  {
    id: 'patakha', max: 5,
    name: { en: 'Firecracker', hi: 'पटाखा' },
    desc: { en: 'Throws a cracker into a crowd. Big bang!', hi: 'भीड़ में पटाखा फेंको। ज़ोर का धमाका!' },
    icon: svg('<rect x="17" y="16" width="14" height="26" rx="3" fill="#d23a2a" stroke="#7a1a12" stroke-width="2"/><rect x="17" y="22" width="14" height="4" fill="#f5c542"/><path d="M24 16 Q22 10 26 6" stroke="#2b2b33" stroke-width="2" fill="none"/><path d="M26 6 l-3 -3 M26 6 l4 -2 M26 6 l1 -4" stroke="#ffb020" stroke-width="2"/>'),
  },
  {
    id: 'chhata', max: 4,
    name: { en: 'Umbrella', hi: 'छाता' },
    desc: { en: 'Blocks one hit and pushes pests away. Recharges.', hi: 'एक वार रोकता है और कीड़ों को दूर धकेलता है।' },
    icon: svg('<path d="M4 24 Q24 0 44 24 Q38 20 34 24 Q29 19 24 24 Q19 19 14 24 Q10 20 4 24 Z" fill="#2f5fa8" stroke="#16305a" stroke-width="2"/><path d="M24 24 V40 Q24 44 20 43" stroke="#2b2b33" stroke-width="3" fill="none" stroke-linecap="round"/>'),
  },
  {
    id: 'lassi', max: 3,
    name: { en: 'Sweet Lassi', hi: 'मीठी लस्सी' },
    desc: { en: '+20% coins from every pest.', hi: 'हर कीड़े से +20% सिक्के।' },
    icon: svg('<path d="M13 10 H35 L31 42 H17 Z" fill="#fff8e8" stroke="#a89a80" stroke-width="2"/><path d="M14 16 H34" stroke="#f5c542" stroke-width="3"/><ellipse cx="24" cy="10" rx="11" ry="3" fill="#fff"/><rect x="26" y="2" width="3" height="12" fill="#e85a6a" transform="rotate(15 27 8)"/>'),
  },
  {
    id: 'boots', max: 4,
    name: { en: 'Gumboots', hi: 'गमबूट' },
    desc: { en: 'Walk 10% faster, even in water.', hi: '10% तेज़ चलो, पानी में भी।' },
    icon: svg('<path d="M16 6 H28 V30 L40 34 Q42 42 36 42 H12 V36 Z" fill="#c8402f" stroke="#7a2418" stroke-width="2"/><rect x="14" y="6" width="16" height="5" fill="#e86a2a"/>'),
  },
  {
    id: 'chai', max: 5,
    name: { en: 'Hot Chai', hi: 'गरम चाय' },
    desc: { en: '+20 max health and heal 30.', hi: '+20 हेल्थ और 30 वापस।' },
    icon: svg('<path d="M12 18 H34 L31 40 H15 Z" fill="#e9dcc3" stroke="#8a6240" stroke-width="2"/><path d="M14 22 H32 L30 36 H16 Z" fill="#b8763a"/><path d="M34 22 q8 2 0 10" stroke="#8a6240" stroke-width="3" fill="none"/><path d="M18 14 q-3 -4 0 -8 M24 14 q-3 -4 0 -8 M30 14 q-3 -4 0 -8" stroke="#ccc" stroke-width="2" fill="none"/>'),
  },
  {
    id: 'magnet', max: 3,
    name: { en: 'Magnet', hi: 'चुंबक' },
    desc: { en: 'Pull coins from farther away.', hi: 'दूर से सिक्के खींचो।' },
    icon: svg('<path d="M12 8 V24 a12 12 0 0 0 24 0 V8 H28 V24 a4 4 0 0 1 -8 0 V8 Z" fill="#d94a3a"/><rect x="12" y="8" width="8" height="7" fill="#ddd"/><rect x="28" y="8" width="8" height="7" fill="#ddd"/>'),
  },
  {
    id: 'bags', max: 99,
    name: { en: 'Sandbag Pile', hi: 'बोरियों का ढेर' },
    desc: { en: '+8 sandbags right now.', hi: 'अभी +8 रेत की बोरी।' },
    icon: svg('<ellipse cx="16" cy="34" rx="11" ry="7" fill="#caa56a" stroke="#8a6a3a" stroke-width="2"/><ellipse cx="32" cy="34" rx="11" ry="7" fill="#b38f55" stroke="#8a6a3a" stroke-width="2"/><ellipse cx="24" cy="23" rx="11" ry="7" fill="#d4b27a" stroke="#8a6a3a" stroke-width="2"/>'),
  },
  {
    id: 'haldi', max: 3,
    name: { en: 'Haldi Milk', hi: 'हल्दी दूध' },
    desc: { en: 'Slowly win back health.', hi: 'धीरे-धीरे हेल्थ वापस।' },
    icon: svg('<path d="M14 12 H34 L32 42 H16 Z" fill="#f2c230" stroke="#a5821a" stroke-width="2"/><path d="M14 12 H34" stroke="#fff" stroke-width="3"/><circle cx="24" cy="27" r="4" fill="#fff6c8"/>'),
  },
];

UPGRADES.push(
  {
    id: 'evoGulel', max: 1, needs: { gulel: 6, boots: 1 },
    name: { en: 'Storm Slingshot', hi: 'तूफ़ानी गुलेल' },
    desc: { en: 'EVOLUTION: stones explode on hit and fly twice as fast.', hi: 'इवोल्यूशन: पत्थर लगते ही फटते हैं और दोगुनी तेज़ी से उड़ते हैं।' },
    icon: svg('<circle cx="24" cy="24" r="21" fill="#2a3a6a"/><path d="M18 40 L22 22 L14 8 M22 22 L30 8" stroke="#f5c542" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="22" cy="13" r="5" fill="#ff8a3a"/><path d="M22 13 l-6 -4 M22 13 l7 -3 M22 13 l1 -8" stroke="#ffe080" stroke-width="2"/>'),
  },
  {
    id: 'evoBat', max: 1, needs: { bat: 5, bijli: 1 },
    name: { en: 'Thunder Bat', hi: 'बिजली बैट' },
    desc: { en: 'EVOLUTION: every racket hit throws lightning to nearby pests.', hi: 'इवोल्यूशन: हर रैकेट वार से पास वालों पर बिजली।' },
    icon: svg('<circle cx="24" cy="24" r="21" fill="#2a3a6a"/><ellipse cx="24" cy="17" rx="10" ry="12" fill="#9fe8ff" stroke="#ffe04a" stroke-width="4"/><path d="M24 30 V44" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M26 8 L18 20 H25 L20 30 L32 16 H25 Z" fill="#ffe04a"/>'),
  },
  {
    id: 'evoCoil', max: 1, needs: { coil: 5, haldi: 1 },
    name: { en: 'Neem Smoke', hi: 'नीम धुआँ' },
    desc: { en: 'EVOLUTION: huge smoke ring that slows pests and heals you.', hi: 'इवोल्यूशन: बड़ा धुआँ जो कीड़ों को धीमा करे और तुम्हें ठीक करे।' },
    icon: svg('<circle cx="24" cy="24" r="21" fill="#2a3a6a"/><path d="M24 26 m-3 0 a3 3 0 1 1 6 0 a7 7 0 1 1 -14 0 a11 11 0 1 1 22 0" stroke="#7ae06a" stroke-width="4" fill="none"/><path d="M14 10 q6 -6 10 0 q4 6 10 0" stroke="#bfe8b0" stroke-width="3" fill="none"/>'),
  },
);

export const isEvo = (id: UpgradeId) => id.startsWith('evo');

export function upName(id: UpgradeId): string {
  return UPGRADES.find(u => u.id === id)!.name[lang];
}

export function upDesc(id: UpgradeId): string {
  return UPGRADES.find(u => u.id === id)!.desc[lang];
}
