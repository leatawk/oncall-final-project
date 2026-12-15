// One of the customer's requests: details, quotations to compare and accept, the booking,
// and the review once the job is completed.
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, MapPin, CalendarClock, Wallet, ArrowLeft, ExternalLink, MessageCircle, Loader2, Star } from 'lucide-react'
import { googleMapsLink } from '../components/map/mapSetup.js'
import { useApi } from '../hooks/useApi.js'
import { useRealtimeEvent } from '../context/RealtimeContext.jsx'
import { fetchRequest, acceptQuotation, completeBooking, cancelBooking, reviewBooking } from '../api/requests.api.js'
import { startConversation } from '../api/chat.api.js'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import BusinessLogo from '../components/ui/BusinessLogo.jsx'
import RatingStars from '../components/ui/RatingStars.jsx'
import StarInput from '../components/ui/StarInput.jsx'
import Field from '../components/ui/Field.jsx'
import { formatDate, formatDistance, formatMoney } from '../utils/format.js'
import { requestStatusLabel } from '../utils/status.js'

const RECIPIENT = { sent: 'Sent', viewed: 'Seen', declined: 'Declined', quoted: 'Sent a quotation' }

function ReviewForm({ booking, onDone }) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [state, setState] = useState({ busy: false, error: null })
  const errs = fieldErrors(state.error)
  async function submit(e) {
    e.preventDefault()
    setState({ busy: true, error: null })
    try {
      onDone((await reviewBooking(booking.id, rating || undefined, comment)).request)
    } catch (err) {
      setState({ busy: false, error: err })
    }
  }
  return (
    <form className="form-stack review-form" onSubmit={submit} noValidate>
      <div className={`field ${errs.rating ? 'field-invalid' : ''}`}>
        <span className="field-label">Your rating</span>
        <StarInput value={rating} onChange={setRating} />
        {errs.rating && <p className="field-error">{errs.rating}</p>}
      </div>
      <Field label="Your review" error={errs.comment} hint="What went well, what could be better. Other customers will read it.">
        {({ id, describedBy, invalid }) => <textarea id={id} rows={4} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} aria-describedby={describedBy} aria-invalid={invalid} />}
      </Field>
      <ErrorMessage error={state.error && !Object.keys(errs).length ? state.error : null} />
      <button type="submit" className="button button-primary" disabled={state.busy}>
        {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Submit review
      </button>
    </form>
  )
}

