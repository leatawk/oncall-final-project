// One review: stars, who wrote it and when, the service, and whether it comes from a real booking.
import { BadgeCheck } from 'lucide-react'
import Stars from '../ui/Stars.jsx'
import Avatar from '../ui/Avatar.jsx'
import { formatDate } from '../../utils/format.js'

export default function ReviewItem({ r, actions = null }) {
  const name = r.reviewerIsSample ? 'Sample customer' : r.reviewerName
  return (
    <li className={`review ${r.mine ? 'is-mine' : ''}`}>
      <div className="review-head">
        <Avatar name={name} size="md" />
        <div className="review-who">
          <strong>{name}{r.mine && <span className="muted"> (you)</span>}</strong>
          <span className="muted">
            {formatDate(r.createdAt)}{r.updatedAt && ', edited'}{r.serviceName && ` · ${r.serviceName}`}
          </span>
        </div>
        {r.verified && <span className="badge badge-verified review-verified"><BadgeCheck size={13} aria-hidden="true" /> Verified booking</span>}
      </div>
      <span className="review-stars" aria-label={`${r.rating} out of 5`}><Stars value={r.rating} size={18} /></span>
      {r.comment && <p>{r.comment}</p>}
      {r.providerReply && <p className="review-reply">Reply from the business: {r.providerReply}</p>}
      {actions}
    </li>
  )
}
