import { NextRequest, NextResponse } from 'next/server'

// In demo mode: reject writes (except the chat assistant) and routes that export data or run jobs
const ALLOWED_WRITES = ['/api/assistant/chat']
const BLOCKED_GETS = [
  '/api/leads/export',
  '/api/accounts/retention-sweep',
  '/api/accounts/upsell-scan',
]

export function middleware(req: NextRequest) {
  if (process.env.DEMO_MODE !== 'true') return NextResponse.next()

  const path = req.nextUrl.pathname
  const isWrite = req.method !== 'GET' && req.method !== 'HEAD'
  if (!ALLOWED_WRITES.includes(path) && (isWrite || BLOCKED_GETS.includes(path))) {
    return NextResponse.json({ error: 'This is a read-only demo.' }, { status: 403 })
  }
  return NextResponse.next()
}

export const config = { matcher: '/api/:path*' }
