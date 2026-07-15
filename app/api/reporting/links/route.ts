import { NextRequest, NextResponse } from 'next/server'
import { handleLinksUpdate } from '@/lib/reporting/api/links'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const result = await handleLinksUpdate(body)
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid request' }, { status: 422 })
  }
}
