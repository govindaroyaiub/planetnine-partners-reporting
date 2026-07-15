import { describe, it, expect } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'

describe('createAdminClient', () => {
  it('throws if SUPABASE_SERVICE_ROLE_KEY is missing', () => {
    const original = process.env.SUPABASE_SERVICE_ROLE_KEY
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    expect(() => createAdminClient()).toThrow()
    process.env.SUPABASE_SERVICE_ROLE_KEY = original
  })
})
