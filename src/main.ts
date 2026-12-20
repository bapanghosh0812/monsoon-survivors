import './style.css';
import { platform } from './platform';
import { load } from './storage';

// keep the page from scrolling under the game
window.addEventListener('wheel', e => e.preventDefault(), { passive: false });
window.addEventListener('keydown', e => {
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
}, { passive: false });

// the game modules read saved progress when they load, so load them after the portal SDK
// (and its save module) is ready
platform.init().then(async () => {
  const [{ Game }, i18n, { sfx }] = await Promise.all([import('./game'), import('./i18n'), import('./audio')]);
  platform.onPortalMute(m => sfx.portalMute(m));
  // CrazyGames asks games to follow the locale it reports, unless the player chose a language
  const loc = platform.locale();
  if (loc && load<string | null>('lang', null) == null) i18n.setLang(loc.toLowerCase().startsWith('hi') ? 'hi' : 'en');
  document.documentElement.lang = i18n.lang;
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  try {
    new Game(canvas);
  } catch (err) {
    console.error(err);
    const el = document.getElementById('fail');
    if (el) el.style.display = 'flex';
  }
  platform.loadingFinished();
});
