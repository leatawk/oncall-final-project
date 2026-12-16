// One request, as the professional sees it: details, map, and what to do next
// (send or update a quotation, decline, message the customer, finish or cancel the job).
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, CalendarClock, Wallet, MessageCircle, Loader2, Check, X } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { useRealtimeEvent } from '../context/RealtimeContext.jsx'
import { fetchInboxItem, sendQuotation, declineRequest } from '../api/inbox.api.js'
import { completeBooking, cancelBooking } from '../api/requests.api.js'
import { startConversation } from '../api/chat.api.js'
import MapPreview from '../components/map/MapPreview.jsx'
import Field from '../components/ui/Field.jsx'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import { bucketLine } from './ProviderRequestsPage.jsx'
import { formatDate, formatDistance, formatMoney } from '../utils/format.js'

// "2026-12-20T10:00" in Beirut time for a datetime-local input
function beirutLocalInput(date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).reduce((a, p) => ({ ...a, [p.type]: p.value }), {})
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
// The other way: a Beirut wall-clock time -> an exact moment
function fromBeirutLocal(value) {
  const guess = new Date(`${value}:00Z`)
  const shown = new Date(beirutLocalInput(guess) + ':00Z')
  return new Date(guess.getTime() - (shown.getTime() - guess.getTime()))
}

function QuoteForm({ r, onDone }) {
  const defaultStart = r.quotation?.start ? new Date(r.quotation.start) : r.preferredStart ? new Date(r.preferredStart) : new Date(Date.now() + 24 * 3600 * 1000)
  const [form, setForm] = useState({
    price: r.quotation?.price ?? '',
    start: beirutLocalInput(defaultStart < new Date() ? new Date(Date.now() + 24 * 3600 * 1000) : defaultStart),
    durationHours: r.quotation ? (new Date(r.quotation.end) - new Date(r.quotation.start)) / 3600000 : 2,
    message: r.quotation?.message ?? '',
  })
  const [state, setState] = useState({ busy: false, error: null })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const errs = fieldErrors(state.error)

  async function submit(e) {
    e.preventDefault()
    setState({ busy: true, error: null })
    try {
      const res = await sendQuotation(r.id, {
        price: form.price === '' ? undefined : Number(form.price),
        start: form.start ? fromBeirutLocal(form.start).toISOString() : undefined,
        durationHours: Number(form.durationHours),
        message: form.message || undefined,
      })
      onDone(res.request)
    } catch (err) {
      setState({ busy: false, error: err })
    }
  }

  return (
    <form className="form-stack" onSubmit={submit} noValidate>
      <div className="form-row">
        <Field label="Your price (USD)" error={errs.price} hint="The total for this job, paid in cash">
          {({ id, invalid, describedBy }) => <input id={id} type="number" min="0" step="1" inputMode="decimal" value={form.price} onChange={set('price')} aria-invalid={invalid} aria-describedby={describedBy} />}
        </Field>
        <Field label="How long it takes" error={errs.durationHours}>
          {({ id }) => (
            <select id={id} value={form.durationHours} onChange={set('durationHours')}>
              {[1, 2, 3, 4, 5, 6, 8, 10, 24, 48].map((h) => <option key={h} value={h}>{h < 24 ? `${h} hour${h === 1 ? '' : 's'}` : `${h / 24} day${h === 24 ? '' : 's'}`}</option>)}
            </select>
          )}
        </Field>
      </div>
      <Field label="When you can come" error={errs.start} hint="Beirut time">
        {({ id, invalid, describedBy }) => <input id={id} type="datetime-local" value={form.start} onChange={set('start')} aria-invalid={invalid} aria-describedby={describedBy} />}
      </Field>
      <Field label="Message to the customer" optional error={errs.message}>
        {({ id }) => <textarea id={id} rows={3} maxLength={2000} value={form.message} onChange={set('message')} placeholder="What is included, what to prepare…" />}
      </Field>
      <ErrorMessage error={state.error && !Object.keys(errs).length ? state.error : null} />
      <button type="submit" className="button button-primary" disabled={state.busy}>
        {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} {r.quotation?.status === 'pending' ? 'Update quotation' : 'Send quotation'}
      </button>
    </form>
  )
}

