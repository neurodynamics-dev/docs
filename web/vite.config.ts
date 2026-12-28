/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5180 },
  preview: { port: 5180 },
  /* o pdf-lib só desce quando alguém gera ou carimba um PDF; à parte, ele fica no cache quando o nosso código muda */
  build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'pdf-lib', test: /node_modules[\\/](@cantoo[\\/]pdf-lib|culori|html-entities|node-html-better-parser|fflate)[\\/]/ }] } } } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
