import { Link } from 'react-router-dom'
import { FileText, Plus, ChevronRight } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { fetchMyRequests } from '../api/requests.api.js'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import { formatDate } from '../utils/format.js'
import { requestStatusLabel } from '../utils/status.js'

export default function MyRequestsPage() {
  const { data, error, loading, reload } = useApi((signal) => fetchMyRequests(signal), [])
  return (
    <main className="page">
      <div className="container container-narrow">
        <header className="page-header page-header-row">
          <h1 className="page-title">My requests</h1>
          {data?.requests.length > 0 && (
            <Link to="/services" className="button button-secondary button-small">
              <Plus size={16} aria-hidden="true" /> New request
            </Link>
          )}
        </header>
        <ErrorMessage error={error} onRetry={reload} />
        {loading && <Loading label="Loading your requests" />}
        {data && data.requests.length === 0 && (
          <EmptyState icon={FileText} title="You have not requested a service yet" action={<Link to="/services" className="button button-primary">Explore services</Link>}>
            Find a professional, then send a request to get a quotation.
          </EmptyState>
        )}
        {data && data.requests.length > 0 && (
          <ul className="request-list">
            {data.requests.map((r) => (
              <li key={r.id}>
                <Link to={`/requests/${r.id}`} className="request-row">
                  <div>
                    <p className="muted">{r.service.name}</p>
                    <h2>{r.title}</h2>
                  </div>
                  <div className="request-row-meta">
                    <span className={`status status-${r.booking?.status === 'completed' ? 'completed' : r.status}`}>{requestStatusLabel(r)}</span>
                    <span className="muted">Sent {formatDate(r.createdAt)} to {r.recipients.length} professional{r.recipients.length === 1 ? '' : 's'}</span>
                  </div>
                  <ChevronRight size={18} aria-hidden="true" className="request-row-chevron" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
