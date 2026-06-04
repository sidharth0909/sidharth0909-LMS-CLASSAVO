export interface User {
  id: number
  email: string
  full_name: string
  role: 'instructor' | 'student'
  date_joined: string
}

export interface AuthTokens {
  access: string
  refresh: string
}

export interface LoginResponse {
  message: string
  user: User
  tokens: AuthTokens
}

export interface RegisterData {
  email: string
  full_name: string
  role: 'instructor' | 'student'
  password: string
  confirm_password: string
}

const ACCESS_TOKEN_KEY = 'access_token'
const REFRESH_TOKEN_KEY = 'refresh_token'
const USER_KEY = 'user'

export function saveTokens(tokens: AuthTokens): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access)
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh)
    document.cookie = `access_token=${tokens.access}; path=/; max-age=3600`
  }
}

export function saveUser(user: User): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(USER_KEY, JSON.stringify(user))
    document.cookie = `user_role=${user.role}; path=/; max-age=3600`
  }
}

export function getAccessToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem(ACCESS_TOKEN_KEY)
  }
  return null
}

export function getRefreshToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  }
  return null
}

export function getUser(): User | null {
  if (typeof window !== 'undefined') {
    const user = localStorage.getItem(USER_KEY)
    if (user) {
      return JSON.parse(user) as User
    }
  }
  return null
}

export function clearAuth(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    document.cookie = 'access_token=; path=/; max-age=0'
    document.cookie = 'user_role=; path=/; max-age=0'
  }
}

export function isAuthenticated(): boolean {
  return getAccessToken() !== null
}

export function isInstructor(): boolean {
  return getUser()?.role === 'instructor'
}

export function isStudent(): boolean {
  return getUser()?.role === 'student'
}
