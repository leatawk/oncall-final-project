import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, BadgeCheck, Building2, Briefcase, Clock, Star, Phone, Mail, Globe, MessageCircle, Loader2, Clock3, Tag } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useSearchLocation } from '../context/LocationContext.jsx'
import { fetchProvider, fetchProviderReviews } from '../api/providers.api.js'
import { startConversation } from '../api/chat.api.js'
import BusinessLogo from '../components/ui/BusinessLogo.jsx'
import ReviewSummary from '../components/ui/ReviewSummary.jsx'
import RatingStars from '../components/ui/RatingStars.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import ServiceAreaMap from '../components/map/ServiceAreaMap.jsx'
import { formatAvailability, formatDate, formatDistance, formatServicePrice, groupAvailability, yearsLabel } from '../utils/format.js'

const STATUS_NOTE = {
  pending: 'Waiting for approval. Only you and administrators can see this listing until it is approved.',
  rejected: 'Not approved. Customers cannot see this listing.',
  suspended: 'Suspended. Customers cannot see this listing.',
}
const waLink = (n) => `https://wa.me/${n.replace(/[^\d]/g, '').replace(/^0+/, '')}`

function Review({ r }) {
  return (
    <li className="review">
      <div className="review-head">
        <span className="review-stars" aria-label={`${r.rating} out of 5`}>
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} size={16} fill={i < r.rating ? 'currentColor' : 'none'} aria-hidden="true" />
          ))}
        </span>
        <span className="muted">
          {r.reviewerIsSample ? 'Sample customer' : r.reviewerName}, {r.serviceName}, {formatDate(r.createdAt)}
        </span>
      </div>
      {r.comment && <p>{r.comment}</p>}
      {r.providerReply && <p className="review-reply">Reply: {r.providerReply}</p>}
    </li>
  )
}

