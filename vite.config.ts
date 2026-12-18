import { defineConfig } from 'vite-plus';
import react from '@vitejs/plugin-react';

// 一个 Vite+ 配置文件同时管理 dev / build / lint / fmt。
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1400,
  },
  lint: {
    ignorePatterns: ['dist/**'],
  },
  fmt: {
    semi: true,
    singleQuote: true,
  },
});
