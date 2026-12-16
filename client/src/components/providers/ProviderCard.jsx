// One business or professional: logo, name, category, short description, location and rating.
// The name opens the profile; "Request" is the only other action.
import { Link } from 'react-router-dom'
import { MapPin, BadgeCheck } from 'lucide-react'
import BusinessLogo from '../ui/BusinessLogo.jsx'
import SampleBadge from '../ui/SampleBadge.jsx'
import RatingStars from '../ui/RatingStars.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { formatAvailability, formatDistance, formatServicePrice } from '../../utils/format.js'

function Availability({ provider }) {
  const text = formatAvailability(provider.availability, provider.availableToday)
  return (
    <span className={`availability ${provider.availableToday ? 'is-today' : ''}`}>
      <span className="dot" aria-hidden="true" />
      {provider.availableToday ? 'Available today' : text.replace(/^Next available /, 'Next free ')}
    </span>
  )
}

export default function ProviderCard({ provider: p, serviceSlug, variant = 'list' }) {
  const { user } = useAuth()
  const service = p.service
  const distance = formatDistance(p.distanceMeters)
  const slug = service?.slug ?? serviceSlug
  const requestHref = `/request/new?provider=${p.id}${slug ? `&service=${slug}` : ''}`

  return (
    <article className={`pcard ${variant === 'compact' ? 'pcard-compact' : ''}`}>
      <BusinessLogo name={p.displayName} url={p.logoUrl} size={variant === 'compact' ? 'md' : 'lg'} />
      <div className="pcard-body">
        <h3 className="pcard-name">
          <Link to={`/providers/${p.id}`}>{p.displayName}</Link>{' '}
          {p.isSample ? <SampleBadge /> : <span className="badge badge-verified"><BadgeCheck size={13} aria-hidden="true" /> Verified</span>}
        </h3>
        <p className="pcard-service">
          {service?.name ?? p.category?.name ?? 'Professional services'}
          {service && p.category && service.name !== p.category.name && <span className="muted">, {p.category.name}</span>}
        </p>
        {p.summary && variant !== 'compact' && <p className="pcard-summary">{p.summary}</p>}
        <div className="pcard-facts">
          <RatingStars average={p.rating.average} count={p.rating.count} />
          <span className="pcard-place" title={distance ? 'Straight-line distance, not driving distance' : undefined}>
            <MapPin size={14} aria-hidden="true" />
            {p.city ?? 'Lebanon'}{distance && `, ${distance}`}
          </span>
          <Availability provider={p} />
        </div>
      </div>
      <div className="pcard-side">
        <span className="pcard-price">{formatServicePrice(service)}</span>
        {variant !== 'compact' && (!user || user.role === 'customer') && (
          <Link to={requestHref} className="button button-primary button-small pcard-action">
            Request
          </Link>
        )}
      </div>
    </article>
  )
}
