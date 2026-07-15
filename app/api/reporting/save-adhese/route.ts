import { NextRequest, NextResponse } from 'next/server'
import { handleSaveAdhese } from '@/lib/reporting/api/saveAdhese'

export async function POST(req: NextRequest) {
  try {
    const result = await handleSaveAdhese(await req.json())
    if ('error' in result) return NextResponse.json(result, { status: 404 })
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid request' }, { status: 422 })
  }
}
