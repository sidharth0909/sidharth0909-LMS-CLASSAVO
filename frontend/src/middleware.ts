import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const accessToken = request.cookies.get('access_token')?.value
  const userRole = request.cookies.get('user_role')?.value

  if (!accessToken) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (pathname.startsWith('/instructor') && userRole !== 'instructor') {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (pathname.startsWith('/student') && userRole !== 'student') {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/instructor/:path*', '/student/:path*'],
}
