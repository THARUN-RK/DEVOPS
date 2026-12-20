import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { api, setUnauthorizedHandler, TOKEN_KEY, USER_KEY } from '../lib/api'
import type { User } from '../lib/types'

interface AuthContextValue {
  user: User | null
  token: string | null
  loading: boolean
  savedIds: Set<number>
  login: (email: string, password: string) => Promise<User>
  register: (payload: Record<string, unknown>) => Promise<User>
  logout: () => void
  refreshSaved: () => Promise<void>
  toggleSave: (scholarshipId: number, knownSaved?: boolean) => Promise<'saved' | 'removed'>
  updateUserName: (name: string) => void
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  loading: true,
  savedIds: new Set(),
  login: async () => {
    throw new Error('AuthProvider missing')
  },
  register: async () => {
    throw new Error('AuthProvider missing')
  },
  logout: () => {},
  refreshSaved: async () => {},
  toggleSave: async () => 'saved',
  updateUserName: () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem(USER_KEY)
      return saved ? (JSON.parse(saved) as User) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState<boolean>(() => Boolean(localStorage.getItem(TOKEN_KEY)))
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set())

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setToken(null)
    setUser(null)
    setSavedIds(new Set())
  }, [])

  const refreshSaved = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setSavedIds(new Set())
      return
    }
    try {
      const { data } = await api.get<{ id: number }[]>('/api/saved')
      setSavedIds(new Set(data.map((item) => item.id)))
    } catch {
      // Keep existing state if temporarily unreachable
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  useEffect(() => {
    const existing = localStorage.getItem(TOKEN_KEY)
    if (!existing) {
      setLoading(false)
      return
    }
    let active = true
    api
      .get<User>('/api/auth/me')
      .then(({ data }) => {
        if (!active) return
        setUser(data)
        localStorage.setItem(USER_KEY, JSON.stringify(data))
        return refreshSaved()
      })
      .catch((err) => {
        if (!active) return
        if (err?.response?.status === 401) {
          logout()
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [logout, refreshSaved])

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await api.post<{ access_token: string; user: User }>('/api/auth/login', {
        email,
        password,
      })
      localStorage.setItem(TOKEN_KEY, data.access_token)
      localStorage.setItem(USER_KEY, JSON.stringify(data.user))
      setToken(data.access_token)
      setUser(data.user)
      await refreshSaved()
      return data.user
    },
    [refreshSaved],
  )

  const register = useCallback(
    async (payload: Record<string, unknown>) => {
      const { data } = await api.post<{ access_token: string; user: User }>(
        '/api/auth/register',
        payload,
      )
      localStorage.setItem(TOKEN_KEY, data.access_token)
      localStorage.setItem(USER_KEY, JSON.stringify(data.user))
      setToken(data.access_token)
      setUser(data.user)
      setSavedIds(new Set())
      return data.user
    },
    [],
  )

  const toggleSave = useCallback(
    async (scholarshipId: number, knownSaved?: boolean): Promise<'saved' | 'removed'> => {
      const isCurrentlySaved = knownSaved !== undefined ? knownSaved : savedIds.has(scholarshipId)
      if (isCurrentlySaved) {
        await api.delete(`/api/saved/${scholarshipId}`)
        setSavedIds((prev) => {
          const next = new Set(prev)
          next.delete(scholarshipId)
          return next
        })
        return 'removed'
      }
      await api.post(`/api/saved/${scholarshipId}`)
      setSavedIds((prev) => {
        const next = new Set(prev)
        next.add(scholarshipId)
        return next
      })
      return 'saved'
    },
    [savedIds],
  )

  const updateUserName = useCallback((name: string) => {
    setUser((prev) => {
      if (!prev) return prev
      const updated = { ...prev, full_name: name }
      localStorage.setItem(USER_KEY, JSON.stringify(updated))
      return updated
    })
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        savedIds,
        login,
        register,
        logout,
        refreshSaved,
        toggleSave,
        updateUserName,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
