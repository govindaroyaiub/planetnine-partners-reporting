import { NextRequest, NextResponse } from 'next/server'
import { handleConfigUpdate } from '@/lib/reporting/api/config'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const result = await handleConfigUpdate(body)
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid request' }, { status: 422 })
  }
}