export default function ProviderRequestDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, error, loading, reload, setData } = useApi((signal) => fetchInboxItem(id, signal), [id])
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

  const canQuote = r && ['new', 'quoted'].includes(r.bucket)
  return (
    <main className="page">
      <div className="container container-mid">
        <Link to="/provider/requests" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> All requests</Link>
        <ErrorMessage error={error} onRetry={reload} />
        {loading && !r && <Loading label="Loading request" />}
        {r && (
          <div className="detail-layout">
            <div className="detail-main">
              <header className="page-header">
                <p className="muted">{r.service.name}, from {r.customer.name} {r.customer.isSample && <SampleBadge />}</p>
                <h1 className="page-title">{r.title}</h1>
                <span className={`status status-bucket-${r.bucket}`}>{bucketLine(r)}</span>
              </header>
              <section className="panel">
                <p className="prose">{r.description}</p>
                <ul className="detail-list">
                  <li>
                    <MapPin size={18} aria-hidden="true" />
                    <span>
                      <strong>{r.location.label ?? 'Location on the map'}</strong>
                      {r.location.distanceMeters !== null && <span className="muted">, {formatDistance(r.location.distanceMeters)} from your base</span>}
                      {r.location.address && <span className="muted"> {r.location.address}</span>}
                    </span>
                  </li>
                  <li>
                    <CalendarClock size={18} aria-hidden="true" />
                    {r.preferredStart ? formatDate(r.preferredStart, { dateStyle: 'full', timeStyle: 'short' }) : 'No preferred time'}
                    {r.isFlexible && ' (flexible)'}
                  </li>
                  <li><Wallet size={18} aria-hidden="true" /> {r.budgetMax !== null ? `Budget up to ${formatMoney(r.budgetMax, r.currency)}` : 'No budget given'}, paid in cash</li>
                </ul>
                {!r.location.address && <p className="field-hint">The exact address is shared once the customer books you.</p>}
              </section>
              <MapPreview point={r.location} zoom={14} title="Map of the job location" note="The area of the job. The exact address is shared after booking." />
            </div>

            <aside className="detail-aside">
              {r.booking && (
                <section className="panel">
                  <h2 className="panel-title">{r.booking.status === 'completed' ? 'Job completed' : r.booking.status === 'cancelled' ? 'Booking cancelled' : 'Booked'}</h2>
                  <p><strong>{formatMoney(r.booking.price)}</strong>, {formatDate(r.booking.start, { dateStyle: 'full', timeStyle: 'short' })}</p>
                  {r.booking.status === 'cancelled' && r.booking.cancellationReason && <p className="muted">Reason: {r.booking.cancellationReason}</p>}
                  {r.booking.reviewRating && <p className="muted">The customer rated this job {r.booking.reviewRating}/5.</p>}
                  {['confirmed', 'in_progress'].includes(r.booking.status) && (
                    <div className="button-row">
                      <button type="button" className="button button-primary" disabled={Boolean(action.busy)}
                        onClick={() => run('complete', async () => { await completeBooking(r.booking.id); reload() })}>
                        {action.busy === 'complete' ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />} Mark job as completed
                      </button>
                      {!showCancel && <button type="button" className="button button-ghost" onClick={() => setShowCancel(true)}>Cancel booking</button>}
                    </div>
                  )}
                  {showCancel && (
                    <div className="form-stack cancel-box">
                      <Field label="Why are you cancelling?" error={fieldErrors(action.error).reason}>
                        {({ id }) => <textarea id={id} rows={2} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />}
                      </Field>
                      <div className="button-row">
                        <button type="button" className="button button-danger" disabled={Boolean(action.busy)}
                          onClick={() => run('cancel', async () => { await cancelBooking(r.booking.id, cancelReason); setShowCancel(false); reload() })}>
                          Cancel the booking
                        </button>
                        <button type="button" className="button button-ghost" onClick={() => setShowCancel(false)}>Keep it</button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {canQuote && (
                <section className="panel">
                  <h2 className="panel-title">{r.quotation?.status === 'pending' ? 'Your quotation' : 'Send a quotation'}</h2>
                  {r.quotation?.status === 'pending' && (
                    <p className="muted">Sent: {formatMoney(r.quotation.price)} for {formatDate(r.quotation.start, { dateStyle: 'medium', timeStyle: 'short' })}. You can update it until the customer accepts.</p>
                  )}
                  <QuoteForm key={r.quotation?.id ?? 'new'} r={r} onDone={(request) => setData({ request })} />
                </section>
              )}

              <section className="panel">
                <h2 className="panel-title">Questions?</h2>
                <button type="button" className="button button-secondary button-block" disabled={Boolean(action.busy)}
                  onClick={() => run('chat', async () => {
                    const res = await startConversation({ requestId: r.id })
                    navigate(`/messages/${res.conversation.id}`)
                  })}>
                  <MessageCircle size={18} aria-hidden="true" /> Message {r.customer.name.split(' ')[0]}
                </button>
                {canQuote && (
                  <button type="button" className="button button-ghost button-block" disabled={Boolean(action.busy)}
                    onClick={() => run('decline', async () => setData({ request: (await declineRequest(r.id)).request }))}>
                    <X size={18} aria-hidden="true" /> Decline this request
                  </button>
                )}
              </section>
              <ErrorMessage error={action.error && !fieldErrors(action.error).reason ? action.error : null} />
            </aside>
          </div>
        )}
      </div>
    </main>
  )
}
