import { defineConfig, fontProviders } from 'astro/config';
import path from 'path';
import { fileURLToPath } from 'url';

import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://astro.build/config
export default defineConfig({
    // Served from this site and preloaded in Layout.astro, with fallbacks resized
    // to match, so text does not flash or jump while the fonts load.
    fonts: [
      {
        provider: fontProviders.google(),
        name: 'Outfit',
        cssVariable: '--webfont-outfit',
        weights: ['100 900'],
        styles: ['normal'],
        fallbacks: ['sans-serif'],
      },
      {
        provider: fontProviders.google(),
        name: 'Young Serif',
        cssVariable: '--webfont-young-serif',
        weights: [400],
        styles: ['normal'],
        fallbacks: ['Georgia', 'serif'],
      },
    ],

    vite: {
      css: {
          preprocessorOptions: {
              scss: {
                  additionalData: `@use "${path.resolve(__dirname, './src/styles/variables.scss')}" as *;`,
              },
          },
      },

      plugins: [tailwindcss()],
    },
});