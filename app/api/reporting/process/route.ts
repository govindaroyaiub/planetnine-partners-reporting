import { NextRequest, NextResponse } from 'next/server'
import { handleProcessUpload } from '@/lib/reporting/api/process'

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const fileEntries = formData.getAll('files') as File[]
    if (fileEntries.length === 0) {
      return NextResponse.json({ error: 'files is required' }, { status: 422 })
    }

    const files = await Promise.all(
      fileEntries.map(async (f) => ({ name: f.name, buffer: Buffer.from(await f.arrayBuffer()) }))
    )

    const result = await handleProcessUpload(files)
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid request' }, { status: 422 })
  }
}
