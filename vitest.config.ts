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
    // Several test files hit the same live Supabase report_settings table and share
    // global keys (e.g. 'oguryRate' is used by both reportStore.test.ts and the
    // reporting/api tests). Running test files in parallel let one file's
    // afterEach/afterAll cleanup delete a row mid-flight in another file's
    // assertion, causing intermittent flaky failures. Serialize file execution to
    // keep these live-DB tests deterministic.
    fileParallelism: false,
  },
}))
