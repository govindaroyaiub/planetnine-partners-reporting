'use client'

import { useActionState } from 'react'
import { login } from './actions'

export default function LoginPage() {
  const [state, formAction] = useActionState(login, undefined)

  return (
    <main className="mx-auto mt-24 max-w-sm space-y-4">
      <h1 className="text-xl font-semibold">Planet Nine Partner Reporting</h1>
      <form action={formAction} className="space-y-3">
        <input
          name="email"
          type="email"
          required
          placeholder="Email"
          className="w-full rounded border px-3 py-2"
        />
        <input
          name="password"
          type="password"
          required
          placeholder="Password"
          className="w-full rounded border px-3 py-2"
        />
        <button type="submit" className="w-full rounded bg-black px-3 py-2 text-white">
          Sign in
        </button>
      </form>
      {state?.error && (
        <div className="rounded border border-red-500 bg-red-50 px-3 py-2 text-red-700">
          {state.error}
        </div>
      )}
    </main>
  )
}
