import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    globals: true,
    passWithNoTests: true,
    // Load .env / .env.local from the project root so integration tests that hit
    // the real Supabase project (e.g. reportStore.test.ts) can read the same
    // NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY vars Next.js uses.
    env: loadEnv(mode, process.cwd(), ''),
  },
}))
