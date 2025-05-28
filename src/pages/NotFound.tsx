import { Link } from 'react-router-dom'
import { EmptyState } from '../components/States'

export default function NotFound() {
  return (
    <EmptyState
      title="Page not found"
      message="The page you are looking for does not exist or has moved."
      action={
        <Link className="btn" to="/">
          Back to dashboard
        </Link>
      }
    />
  )
}
