import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { FullPageLoader } from '../components/ui/Spinner'
import { destinationAfterLogin, useMe, type Role } from '../lib/auth'

/** Renders the child routes only for signed-in users with one of `roles`. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { data: user, isPending, isError } = useMe()
  const location = useLocation()

  if (isPending) return <FullPageLoader />
  if (isError || !user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/masuk?next=${next}`} replace />
  }
  if (!roles.includes(user.role)) return <Navigate to={user.home_path} replace />
  return <Outlet />
}

/**
 * Login/register pages: signed-in users are sent on. Uses the same destination rule as the
 * login form, because both react to the same sign-in (the form navigates, and this guard
 * re-renders once the user is cached): if they disagreed, ?next would be lost.
 */
export function GuestOnly() {
  const { data: user, isPending } = useMe()
  const [params] = useSearchParams()
  if (isPending) return <FullPageLoader />
  if (user) return <Navigate to={destinationAfterLogin(user, params.get('next'))} replace />
  return <Outlet />
}