export default function RequestDetailPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { data, error, loading, reload, setData } = useApi((signal) => fetchRequest(id, signal), [id])
  const [action, setAction] = useState({ busy: null, error: null })
  const [cancelReason, setCancelReason] = useState('')
  const [showCancel, setShowCancel] = useState(false)
  useRealtimeEvent('request', (e) => String(e.requestId) === String(id) && reload())
  const r = data?.request

  async function run(name, fn) {
    setAction({ busy: name, error: null })
    try {
      await fn()
      setAction({ busy: null, error: null })
    } catch (err) {
      setAction({ busy: null, error: err })
    }
  }
  const message = (providerId) => run(`chat-${providerId}`, async () => {
    const res = await startConversation({ providerId, requestId: r.id })
    navigate(`/messages/${res.conversation.id}`)
  })

  const b = r?.booking
  const openQuotes = r?.quotations.filter((q) => q.status === 'pending') ?? []
  return (
    <main className="page">
      <div className="container container-narrow">
        <Link to="/requests" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> All my requests</Link>
        <ErrorMessage error={error} onRetry={reload} />
        {loading && !r && <Loading label="Loading request" />}
        {r && (
          <>
            {params.get('created') && (
              <div className="sent-card" role="status">
                <span className="sent-check" aria-hidden="true"><Check size={28} strokeWidth={3} /></span>
                <div>
                  <h2>Request sent</h2>
                  <p>
                    {r.recipients.length} professional{r.recipients.length === 1 ? ' has' : 's have'} your request. Their quotations will appear on this page.
                  </p>
                </div>
              </div>
            )}
            <header className="page-header">
              <p className="muted">{r.service.name}, {r.service.categoryName}</p>
              <h1 className="page-title">{r.title}</h1>
              <span className={`status status-${b?.status === 'completed' ? 'completed' : r.status}`}>{requestStatusLabel(r)}</span>
            </header>

            {b && (
              <section className="panel booking-card" aria-labelledby="booking-title">
                <h2 id="booking-title" className="panel-title">
                  {b.status === 'completed' ? 'Completed' : b.status === 'cancelled' ? 'Booking cancelled' : 'Your booking'}
                </h2>
                <p className="booking-line">
                  <strong><Link to={`/providers/${b.providerId}`}>{b.displayName}</Link></strong>, {formatMoney(b.price, b.currency)},{' '}
                  {formatDate(b.start, { dateStyle: 'full', timeStyle: 'short' })}
                </p>
                {b.status === 'cancelled' && b.cancellationReason && <p className="muted">Reason: {b.cancellationReason}</p>}
                {['confirmed', 'in_progress'].includes(b.status) && (
                  <>
                    <p className="muted">When the job is done, mark it as completed to leave a review.</p>
                    <div className="button-row">
                      <button type="button" className="button button-primary" disabled={Boolean(action.busy)}
                        onClick={() => run('complete', async () => { await completeBooking(b.id); reload() })}>
                        {action.busy === 'complete' ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />} Mark as completed
                      </button>
                      <button type="button" className="button button-secondary" disabled={Boolean(action.busy)} onClick={() => message(b.providerId)}>
                        <MessageCircle size={18} aria-hidden="true" /> Message
                      </button>
                      {!showCancel && <button type="button" className="button button-ghost" onClick={() => setShowCancel(true)}>Cancel booking</button>}
                    </div>
                    {showCancel && (
                      <div className="form-stack cancel-box">
                        <Field label="Why are you cancelling?" error={fieldErrors(action.error).reason}>
                          {({ id: fid }) => <textarea id={fid} rows={2} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />}
                        </Field>
                        <div className="button-row">
                          <button type="button" className="button button-danger" disabled={Boolean(action.busy)}
                            onClick={() => run('cancel', async () => { await cancelBooking(b.id, cancelReason); setShowCancel(false); reload() })}>
                            Cancel the booking
                          </button>
                          <button type="button" className="button button-ghost" onClick={() => setShowCancel(false)}>Keep it</button>
                        </div>
                      </div>
                    )}
                  </>
                )}
                {b.status === 'completed' && !b.review && (
                  <div className="review-box">
                    <h3>How was it?</h3>
                    <ReviewForm booking={b} onDone={(request) => setData({ request })} />
                  </div>
                )}
                {b.review && (
                  <div className="review-box">
                    <h3>Your review</h3>
                    <span className="review-stars" aria-label={`${b.review.rating} out of 5`}>
                      {Array.from({ length: 5 }, (_, i) => <Star key={i} size={18} fill={i < b.review.rating ? 'currentColor' : 'none'} aria-hidden="true" />)}
                    </span>
                    <p>{b.review.comment}</p>
                    {b.review.hidden && <p className="field-hint">An administrator has hidden this review from the public listing.</p>}
                  </div>
                )}
              </section>
            )}

            {!b && r.quotations.length > 0 && (
              <section className="panel" aria-labelledby="quotes-title">
                <h2 id="quotes-title" className="panel-title">Quotations</h2>
                <p className="muted">Compare and accept one. Accepting books that professional; the others are declined.</p>
                <ul className="quote-list">
                  {r.quotations.map((q) => (
                    <li key={q.id} className={`quote ${q.status !== 'pending' ? 'is-closed' : ''}`}>
                      <div className="quote-head">
                        <BusinessLogo name={q.displayName} url={q.logoUrl} size="md" />
                        <div>
                          <Link to={`/providers/${q.providerId}`} className="quote-name">{q.displayName}</Link>
                          <RatingStars average={q.rating.average} count={q.rating.count} compact />
                        </div>
                        <strong className="quote-price">{formatMoney(q.price, q.currency)}</strong>
                      </div>
                      <p className="inline-icon"><CalendarClock size={16} aria-hidden="true" /> {formatDate(q.start, { dateStyle: 'full', timeStyle: 'short' })} to {formatDate(q.end, { timeStyle: 'short' })}</p>
                      {q.message && <p className="quote-message">{q.message}</p>}
                      {q.status === 'pending' ? (
                        <div className="button-row">
                          <button type="button" className="button button-primary" disabled={Boolean(action.busy)}
                            onClick={() => run(`accept-${q.id}`, async () => setData({ request: (await acceptQuotation(r.id, q.id)).request }))}>
                            {action.busy === `accept-${q.id}` && <Loader2 size={18} className="spin" aria-hidden="true" />} Accept for {formatMoney(q.price, q.currency)}
                          </button>
                          <button type="button" className="button button-secondary" disabled={Boolean(action.busy)} onClick={() => message(q.providerId)}>
                            <MessageCircle size={18} aria-hidden="true" /> Ask a question
                          </button>
                        </div>
                      ) : (
                        <span className="status status-quiet">{q.status === 'expired' ? 'Expired' : q.status === 'rejected' ? 'Not chosen' : q.status}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <ErrorMessage error={action.error && !fieldErrors(action.error).reason ? action.error : null} />

            <section className="panel">
              <p className="prose">{r.description}</p>
              <ul className="detail-list">
                <li>
                  <MapPin size={18} aria-hidden="true" />
                  <span>
                    <strong>{r.location.label ?? 'Selected location'}</strong>
                    {r.location.address && <span className="muted"> {r.location.address}</span>}{' '}
                    <a href={googleMapsLink(r.location)} target="_blank" rel="noreferrer" className="inline-link">
                      Open in Google Maps <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </span>
                </li>
                <li>
                  <CalendarClock size={18} aria-hidden="true" />
                  {r.preferredStart
                    ? `${formatDate(r.preferredStart, { dateStyle: 'full', timeStyle: 'short' })}${r.preferredEnd ? ` to ${formatDate(r.preferredEnd, { timeStyle: 'short' })}` : ''}`
                    : 'No preferred time'}
                  {r.isFlexible && ' (flexible)'}
                </li>
                <li><Wallet size={18} aria-hidden="true" /> {r.budgetMax !== null ? `Budget up to ${formatMoney(r.budgetMax, r.currency)}` : 'No budget set'}, paid in cash</li>
              </ul>
            </section>

            <section className="panel">
              <h2 className="panel-title">Sent to</h2>
              <ul className="recipient-list">
                {r.recipients.map((x) => (
                  <li key={x.providerId}>
                    <BusinessLogo name={x.displayName} url={x.logoUrl} size="sm" />
                    <Link to={`/providers/${x.providerId}`}>{x.displayName}</Link> {x.isSample && <SampleBadge />}
                    <span className="muted">{formatDistance(x.distanceMeters)}</span>
                    <span className="status status-quiet">{RECIPIENT[x.status] ?? x.status}</span>
                    {!x.isSample && (
                      <button type="button" className="link-button" disabled={Boolean(action.busy)} onClick={() => message(x.providerId)}>
                        <MessageCircle size={16} aria-hidden="true" /> Message
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {!b && openQuotes.length === 0 && <p className="field-hint">Professionals reply with a price and a time. Quotations appear here as soon as they arrive.</p>}
            </section>
            <p className="footnote">Sent {formatDate(r.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</p>
          </>
        )}
      </div>
    </main>
  )
}
