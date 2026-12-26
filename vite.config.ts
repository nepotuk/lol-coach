import { defineConfig } from 'vite';
export default defineConfig({ base: './', define: { __STAND__: Date.now() }, build: { target: 'es2022', cssCodeSplit: false, assetsInlineLimit: 0, modulePreload: { polyfill: false } }, oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } } } as any);
