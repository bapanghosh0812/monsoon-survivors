import { useStore, type KeyStore } from './storage';

/** One small wrapper over the Poki and CrazyGames SDKs, so the game code stays the same on every portal. */

export type PlatformId = 'web' | 'poki' | 'crazy';
export const PLATFORM: PlatformId = (import.meta.env.VITE_PLATFORM as PlatformId) || 'web';

interface PokiSDKType {
  init(): Promise<void>;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  commercialBreak(onStart?: () => void): Promise<void>;
  rewardedBreak(o?: { size?: string; onStart?: () => void }): Promise<boolean>;
}
interface CrazyCallbacks { adStarted?: () => void; adFinished?: () => void; adError?: (e: unknown) => void }
interface CrazySDKType {
  init(): Promise<void>;
  environment?: string;
  game: {
    gameplayStart(): void; gameplayStop(): void; loadingStart(): void; loadingStop(): void; happytime(): void;
    settings?: { muteAudio?: boolean };
    addSettingsChangeListener?(cb: (s: { muteAudio?: boolean }) => void): void;
  };
  data?: KeyStore;
  ad: { requestAd(kind: 'midgame' | 'rewarded', cb: CrazyCallbacks): void };
  user?: { systemInfo?: { locale?: string; device?: { type?: string } } };
}

const w = window as unknown as { PokiSDK?: PokiSDKType; CrazyGames?: { SDK: CrazySDKType } };

class Platform {
  ready = false;
  private playing = false;
  /** called with true while an ad runs: the game mutes and blocks input */
  onAd: ((running: boolean) => void) | null = null;

  async init(): Promise<void> {
    try {
      if (PLATFORM === 'poki' && w.PokiSDK) await w.PokiSDK.init();
      if (PLATFORM === 'crazy' && w.CrazyGames) {
        const sdk = w.CrazyGames.SDK;
        await sdk.init();
        sdk.game.loadingStart();
        // progress (coins, shop, heroes, stars) goes through the CrazyGames Data module
        if (sdk.data) useStore(sdk.data);
      }
    } catch {
      // the game must start even when the SDK cannot (ad blockers and so on)
    }
    this.ready = true;
  }

  loadingFinished(): void {
    try {
      if (PLATFORM === 'poki') w.PokiSDK?.gameLoadingFinished();
      if (PLATFORM === 'crazy') w.CrazyGames?.SDK.game.loadingStop();
    } catch { /* ignore */ }
  }

  gameplayStart(): void {
    if (this.playing) return;
    this.playing = true;
    try {
      if (PLATFORM === 'poki') w.PokiSDK?.gameplayStart();
      if (PLATFORM === 'crazy') w.CrazyGames?.SDK.game.gameplayStart();
    } catch { /* ignore */ }
  }

  gameplayStop(): void {
    if (!this.playing) return;
    this.playing = false;
    try {
      if (PLATFORM === 'poki') w.PokiSDK?.gameplayStop();
      if (PLATFORM === 'crazy') w.CrazyGames?.SDK.game.gameplayStop();
    } catch { /* ignore */ }
  }

  /** CrazyGames can mute the game from its own page; calls back now and on every change. */
  onPortalMute(cb: (muted: boolean) => void): void {
    try {
      if (PLATFORM !== 'crazy') return;
      const g = w.CrazyGames?.SDK.game;
      if (!g) return;
      cb(!!g.settings?.muteAudio);
      g.addSettingsChangeListener?.(s => cb(!!s.muteAudio));
    } catch { /* ignore */ }
  }

  happyTime(): void {
    try { if (PLATFORM === 'crazy') w.CrazyGames?.SDK.game.happytime(); } catch { /* ignore */ }
  }

  /** Phone or tablet? CrazyGames asks games to go by its system info, not touch detection. */
  isTouchDevice(): boolean {
    try {
      if (PLATFORM === 'crazy') {
        const t = w.CrazyGames?.SDK.user?.systemInfo?.device?.type;
        if (t) return t !== 'desktop';
      }
    } catch { /* ignore */ }
    return matchMedia('(pointer: coarse)').matches;
  }

  /** Locale from the portal when it gives one. */
  locale(): string | null {
    try {
      if (PLATFORM === 'crazy') return w.CrazyGames?.SDK.user?.systemInfo?.locale ?? null;
    } catch { /* ignore */ }
    return null;
  }

  /** An ad between runs. Resolves when the game may go on, ad or not. */
  commercialBreak(): Promise<void> {
    this.gameplayStop();
    return new Promise(resolve => {
      const done = () => { this.onAd?.(false); resolve(); };
      try {
        if (PLATFORM === 'poki' && w.PokiSDK) {
          w.PokiSDK.commercialBreak(() => this.onAd?.(true)).then(done, done);
          return;
        }
        if (PLATFORM === 'crazy' && w.CrazyGames) {
          w.CrazyGames.SDK.ad.requestAd('midgame', { adStarted: () => this.onAd?.(true), adFinished: done, adError: done });
          return;
        }
      } catch { /* fall through */ }
      done();
    });
  }

  /** A rewarded ad the player chose. Resolves true only when the reward was earned. */
  rewarded(): Promise<boolean> {
    this.gameplayStop();
    return new Promise(resolve => {
      const fin = (ok: boolean) => { this.onAd?.(false); resolve(ok); };
      try {
        if (PLATFORM === 'poki' && w.PokiSDK) {
          w.PokiSDK.rewardedBreak({ size: 'medium', onStart: () => this.onAd?.(true) }).then(ok => fin(!!ok), () => fin(false));
          return;
        }
        if (PLATFORM === 'crazy' && w.CrazyGames) {
          w.CrazyGames.SDK.ad.requestAd('rewarded', { adStarted: () => this.onAd?.(true), adFinished: () => fin(true), adError: () => fin(false) });
          return;
        }
      } catch { /* fall through */ }
      // plain web build (no ad network): the reward is simply given
      fin(true);
    });
  }

  /** Whether the reward buttons should say that an ad plays. */
  get hasAds(): boolean { return PLATFORM !== 'web'; }
}

export const platform = new Platform();
