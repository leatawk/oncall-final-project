// A business's public profile: a header with logo, rating and the main actions (request,
// message, call, write a review), then about, services, reviews; contact details, opening
// hours and service area on the side.
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, BadgeCheck, Building2, Briefcase, Clock, Star, Phone, Mail, Globe, MessageCircle, Loader2, Clock3, Tag, PenLine, Trash2 } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useSearchLocation } from '../context/LocationContext.jsx'
import { fetchProvider, fetchProviderReviews } from '../api/providers.api.js'
import { fetchMyReview, deleteReview } from '../api/reviews.api.js'
import { startConversation } from '../api/chat.api.js'
import BusinessLogo from '../components/ui/BusinessLogo.jsx'
import ReviewSummary from '../components/ui/ReviewSummary.jsx'
import Stars from '../components/ui/Stars.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import ReviewItem from '../components/reviews/ReviewItem.jsx'
import ReviewForm from '../components/reviews/ReviewForm.jsx'
import ServiceAreaMap from '../components/map/ServiceAreaMap.jsx'
import { formatAvailability, formatDate, formatDistance, formatServicePrice, groupAvailability, yearsLabel } from '../utils/format.js'

const STATUS_NOTE = {
  pending: 'Waiting for approval. Only you and administrators can see this listing until it is approved.',
  rejected: 'Not approved. Customers cannot see this listing.',
  suspended: 'Suspended. Customers cannot see this listing.',
}
const waLink = (n) => `https://wa.me/${n.replace(/[^\d]/g, '').replace(/^0+/, '')}`

// Everyone's reviews except the viewer's own (shown separately, with Edit and Delete).
// The first page comes with the profile; "Show more reviews" loads the next pages.
function ReviewList({ p }) {
  const [extra, setExtra] = useState([])
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ busy: false, error: null })
  const all = [...p.reviews, ...extra]
  const others = all.filter((r) => !r.mine)
  const hasMore = all.length < p.reviewSummary.count

  async function more() {
    setState({ busy: true, error: null })
    try {
      const next = await fetchProviderReviews(p.id, page + 1)
      setExtra((x) => [...x, ...next.reviews.filter((r) => !all.some((a) => a.id === r.id))])
      setPage(page + 1)
      setState({ busy: false, error: null })
    } catch (err) {
      setState({ busy: false, error: err })
    }
  }

  if (others.length === 0) return null
  return (
    <>
      <ul className="review-list">{others.map((r) => <ReviewItem key={r.id} r={r} />)}</ul>
      <ErrorMessage error={state.error} />
      {hasMore && (
        <button type="button" className="button button-secondary reviews-more" onClick={more} disabled={state.busy}>
          {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Show more reviews
        </button>
      )}
    </>
  )
}

// The logged-in customer's own review, with Edit and Delete
function MyReview({ review, onEdit, onDeleted }) {
  const [confirming, setConfirming] = useState(false)
  const [state, setState] = useState({ busy: false, error: null })
  async function remove() {
    setState({ busy: true, error: null })
    try {
      onDeleted(await deleteReview(review.id))
    } catch (err) {
      setState({ busy: false, error: err })
    }
  }
  return (
    <div className="my-review">
      <p className="my-review-label">Your review</p>
      <ul className="review-list">
        <ReviewItem
          r={review}
          actions={
            <div className="review-actions">
              {review.hidden && <p className="field-hint">An administrator has hidden this review, so other customers do not see it.</p>}
              {!confirming ? (
                <>
                  <button type="button" className="button button-secondary button-small" onClick={onEdit}><PenLine size={16} aria-hidden="true" /> Edit</button>
                  <button type="button" className="button button-ghost button-small" onClick={() => setConfirming(true)}><Trash2 size={16} aria-hidden="true" /> Delete</button>
                </>
              ) : (
                <>
                  <span>Delete your review?</span>
                  <button type="button" className="button button-danger button-small" onClick={remove} disabled={state.busy}>
                    {state.busy && <Loader2 size={16} className="spin" aria-hidden="true" />} Delete review
                  </button>
                  <button type="button" className="button button-ghost button-small" onClick={() => setConfirming(false)} disabled={state.busy}>Keep it</button>
                </>
              )}
              <ErrorMessage error={state.error} />
            </div>
          }
        />
      </ul>
    </div>
  )
}

// For businesses, show the contact person only when it is a different name.
function contactName(p) {
  const name = p.fullName.replace(/^Sample\s+/, '')
  return name && name !== p.displayName ? name : null
}

