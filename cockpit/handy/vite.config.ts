import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
// Eigener Bau neben der App, damit sich die Stile nicht mischen. Landet unter dist/cockpit/.
export default defineConfig({ root: fileURLToPath(new URL('.', import.meta.url)), base: './', publicDir: false, build: { outDir: '../../dist/cockpit', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false } }, oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } } } as any);
