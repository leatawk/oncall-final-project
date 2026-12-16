// Requests sent to the logged-in professional, by stage.
import { Link, useSearchParams } from 'react-router-dom'
import { Inbox, ChevronRight, MapPin, CalendarClock, Sparkles, Send, CalendarCheck, CircleCheckBig, Archive } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { useRealtimeEvent } from '../context/RealtimeContext.jsx'
import { fetchInbox } from '../api/inbox.api.js'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import { formatDate, formatDistance, formatMoney } from '../utils/format.js'

export const BUCKETS = [
  ['new', 'New'],
  ['quoted', 'Quoted'],
  ['booked', 'Booked'],
  ['done', 'Completed'],
  ['closed', 'Closed'],
]
const BUCKET_ICON = { new: Sparkles, quoted: Send, booked: CalendarCheck, done: CircleCheckBig, closed: Archive }
const EMPTY = {
  new: 'No new requests. Requests from customers in your service area appear here.',
  quoted: 'No quotations waiting for an answer.',
  booked: 'No upcoming jobs.',
  done: 'No completed jobs yet.',
  closed: 'Nothing here.',
}

export function bucketLine(r) {
  if (r.bucket === 'quoted') return `You quoted ${formatMoney(r.quotation.price, r.quotation.currency)}`
  if (r.bucket === 'booked') return `Booked for ${formatDate(r.booking.start, { dateStyle: 'medium', timeStyle: 'short' })}`
  if (r.bucket === 'done') return r.booking.reviewRating ? `Completed, rated ${r.booking.reviewRating}/5` : 'Completed'
  if (r.bucket === 'closed') return r.myStatus === 'declined' ? 'You declined' : r.bookedByOther ? 'The customer chose another professional' : 'Closed'
  return r.myStatus === 'sent' ? 'New' : 'Seen'
}

export default function ProviderRequestsPage() {
  const [params, setParams] = useSearchParams()
  const bucket = BUCKETS.some(([b]) => b === params.get('tab')) ? params.get('tab') : 'new'
  const { data, error, loading, reload } = useApi((signal) => fetchInbox(bucket, signal), [bucket])
  useRealtimeEvent('request', reload)

  return (
    <main className="page">
      <div className="container container-mid">
        <header className="page-header">
          <h1 className="page-title">Requests</h1>
          <p className="lede">Customers who need your services. Reply with a quotation, or message them first.</p>
        </header>
        <nav className="tabs tabs-tiles" aria-label="Request stages">
          {BUCKETS.map(([b, label]) => {
            const Icon = BUCKET_ICON[b]
            return (
              <button key={b} type="button" className={`tab tile-${b} ${b === bucket ? 'is-active' : ''}`} aria-current={b === bucket ? 'page' : undefined}
                onClick={() => setParams(b === 'new' ? {} : { tab: b })}>
                <Icon size={20} aria-hidden="true" />
                <span className="tab-count">{data?.counts?.[b] ?? 0}</span>
                <span className="tab-label">{label}</span>
              </button>
            )
          })}
        </nav>
        <ErrorMessage error={error} onRetry={reload} />
        {loading && !data && <Loading label="Loading requests" />}
        {data && data.requests.length === 0 && <EmptyState icon={Inbox} title="Nothing to show">{EMPTY[bucket]}</EmptyState>}
        {data && data.requests.length > 0 && (
          <ul className="request-list">
            {data.requests.map((r) => (
              <li key={r.id}>
                <Link to={`/provider/requests/${r.id}`} className={`request-row ${r.myStatus === 'sent' ? 'is-unseen' : ''}`}>
                  <div>
                    <p className="muted">{r.service.name}, from {r.customer.name} {r.customer.isSample && <SampleBadge />}</p>
                    <h2>{r.title}</h2>
                    <p className="request-row-facts">
                      <span className="inline-icon"><MapPin size={15} aria-hidden="true" /> {r.location.label ?? 'Location on the map'}{r.location.distanceMeters !== null && `, ${formatDistance(r.location.distanceMeters)}`}</span>
                      {r.preferredStart && (
                        <span className="inline-icon"><CalendarClock size={15} aria-hidden="true" /> {formatDate(r.preferredStart, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                      )}
                    </p>
                  </div>
                  <div className="request-row-meta">
                    <span className={`status status-bucket-${r.bucket}`}>{bucketLine(r)}</span>
                    <span className="muted">Received {formatDate(r.sentAt)}</span>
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
