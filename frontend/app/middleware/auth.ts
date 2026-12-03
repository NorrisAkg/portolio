export default defineNuxtRouteMiddleware(async (to) => {
  const { user, fetchMe } = useAuth()
  const localePath = useLocalePath()

  // Load session if empty
  if (!user.value) {
    await fetchMe()
  }

  const path = to.path.replace(/\/$/, '')
  const adminPath = localePath('/admin')
  const isAdminPath = path === adminPath || path.startsWith(`${adminPath}/`)
  const isLoginPage = path === localePath('/admin/login')

  if (isAdminPath) {
    if (!isLoginPage && !user.value) {
      return navigateTo(localePath('/admin/login'))
    }
    if (isLoginPage && user.value) {
      return navigateTo(adminPath)
    }
  }
})
