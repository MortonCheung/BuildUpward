import { execSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [
    react(),
    {
      name: 'official-build-id',
      transformIndexHtml() {
        return [
          {
            tag: 'meta',
            attrs: { name: 'bu-head', content: execSync('git rev-parse HEAD').toString().trim() },
          },
          {
            tag: 'meta',
            attrs: {
              name: 'build-upward',
              content: 'BU-night-02:' + (command === 'build' ? 'production' : process.cwd()),
            },
          },
        ]
      },
    },
  ],
  server: {
    port: 5191,
    strictPort: true,
    host: '127.0.0.1',
  },
  build: {
    target: 'es2022',
  },
  test: {
    environment: 'node',
    include: ['tests/*.test.ts'],
    testTimeout: 20000,
  },
}))
