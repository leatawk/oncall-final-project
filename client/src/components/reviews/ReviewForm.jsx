// Write or change a review: 1 to 5 stars, a comment, and (optionally) which service it was about.
import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import StarInput from '../ui/StarInput.jsx'
import Field from '../ui/Field.jsx'
import ErrorMessage, { fieldErrors } from '../ui/ErrorMessage.jsx'
import { createReview, updateReview } from '../../api/reviews.api.js'

export default function ReviewForm({ provider, existing, onSaved, onCancel }) {
  const [rating, setRating] = useState(existing?.rating ?? 0)
  const [comment, setComment] = useState(existing?.comment ?? '')
  const [serviceId, setServiceId] = useState(existing?.serviceId ? String(existing.serviceId) : '')
  const [state, setState] = useState({ busy: false, error: null })
  const errs = fieldErrors(state.error)

  async function submit(e) {
    e.preventDefault()
    if (state.busy) return // one submission at a time
    setState({ busy: true, error: null })
    const body = { rating: rating || undefined, comment, subcategoryId: serviceId ? Number(serviceId) : undefined }
    try {
      const res = existing ? await updateReview(existing.id, body) : await createReview(provider.id, body)
      onSaved(res)
    } catch (err) {
      setState({ busy: false, error: err })
    }
  }

  return (
    <form className="review-form panel" onSubmit={submit} noValidate>
      <h3>{existing ? 'Edit your review' : `Review ${provider.displayName}`}</h3>
      <div className={`field ${errs.rating ? 'field-invalid' : ''}`}>
        <span className="field-label">Your rating</span>
        <StarInput value={rating} onChange={setRating} />
        {errs.rating && <p className="field-error">{errs.rating}</p>}
      </div>
      {provider.services?.length > 0 && (
        <Field label="Which service?" optional error={errs.subcategoryId}>
          {({ id }) => (
            <select id={id} value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
              <option value="">Not about one service</option>
              {provider.services.map((s) => <option key={s.subcategoryId} value={s.subcategoryId}>{s.name}</option>)}
            </select>
          )}
        </Field>
      )}
      <Field label="Your review" error={errs.comment} hint={`What went well, what could be better. Other customers will read it. ${comment.length}/2000`}>
        {({ id, describedBy, invalid }) => (
          <textarea id={id} rows={4} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} aria-describedby={describedBy} aria-invalid={invalid} />
        )}
      </Field>
      <ErrorMessage error={state.error && !Object.keys(errs).length ? state.error : null} />
      <div className="button-row">
        <button type="submit" className="button button-primary" disabled={state.busy}>
          {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} {existing ? 'Save changes' : 'Post review'}
        </button>
        <button type="button" className="button button-ghost" onClick={onCancel} disabled={state.busy}>Cancel</button>
      </div>
      {!existing && <p className="field-hint">You can write one review per business, and edit or delete it later.</p>}
    </form>
  )
}
