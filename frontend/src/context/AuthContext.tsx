'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { useRouter } from 'next/navigation'
import { isAxiosError } from 'axios'
import api from '@/lib/api'
import { User, RegisterData, AuthTokens } from '@/lib/auth'
import * as authHelpers from '@/lib/auth'

interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (data: RegisterData) => Promise<User>
  logout: () => void
  refreshUser: () => Promise<void>
}

interface AuthResponse {
  message: string
  user: User
  tokens: AuthTokens
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined

    if (typeof data?.error === 'string') {
      return data.error
    }

    if (typeof data?.message === 'string') {
      return data.message
    }

    if (data?.errors) {
      return JSON.stringify(data.errors)
    }
  }

  return 'Something went wrong.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const logout = useCallback(() => {
    authHelpers.clearAuth()
    setUser(null)
    router.push('/login')
  }, [router])

  const refreshUser = useCallback(async () => {
    const response = await api.get<User>('/api/auth/me/')
    authHelpers.saveUser(response.data)
    setUser(response.data)
  }, [])

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    try {
      const response = await api.post<AuthResponse>('/api/auth/login/', {
        email,
        password,
      })

      authHelpers.saveTokens(response.data.tokens)
      authHelpers.saveUser(response.data.user)
      setUser(response.data.user)

      return response.data.user
    } catch (error) {
      throw new Error(getErrorMessage(error))
    }
  }, [])

  const register = useCallback(async (data: RegisterData): Promise<User> => {
    try {
      const response = await api.post<AuthResponse>('/api/auth/register/', data)

      authHelpers.saveTokens(response.data.tokens)
      authHelpers.saveUser(response.data.user)
      setUser(response.data.user)

      return response.data.user
    } catch (error) {
      throw new Error(getErrorMessage(error))
    }
  }, [])

  useEffect(() => {
    async function initAuth() {
      const accessToken = authHelpers.getAccessToken()
      const refreshToken = authHelpers.getRefreshToken()

      if (accessToken && refreshToken) {
        authHelpers.saveTokens({ access: accessToken, refresh: refreshToken })

        const cachedUser = authHelpers.getUser()
        if (cachedUser) {
          authHelpers.saveUser(cachedUser)
          setUser(cachedUser)
        }

        try {
          await refreshUser()
        } catch {
          logout()
        }
      }

      setIsLoading(false)
    }

    initAuth()
  }, [logout, refreshUser])

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)

  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}
