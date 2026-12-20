import { defineConfig, Plugin } from 'vite';

// VITE_PLATFORM=poki or crazy adds that portal's SDK and writes to its own folder.
const platform = process.env.VITE_PLATFORM || 'web';

const sdk: Record<string, string> = {
  poki: '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>',
  crazy: '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
};

const injectSdk = (): Plugin => ({
  name: 'inject-portal-sdk',
  transformIndexHtml(html) {
    return sdk[platform] ? html.replace('</title>', '</title>\n' + sdk[platform]) : html;
  },
});

export default defineConfig({
  base: './',
  plugins: [injectSdk()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    // CrazyGames takes loose files, not a zip, and a file picker drops folders: keep every file at the top level
    assetsDir: platform === 'crazy' ? '' : 'assets',
    chunkSizeWarningLimit: 2000,
    outDir: platform === 'web' ? 'dist' : `dist-${platform}`,
  },
});
