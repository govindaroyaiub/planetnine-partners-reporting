import { NextRequest, NextResponse } from 'next/server'
import { handleSaveAdheseBatch } from '@/lib/reporting/api/saveAdhese'

export async function POST(req: NextRequest) {
  try {
    const result = await handleSaveAdheseBatch(await req.json())
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid request' }, { status: 422 })
  }
}
