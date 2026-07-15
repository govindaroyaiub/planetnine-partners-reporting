import { NextRequest, NextResponse } from 'next/server'
import { handleVerify } from '@/lib/reporting/api/verify'

export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const file = formData.get('file') as File | null
  if (!file) return NextResponse.json({ error: 'file is required' }, { status: 422 })
  const buffer = Buffer.from(await file.arrayBuffer())
  const result = await handleVerify(buffer)
  if ('error' in result) return NextResponse.json(result, { status: 422 })
  return NextResponse.json(result)
}
