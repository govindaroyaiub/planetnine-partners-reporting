import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      signInWithPassword: vi.fn(async ({ email }: { email: string }) => {
        if (email === 'bad@example.com') {
          return { error: { message: 'Invalid login credentials' } }
        }
        return { error: null }
      }),
    },
  })),
}))

import { login } from '@/app/(auth)/login/actions'

describe('login', () => {
  it('returns an error object for invalid credentials', async () => {
    const formData = new FormData()
    formData.set('email', 'bad@example.com')
    formData.set('password', 'wrong')
    const result = await login(undefined, formData)
    expect(result).toEqual({ error: 'Invalid login credentials' })
  })
})
