import { defineConfig, fontProviders } from 'astro/config';
import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// A whole Chinese font is several megabytes, so only the characters written in
// src/ are downloaded. Restart the dev server after adding new ones.
const src = path.resolve(__dirname, 'src');
const chinese = [
  ...new Set(
    readdirSync(src, { recursive: true })
      .filter((file) => /\.(astro|ts)$/.test(file))
      .flatMap((file) => readFileSync(path.join(src, file), 'utf8').match(/[\u3000-\u9fff\uff00-\uffef]/g) ?? []),
  ),
].sort();
const chineseFont = {
  provider: fontProviders.google(),
  styles: ['normal'],
  fallbacks: [],
  options: { experimental: { glyphs: chinese } },
};

// https://astro.build/config
export default defineConfig({
    site: 'https://leo-lee.dev',

    i18n: {
      defaultLocale: 'en',
      locales: ['en', 'zh'],
    },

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
      { ...chineseFont, name: 'Noto Sans TC', cssVariable: '--webfont-noto-sans-tc', weights: ['100 900'] },
      { ...chineseFont, name: 'Noto Serif TC', cssVariable: '--webfont-noto-serif-tc', weights: [600] },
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