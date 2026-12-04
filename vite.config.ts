import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  optimizeDeps: { exclude: ['@dimforge/rapier3d'] },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'three-core', test: /\/three\/build\/three\.core\.js$/ }],
        },
      },
    },
  },
});
