/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
    css: true,
    // Use the ESM build of graphql-language-service, as the browser build
    // does. Its CJS main loads a second graphql instance.
    alias: [
      {
        find: /^graphql-language-service$/,
        replacement: 'graphql-language-service/esm/index.js',
      },
    ],
  },
});
