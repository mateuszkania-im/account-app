import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

import { DEFAULT_ENDPOINT } from './server/endpoint.ts'
import { sessionProxy } from './server/vite-plugin.ts'

function contentSecurityPolicy(): Plugin {
  const policy = [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self'",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ]
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy.join('; ') },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig(({ mode }) => {
  const endpoint = loadEnv(mode, process.cwd(), 'GRAPHQL_')['GRAPHQL_ENDPOINT'] || DEFAULT_ENDPOINT

  return {
    plugins: [react(), contentSecurityPolicy(), sessionProxy(endpoint)],
    resolve: { tsconfigPaths: true },
    build: {
      chunkSizeWarningLimit: 700,
      assetsInlineLimit: 0,
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/testing/setup.ts',
      include: ['{src,server}/**/*.test.{ts,tsx}'],
    },
  }
})
