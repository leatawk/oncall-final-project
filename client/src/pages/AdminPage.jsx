// Administrators: suspend (or make live again) business listings, and hide reviews that break the rules.
// Businesses go live as soon as they are created.
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Loader2, Star, ExternalLink, Phone, Mail } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { fetchAdminProviders, setProviderStatus, fetchAdminReviews, setReviewVisibility } from '../api/admin.api.js'
import BusinessLogo from '../components/ui/BusinessLogo.jsx'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import RatingStars from '../components/ui/RatingStars.jsx'
import { formatDate } from '../utils/format.js'

// New businesses are live at once; administrators suspend or reject a listing that breaks the rules
const STATUSES = [
  ['verified', 'Live'],
  ['pending', 'Waiting'],
  ['rejected', 'Rejected'],
  ['suspended', 'Suspended'],
]
const STATUS_LABEL = Object.fromEntries(STATUSES)

function ReasonBox({ label, action, danger, onSubmit, onCancel }) {
  const [reason, setReason] = useState('')
  const [state, setState] = useState({ busy: false, error: null })
  async function submit(e) {
    e.preventDefault()
    setState({ busy: true, error: null })
    try {
      await onSubmit(reason)
    } catch (err) {
      setState({ busy: false, error: err })
    }
  }
  const err = fieldErrors(state.error).reason
  return (
    <form className="reason-box" onSubmit={submit}>
      <label className="field-label" htmlFor="reason-input">{label}</label>
      <textarea id="reason-input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={Boolean(err)} autoFocus />
      {err && <p className="field-error">{err}</p>}
      <ErrorMessage error={state.error && !err ? state.error : null} />
      <div className="button-row">
        <button type="submit" className={`button ${danger ? 'button-danger' : 'button-primary'} button-small`} disabled={state.busy}>
          {state.busy && <Loader2 size={16} className="spin" aria-hidden="true" />} {action}
        </button>
        <button type="button" className="button button-ghost button-small" onClick={onCancel}>Back</button>
      </div>
    </form>
  )
}

function BusinessRow({ b, onChanged }) {
  const [asking, setAsking] = useState(null) // 'rejected' | 'suspended'
  const [state, setState] = useState({ busy: false, error: null })
  async function change(status, reason) {
    await setProviderStatus(b.id, status, reason)
    setAsking(null)
    onChanged()
  }
  async function approve() {
    setState({ busy: true, error: null })
    try {
      await change('verified')
    } catch (err) {
      setState({ busy: false, error: err })
    }
  }
  const gaps = [
    !b.category && 'no category',
    !b.services && 'no services',
    !b.serviceAreaCount && 'no service area',
    !b.hoursSet && 'no opening hours',
    !b.description && 'no description',
  ].filter(Boolean)

  return (
    <li className="admin-row">
      <div className="admin-row-main">
        <BusinessLogo name={b.displayName} url={b.logoUrl} size="lg" />
        <div>
          <h3>
            <Link to={`/providers/${b.id}`}>{b.displayName}</Link>{' '}
            <span className={`status status-provider-${b.status}`}>{STATUS_LABEL[b.status]}</span>
          </h3>
          <p className="muted">
            {b.category ?? 'No category'}{b.services && `: ${b.services}`}
          </p>
          <p className="admin-row-facts">
            <span>{b.ownerName}</span>
            <span className="inline-icon"><Mail size={14} aria-hidden="true" /> {b.email}</span>
            {b.phone && <span className="inline-icon"><Phone size={14} aria-hidden="true" /> {b.phone}</span>}
            {b.city && <span>{b.city}</span>}
            <span>Registered {formatDate(b.createdAt)}</span>
            {b.rating.count > 0 && <RatingStars average={b.rating.average} count={b.rating.count} compact />}
          </p>
          {b.description && <p className="admin-row-desc">{b.description}</p>}
          {gaps.length > 0 && <p className="field-hint">Listing incomplete: {gaps.join(', ')}.</p>}
          {b.statusReason && b.status !== 'verified' && <p className="field-hint">Reason given: {b.statusReason}</p>}
        </div>
      </div>
      {!asking && (
        <div className="admin-row-actions">
          <Link to={`/providers/${b.id}`} className="button button-ghost button-small"><ExternalLink size={16} aria-hidden="true" /> Preview</Link>
          {b.status !== 'verified' && (
            <button type="button" className="button button-primary button-small" onClick={approve} disabled={state.busy}>
              {state.busy && <Loader2 size={16} className="spin" aria-hidden="true" />} {b.status === 'pending' ? 'Approve' : 'Make live again'}
            </button>
          )}
          {b.status === 'pending' && <button type="button" className="button button-secondary button-small" onClick={() => setAsking('rejected')}>Reject</button>}
          {b.status === 'verified' && <button type="button" className="button button-secondary button-small" onClick={() => setAsking('suspended')}>Suspend</button>}
        </div>
      )}
      {asking && (
        <ReasonBox
          label={asking === 'rejected' ? 'Why is it not approved? The business sees this.' : 'Why is it suspended? The business sees this.'}
          action={asking === 'rejected' ? 'Reject' : 'Suspend'}
          danger
          onSubmit={(reason) => change(asking, reason)}
          onCancel={() => setAsking(null)}
        />
      )}
      <ErrorMessage error={state.error} />
    </li>
  )
}