export default function ProviderProfilePage() {
  const { id } = useParams()
  const { location } = useSearchLocation()
  const { data, error, loading, reload } = useApi((signal) => fetchProvider(id, location, signal), [id, location?.lat, location?.lng])
  const p = data?.provider
  const navigate = useNavigate()
  const { user } = useAuth()
  const isCustomer = user?.role === 'customer'
  const listed = p?.status === 'verified'
  const [chat, setChat] = useState({ busy: false, error: null })
  const [mine, setMine] = useState(null)
  const [writing, setWriting] = useState(false)
  const reviewsRef = useRef(null)
  const canMessage = p && isCustomer && listed

  // The customer's own review of this business (to show it with Edit and Delete)
  useEffect(() => {
    setMine(null)
    setWriting(false)
    if (!isCustomer) return undefined
    const ctrl = new AbortController()
    fetchMyReview(id, ctrl.signal).then((d) => setMine(d.review)).catch(() => {})
    return () => ctrl.abort()
  }, [id, isCustomer])

  async function openChat() {
    setChat({ busy: true, error: null })
    try {
      const res = await startConversation({ providerId: p.id })
      navigate(`/messages/${res.conversation.id}`)
    } catch (err) {
      setChat({ busy: false, error: err })
    }
  }
  function startReview() {
    setWriting(true)
    requestAnimationFrame(() => reviewsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  // After a review is posted, changed or deleted: show it, and reload the totals and the list
  function reviewChanged(res) {
    setMine(res.review)
    setWriting(false)
    reload()
  }
  // Back to the previous page when there is one in this site; a shared link opens with nowhere to go back to.
  const goBack = (e) => {
    e.preventDefault()
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate('/search')
  }
  const mainService = p?.services?.[0]
  const requestHref = p ? `/request/new?provider=${p.id}${mainService ? `&service=${mainService.slug}` : ''}` : '#'
  const summary = p?.reviewSummary

  return (
    <main className="page page-profile">
      <div className="container">
        <a href="/search" className="back-link" onClick={goBack}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </a>
        <ErrorMessage error={error} />
        {loading && !p && <Loading label="Loading profile" />}

        {p && (
          <>
          {STATUS_NOTE[p.status] && (
            <p className="alert alert-warning profile-status" role="status">
              <Clock3 size={18} aria-hidden="true" /> {STATUS_NOTE[p.status]}
              {user?.id === p.id && <> <Link to="/provider/business">Edit my business</Link></>}
            </p>
          )}

          <section className="profile-hero" aria-labelledby="profile-name">
            <div className="profile-banner" aria-hidden="true"><span /><span /><span /></div>
            <div className="profile-header">
              <BusinessLogo name={p.displayName} url={p.logoUrl} size="xl" />
              <div className="profile-hero-main">
                <h1 id="profile-name" className="page-title">
                  {p.displayName}
                  {p.isSample ? <SampleBadge /> : listed && <span className="badge badge-verified"><BadgeCheck size={14} aria-hidden="true" /> Verified</span>}
                </h1>
                <p className="profile-sub">
                  {p.category && (
                    <Link to={`/services/${p.category.slug}`} className="profile-category"><Tag size={15} aria-hidden="true" /> {p.category.name}</Link>
                  )}
                  {p.providerType === 'business' ? (
                    <span className="inline-icon"><Building2 size={16} aria-hidden="true" /> Business{contactName(p) && `, contact person ${contactName(p)}`}</span>
                  ) : (
                    <span className="inline-icon"><BadgeCheck size={16} aria-hidden="true" /> Independent professional</span>
                  )}
                </p>
                <a href="#reviews" className="profile-rating">
                  {summary.count > 0 ? (
                    <>
                      <Stars value={summary.average} size={22} />
                      <strong>{summary.average.toFixed(1)}</strong>
                      <span>{summary.count} review{summary.count === 1 ? '' : 's'}</span>
                    </>
                  ) : (
                    <><Stars value={0} size={22} /> <span>No reviews yet</span></>
                  )}
                </a>
                <ul className="profile-facts">
                  <li className="inline-icon">
                    <MapPin size={16} aria-hidden="true" />
                    <span>
                      {p.city}
                      {p.distanceMeters !== null && (
                        <span className="muted" title="Straight-line distance, not driving distance">, {formatDistance(p.distanceMeters)}</span>
                      )}
                    </span>
                  </li>
                  <li className={`inline-icon profile-availability ${p.availableToday ? 'is-today' : ''}`}>
                    <Clock size={16} aria-hidden="true" /> {formatAvailability(p.availability, p.availableToday)}
                  </li>
                  {p.yearsExperience !== null && (
                    <li className="inline-icon"><Briefcase size={16} aria-hidden="true" /> {yearsLabel(p.yearsExperience)}</li>
                  )}
                </ul>
              </div>
              <div className="profile-actions">
                {isCustomer && listed && <Link to={requestHref} className="button button-primary">Request service</Link>}
                {canMessage && (
                  <button type="button" className="button button-secondary" onClick={openChat} disabled={chat.busy}>
                    {chat.busy ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <MessageCircle size={18} aria-hidden="true" />} Message {p.displayName}
                  </button>
                )}
                {p.contact.phone && (
                  <a href={`tel:${p.contact.phone.replace(/\s/g, '')}`} className="button button-ghost"><Phone size={18} aria-hidden="true" /> Call</a>
                )}
                {isCustomer && listed && (
                  <button type="button" className="button button-ghost" onClick={startReview}>
                    <Star size={18} aria-hidden="true" /> {mine ? 'Edit your review' : 'Write a review'}
                  </button>
                )}
                <ErrorMessage error={chat.error} />
              </div>
            </div>
          </section>

          <div className="profile-layout">
            <div className="profile-main">
              {p.bio && (
                <section className="profile-section" aria-labelledby="about-title">
                  <h2 id="about-title" className="subsection-title">About</h2>
                  <p className="prose">{p.bio}</p>
                </section>
              )}

              <section className="profile-section" aria-labelledby="services-title">
                <h2 id="services-title" className="subsection-title">Services and prices</h2>
                <ul className="service-price-list">
                  {(p.services ?? []).map((s) => (
                    <li key={s.slug}>
                      <div>
                        <h3>{s.name}</h3>
                        <p className="service-price">{formatServicePrice(s)}</p>
                      </div>
                      {isCustomer && listed && (
                        <Link to={`/request/new?provider=${p.id}&service=${s.slug}`} className="button button-primary button-small">
                          Request service
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="footnote">Final prices are confirmed in a quotation before you book. Payment is in cash.</p>
              </section>

              <section className="profile-section profile-reviews" id="reviews" ref={reviewsRef} aria-labelledby="reviews-title">
                <div className="section-row">
                  <h2 id="reviews-title" className="subsection-title">
                    Reviews {summary.count > 0 && <span className="muted">({summary.count})</span>}
                  </h2>
                  {isCustomer && listed && !mine && !writing && (
                    <button type="button" className="button button-primary" onClick={startReview}>
                      <Star size={18} aria-hidden="true" /> Write a review
                    </button>
                  )}
                </div>
                <ReviewSummary summary={summary} />
                {writing && (
                  <ReviewForm provider={p} existing={mine} onSaved={reviewChanged} onCancel={() => setWriting(false)} />
                )}
                {mine && !writing && <MyReview review={mine} onEdit={() => setWriting(true)} onDeleted={reviewChanged} />}
                {summary.count === 0 && !mine && !writing && (
                  <EmptyState icon={Star} title="No reviews yet">
                    {isCustomer && listed ? 'Be the first to tell others how it went.' : 'Reviews from customers appear here.'}
                  </EmptyState>
                )}
                <ReviewList key={`${summary.count}-${summary.average}`} p={p} />
              </section>
            </div>

            <aside className="profile-aside">
              <div className="panel profile-contact">
                <h2 className="panel-title">Contact</h2>
                {Object.values(p.contact).some(Boolean) && (
                <ul className="contact-list">
                  {p.contact.phone && <li><Phone size={18} aria-hidden="true" /> <a href={`tel:${p.contact.phone.replace(/\s/g, '')}`}>{p.contact.phone}</a></li>}
                  {p.contact.whatsapp && <li><MessageCircle size={18} aria-hidden="true" /> <a href={waLink(p.contact.whatsapp)} target="_blank" rel="noreferrer">WhatsApp {p.contact.whatsapp}</a></li>}
                  {p.contact.email && <li><Mail size={18} aria-hidden="true" /> <a href={`mailto:${p.contact.email}`}>{p.contact.email}</a></li>}
                  {p.contact.website && <li><Globe size={18} aria-hidden="true" /> <a href={p.contact.website} target="_blank" rel="noreferrer">{p.contact.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></li>}
                </ul>
                )}
                {!Object.values(p.contact).some(Boolean) && (
                  <p className="muted">No contact details listed.{canMessage ? ' Use Message at the top, or send a request.' : ''}</p>
                )}
                {p.sampleLogin && (
                  <p className="sample-login">
                    Sample business. To answer its messages, open a private window and log in as{' '}
                    <strong>{p.sampleLogin.email}</strong> with the password <strong>{p.sampleLogin.password}</strong>.
                    This works only on your development server.
                  </p>
                )}
              </div>

              <div className="panel">
                <h2 className="panel-title">Opening hours</h2>
                <p className="inline-icon muted"><Clock size={16} aria-hidden="true" /> {formatAvailability(p.availability, p.availableToday)}</p>
                <table className="hours-table">
                  <tbody>
                    {groupAvailability(p.availability).map((d) => (
                      <tr key={d.name}>
                        <th scope="row">{d.name}</th>
                        <td className={d.slots.length ? '' : 'muted'}>{d.slots.length ? d.slots.join(', ') : 'Closed'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="field-hint">Times are Beirut time.</p>
              </div>

              {p.serviceAreas.length > 0 && (
                <div className="panel">
                  <h2 className="panel-title">Service area</h2>
                  <ServiceAreaMap areas={p.serviceAreas} />
                  <ul className="area-list">
                    {p.serviceAreas.map((a) => (
                      <li key={a.label}>{a.label}, up to {Math.round(a.radiusMeters / 1000)} km</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="field-hint">Member since {formatDate(p.memberSince, { month: 'long', year: 'numeric' })}</p>
            </aside>

            {/* Phones: the main action stays in reach instead of sitting below the reviews and map */}
            {isCustomer && listed && (
            <div className="profile-sticky-cta">
              <div>
                <strong>{p.displayName}</strong>
                <span className="muted">{mainService ? formatServicePrice(mainService) : 'Quotation on request'}</span>
              </div>
              <Link to={requestHref} className="button button-primary">Request service</Link>
            </div>
            )}
          </div>
          </>
        )}
      </div>
    </main>
  )
}
