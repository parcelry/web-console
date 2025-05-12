/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'
import react from '@vitejs/plugin-react'

// Mirrors the /api/<service>/ locations in docker/default.conf.template.
function serviceProxy(prefix: string, target: string): Record<string, ProxyOptions> {
  return {
    [prefix]: {
      target,
      changeOrigin: true,
      rewrite: (path) => path.slice(prefix.length) || '/',
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      port: Number(env.VITE_PORT) || 5173,
      proxy: {
        ...serviceProxy('/api/core', env.VITE_CORE_API_URL || 'http://localhost:8000'),
        ...serviceProxy('/api/inventory', env.VITE_INVENTORY_URL || 'http://localhost:8080'),
        ...serviceProxy('/api/shipping', env.VITE_SHIPPING_URL || 'http://localhost:3000'),
        ...serviceProxy('/api/notifications', env.VITE_NOTIFICATIONS_URL || 'http://localhost:8085'),
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/setupTests.js'],
      css: false,
      restoreMocks: true,
    },
  }
})