function Businesses() {
  const [params, setParams] = useSearchParams()
  const status = STATUSES.some(([s]) => s === params.get('status')) ? params.get('status') : 'verified'
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const { data, error, loading, reload } = useApi((signal) => fetchAdminProviders(status, query, signal), [status, query])

  return (
    <section aria-labelledby="biz-admin-title">
      <h2 id="biz-admin-title" className="section-title">Businesses</h2>
      <div className="admin-toolbar">
        <nav className="tabs" aria-label="Business status">
          {STATUSES.map(([s, label]) => (
            <button key={s} type="button" className={`tab ${s === status ? 'is-active' : ''}`} aria-current={s === status ? 'page' : undefined}
              onClick={() => setParams({ tab: 'businesses', status: s })}>
              {label}{data?.counts?.[s] > 0 && <span className="tab-count">{data.counts[s]}</span>}
            </button>
          ))}
        </nav>
        <form className="admin-search" role="search" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()) }}>
          <label htmlFor="admin-q" className="visually-hidden">Search businesses</label>
          <input id="admin-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" />
          <button type="submit" className="button button-secondary button-small"><Search size={16} aria-hidden="true" /> Search</button>
        </form>
      </div>
      <ErrorMessage error={error} onRetry={reload} />
      {loading && !data && <Loading label="Loading businesses" />}
      {data && data.providers.length === 0 && (
        <EmptyState title={status === 'pending' ? 'Nothing waiting for approval' : 'No businesses here'}>
          {status === 'pending' ? 'New businesses go live at once, so this list is usually empty.' : 'Try another tab or search.'}
        </EmptyState>
      )}
      {data && data.providers.length > 0 && (
        <ul className="admin-list">{data.providers.map((b) => <BusinessRow key={b.id} b={b} onChanged={reload} />)}</ul>
      )}
    </section>
  )
}

function ReviewRow({ r, onChanged }) {
  const [asking, setAsking] = useState(false)
  const [state, setState] = useState({ busy: false, error: null })
  async function show() {
    setState({ busy: true, error: null })
    try {
      await setReviewVisibility(r.id, false)
      onChanged()
    } catch (err) {
      setState({ busy: false, error: err })
    }
  }
  return (
    <li className={`admin-row ${r.hidden ? 'is-hidden' : ''}`}>
      <div>
        <p className="review-head">
          <span className="review-stars" aria-label={`${r.rating} out of 5`}>
            {Array.from({ length: 5 }, (_, i) => <Star key={i} size={16} fill={i < r.rating ? 'currentColor' : 'none'} aria-hidden="true" />)}
          </span>
          <span className="muted">
            {r.reviewerIsSample ? 'Sample customer' : r.reviewerName} on <Link to={`/providers/${r.business.id}`}>{r.business.name}</Link>, {formatDate(r.createdAt)}
          </span>
        </p>
        <p>{r.comment}</p>
        {r.hidden && <p className="field-hint">Hidden: {r.hiddenReason}</p>}
      </div>
      {!asking && (
        <div className="admin-row-actions">
          {r.hidden ? (
            <button type="button" className="button button-secondary button-small" onClick={show} disabled={state.busy}>Show again</button>
          ) : (
            <button type="button" className="button button-secondary button-small" onClick={() => setAsking(true)}>Hide</button>
          )}
        </div>
      )}
      {asking && (
        <ReasonBox label="Why is this review hidden?" action="Hide review" danger
          onSubmit={async (reason) => { await setReviewVisibility(r.id, true, reason); setAsking(false); onChanged() }}
          onCancel={() => setAsking(false)} />
      )}
      <ErrorMessage error={state.error} />
    </li>
  )
}

function Reviews() {
  const [hidden, setHidden] = useState(false)
  const { data, error, loading, reload } = useApi((signal) => fetchAdminReviews(hidden, 1, signal), [hidden])
  return (
    <section aria-labelledby="rev-admin-title">
      <h2 id="rev-admin-title" className="section-title">Reviews</h2>
      <p className="muted">Hidden reviews no longer count in a business's rating.</p>
      <nav className="tabs" aria-label="Review visibility">
        <button type="button" className={`tab ${!hidden ? 'is-active' : ''}`} onClick={() => setHidden(false)}>Visible</button>
        <button type="button" className={`tab ${hidden ? 'is-active' : ''}`} onClick={() => setHidden(true)}>Hidden</button>
      </nav>
      <ErrorMessage error={error} onRetry={reload} />
      {loading && !data && <Loading label="Loading reviews" />}
      {data && data.reviews.length === 0 && <EmptyState title="No reviews here" />}
      {data && data.reviews.length > 0 && (
        <ul className="admin-list">{data.reviews.map((r) => <ReviewRow key={r.id} r={r} onChanged={reload} />)}</ul>
      )}
    </section>
  )
}

export default function AdminPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'reviews' ? 'reviews' : 'businesses'
  return (
    <main className="page">
      <div className="container">
        <header className="page-header">
          <h1 className="page-title">Administration</h1>
          <p className="lede">Approve new businesses before customers can see them, and moderate reviews.</p>
        </header>
        <nav className="segmented admin-switch" aria-label="Administration sections">
          <button type="button" className={`segment ${tab === 'businesses' ? 'is-active' : ''}`} aria-pressed={tab === 'businesses'} onClick={() => setParams({})}>Businesses</button>
          <button type="button" className={`segment ${tab === 'reviews' ? 'is-active' : ''}`} aria-pressed={tab === 'reviews'} onClick={() => setParams({ tab: 'reviews' })}>Reviews</button>
        </nav>
        {tab === 'businesses' ? <Businesses /> : <Reviews />}
      </div>
    </main>
  )
}
