const PREFIX = 'monsoon-survivors:';

/** localStorage, or a portal's save module with the same shape (CrazyGames Data module). */
export interface KeyStore { getItem(key: string): string | null; setItem(key: string, value: string): void }
let store: KeyStore | null = null;
export function useStore(s: KeyStore): void { store = s; }
const backend = (): KeyStore => store ?? localStorage;

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = backend().getItem(PREFIX + key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    backend().setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage can be blocked; the game works without it */
  }
}
