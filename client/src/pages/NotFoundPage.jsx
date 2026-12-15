import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import EmptyState from '../components/ui/EmptyState.jsx'

export default function NotFoundPage() {
  return (
    <main className="page">
      <div className="container container-narrow">
        <EmptyState icon={Compass} title="Page not found" action={<Link className="button button-primary" to="/">Go to the home page</Link>}>
          This address does not match any OnCall page.
        </EmptyState>
      </div>
    </main>
  )
}
