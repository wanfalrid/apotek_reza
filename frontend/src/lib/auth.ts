import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, isApiError } from './api'

export type Role = 'customer' | 'apoteker' | 'kurir' | 'admin'

export type User = {
  id: number
  name: string
  email: string
  phone: string | null
  role: Role
  role_label: string
  home_path: string
  is_active: boolean
  created_at: string
}

export const ROLE_HOME: Record<Role, string> = {
  customer: '/akun',
  apoteker: '/apoteker',
  kurir: '/kurir',
  admin: '/admin',
}

const PANEL_PREFIXES = Object.values(ROLE_HOME)

export const meKey = ['auth', 'me'] as const

async function fetchMe(): Promise<User | null> {
  try {
    const { data } = await api.get<{ data: User }>('/auth/me')
    return data.data
  } catch (e) {
    if (isApiError(e, 401)) return null
    throw e
  }
}

/** The signed-in user, or null for guests. */
export function useMe() {
  return useQuery({ queryKey: meKey, queryFn: fetchMe, staleTime: 5 * 60_000 })
}

/**
 * Where to go after login: the requested page if this role may open it, otherwise the role's panel.
 * Only same-site paths are accepted (no open redirects).
 */
export function destinationAfterLogin(user: User, next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return user.home_path
  const inOtherPanel = PANEL_PREFIXES.some((p) => p !== user.home_path && (next === p || next.startsWith(`${p}/`)))
  return inOtherPanel ? user.home_path : next
}

export type LoginInput = { email: string; password: string; remember?: boolean }
export type RegisterInput = {
  name: string
  email: string
  phone: string
  password: string
  password_confirmation: string
  accept_terms: boolean
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: LoginInput) => (await api.post<{ data: User }>('/auth/login', input)).data.data,
    onSuccess: (user) => qc.setQueryData(meKey, user),
  })
}

export function useRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: RegisterInput) => (await api.post<{ data: User }>('/auth/register', input)).data.data,
    onSuccess: (user) => qc.setQueryData(meKey, user),
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; phone: string }) => (await api.patch<{ data: User }>('/auth/me', input)).data.data,
    onSuccess: (user) => qc.setQueryData(meKey, user),
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      await api.post('/auth/logout')
    },
    onSettled: () => {
      qc.clear()
      qc.setQueryData(meKey, null)
    },
  })
}
