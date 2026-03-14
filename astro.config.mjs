import { defineConfig } from 'astro/config';
import path from 'path';
import { fileURLToPath } from 'url';

import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://astro.build/config
export default defineConfig({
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