// First page comes with the profile; "Show more reviews" loads the next pages.
function Reviews({ p }) {
  const [extra, setExtra] = useState([])
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ busy: false, error: null })
  const all = [...p.reviews, ...extra]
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

  if (all.length === 0) {
    return (
      <EmptyState icon={Star} title="No reviews yet">
        Reviews appear after customers complete a booking with this business.
      </EmptyState>
    )
  }
  return (
    <>
      <ReviewSummary summary={p.reviewSummary} />
      <ul className="review-list">{all.map((r) => <Review key={r.id} r={r} />)}</ul>
      <ErrorMessage error={state.error} />
      {hasMore && (
        <button type="button" className="button button-secondary" onClick={more} disabled={state.busy}>
          {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Show more reviews
        </button>
      )}
    </>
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
  const { data, error, loading } = useApi((signal) => fetchProvider(id, location, signal), [id, location?.lat, location?.lng])
  const p = data?.provider
  const navigate = useNavigate()
  const { user } = useAuth()
  const [chat, setChat] = useState({ busy: false, error: null })
  const canMessage = p && user?.role === 'customer' && p.status === 'verified'
  async function openChat() {
    setChat({ busy: true, error: null })
    try {
      const res = await startConversation({ providerId: p.id })
      navigate(`/messages/${res.conversation.id}`)
    } catch (err) {
      setChat({ busy: false, error: err })
    }
  }
  // Back to the previous page when there is one in this site; a shared link opens with nowhere to go back to.
  const goBack = (e) => {
    e.preventDefault()
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate('/search')
  }
  const mainService = p?.services?.[0]
  const requestHref = p ? `/request/new?provider=${p.id}${mainService ? `&service=${mainService.slug}` : ''}` : '#'

  return (
    <main className="page">
      <div className="container">
        <a href="/search" className="back-link" onClick={goBack}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </a>
        <ErrorMessage error={error} />
        {loading && <Loading label="Loading profile" />}

        {p && (
          <>
          {STATUS_NOTE[p.status] && (
            <p className="alert alert-warning profile-status" role="status">
              <Clock3 size={18} aria-hidden="true" /> {STATUS_NOTE[p.status]}
              {user?.id === p.id && <> <Link to="/provider/business">Edit my business</Link></>}
            </p>
          )}
          <div className="profile-layout">
            <div className="profile-main">
              <header className="profile-header">
                <BusinessLogo name={p.displayName} url={p.logoUrl} size="xl" />
                <div>
                  <h1 className="page-title">
                    {p.displayName} {p.isSample && <SampleBadge />}
                  </h1>
                  <p className="profile-sub">
                    {p.category && (
                      <span className="inline-icon"><Tag size={15} aria-hidden="true" /> <Link to={`/services/${p.category.slug}`}>{p.category.name}</Link></span>
                    )}
                    {p.providerType === 'business' ? (
                      <span className="inline-icon"><Building2 size={15} aria-hidden="true" /> Business{contactName(p) && `, contact person ${contactName(p)}`}</span>
                    ) : (
                      <span className="inline-icon"><BadgeCheck size={15} aria-hidden="true" /> Verified professional</span>
                    )}
                  </p>
                  <ul className="profile-facts">
                    <li><RatingStars average={p.rating.average} count={p.rating.count} /></li>
                    <li className="inline-icon">
                      <MapPin size={15} aria-hidden="true" />
                      <span>
                        {p.city}
                        {p.distanceMeters !== null && (
                          <span className="muted" title="Straight-line distance, not driving distance">, {formatDistance(p.distanceMeters)}</span>
                        )}
                      </span>
                    </li>
                    <li className={`inline-icon profile-availability ${p.availableToday ? 'is-today' : ''}`}>
                      <Clock size={15} aria-hidden="true" /> {formatAvailability(p.availability, p.availableToday)}
                    </li>
                    {p.yearsExperience !== null && (
                      <li className="inline-icon"><Briefcase size={15} aria-hidden="true" /> {yearsLabel(p.yearsExperience)}</li>
                    )}
                  </ul>
                </div>
              </header>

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
                        <p className="muted">{formatServicePrice(s)}</p>
                      </div>
                      {user?.role === 'customer' && p.status === 'verified' && (
                        <Link to={`/request/new?provider=${p.id}&service=${s.slug}`} className="button button-primary button-small">
                          Request service
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="footnote">Final prices are confirmed in a quotation before you book. Payment is in cash.</p>
              </section>

              <section className="profile-section" aria-labelledby="reviews-title">
                <h2 id="reviews-title" className="subsection-title">
                  Reviews {p.reviewSummary.count > 0 && <span className="muted">({p.reviewSummary.count})</span>}
                </h2>
                <Reviews p={p} />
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
                {!Object.values(p.contact).some(Boolean) && <p className="muted">No contact details listed. Send a request or a message instead.</p>}
                {canMessage && (
                  <button type="button" className="button button-secondary button-block" onClick={openChat} disabled={chat.busy}>
                    {chat.busy ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <MessageCircle size={18} aria-hidden="true" />} Message {p.displayName}
                  </button>
                )}
                {p.sampleLogin && (
                  <p className="sample-login">
                    Sample business. To answer its messages, open a private window and log in as{' '}
                    <strong>{p.sampleLogin.email}</strong> with the password <strong>{p.sampleLogin.password}</strong>.
                    This works only on your development server.
                  </p>
                )}
                <ErrorMessage error={chat.error} />
              </div>

              <div className="panel">
                <h2 className="panel-title">Opening hours</h2>
                <p className="inline-icon muted"><Clock size={15} aria-hidden="true" /> {formatAvailability(p.availability, p.availableToday)}</p>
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

              {user?.role === 'customer' && p.status === 'verified' && (
                <Link to={requestHref} className="button button-primary button-block profile-aside-cta">
                  Request service
                </Link>
              )}
              <p className="field-hint">Member since {formatDate(p.memberSince, { month: 'long', year: 'numeric' })}</p>
            </aside>

            {/* Phones: the main action stays in reach instead of sitting below the reviews and map */}
            {user?.role === 'customer' && p.status === 'verified' && (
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
