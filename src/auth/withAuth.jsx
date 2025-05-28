import { useAuth } from './AuthContext'

// Gives class components the current user as `props.auth`.
export default function withAuth(Component) {
  function WithAuth(props) {
    const auth = useAuth()
    return <Component {...props} auth={auth} />
  }
  WithAuth.displayName = 'withAuth(' + (Component.displayName || Component.name || 'Component') + ')'
  return WithAuth
}
