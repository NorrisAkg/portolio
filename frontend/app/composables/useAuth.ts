import type { AdminUser } from '#shared/types/user'

export const useAuth = () => {
  const user = useState<AdminUser | null>('auth-user', () => null)
  const loading = useState<boolean>('auth-loading', () => false)

  const fetchMe = async () => {
    const event = import.meta.server ? useRequestEvent() : undefined
    try {
      if (event) {
        event.node.res.setHeader('Cache-Control', 'private, no-store')
        const response = await event.fetch('/api/auth/me')
        const cookies = response.headers.getSetCookie()
        if (cookies.length) event.node.res.appendHeader('Set-Cookie', cookies)
        user.value = response.ok ? await response.json() as AdminUser | null : null
      } else {
        user.value = await $fetch<AdminUser | null>('/api/auth/me')
      }
      return user.value
    } catch {
      user.value = null
      return null
    }
  }

  const login = async (email: string, password: string) => {
    loading.value = true
    try {
      const response = await $fetch<{ user: AdminUser }>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      user.value = response.user
      return true
    } finally {
      loading.value = false
    }
  }

  const logout = async () => {
    loading.value = true
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // ignore
    } finally {
      user.value = null
      loading.value = false
    }
  }

  const isAuthenticated = computed(() => !!user.value)

  return {
    user,
    loading,
    isAuthenticated,
    fetchMe,
    login,
    logout,
  }
}
