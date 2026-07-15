import { NextRequest, NextResponse } from 'next/server'
import { handleVerifyWeekly } from '@/lib/reporting/api/verify'

export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const site = formData.get('site') as string | null
  if (!file || !site) return NextResponse.json({ error: 'file and site are required' }, { status: 422 })
  const buffer = Buffer.from(await file.arrayBuffer())
  const result = await handleVerifyWeekly(buffer, site)
  if ('error' in result) return NextResponse.json(result, { status: 422 })
  return NextResponse.json(result)
}
