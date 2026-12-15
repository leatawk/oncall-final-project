// Providers choose a service-area centre and radius using address search or browser GPS.
// Search and request matching only include a provider when the job is inside one of these areas.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Pencil, Trash2, Loader2, Check, ShieldCheck, MapPin } from 'lucide-react'
import LocationPicker from '../components/map/LocationPicker.jsx'
import ServiceAreaMap from '../components/map/ServiceAreaMap.jsx'
import { fromSaved, locationFields, locationProblem, shortName } from '../components/map/location.js'
import Field from '../components/ui/Field.jsx'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import Loading from '../components/ui/Loading.jsx'
import { useApi } from '../hooks/useApi.js'
import { fetchMyAreas, createArea, updateArea, deleteArea } from '../api/serviceAreas.api.js'

const MAX_AREAS = 5
const RADIUS_STEPS = [1, 2, 3, 5, 8, 10, 15, 20, 30, 50]

function AreaEditor({ area, onSaved, onCancel }) {
  const [pin, setPin] = useState(() => fromSaved(area))
  const [radiusKm, setRadiusKm] = useState(area?.radiusKm ?? 10)
  const [label, setLabel] = useState(area?.label ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [localError, setLocalError] = useState(null)
  const errs = fieldErrors(error)
  const stepIndex = Math.max(0, RADIUS_STEPS.findIndex((r) => r >= radiusKm))

  async function save(e) {
    e.preventDefault()
    setLocalError(null)
    const problem = pin ? locationProblem(pin) : 'Choose the centre of the area: search for a place or use your current location.'
    if (problem) return setLocalError(problem)
    setSaving(true)
    setError(null)
    const { lat, lng, formattedAddress, placeId, city } = locationFields(pin)
    const body = { label: label.trim() || shortName(pin), lat, lng, radiusKm, formattedAddress, placeId, city }
    try {
      const { area: saved } = area ? await updateArea(area.id, body) : await createArea(body)
      onSaved(saved)
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form className="panel editor" onSubmit={save} noValidate>
      <h2 className="panel-title">{area ? `Edit ${area.label}` : 'New service area'}</h2>
      <LocationPicker value={pin} onChange={setPin} radiusKm={radiusKm} searchLabel="Centre of the area" />

      <div className="form-stack editor-fields">
        <div className="field">
          <label className="field-label" htmlFor="radius">How far will you travel from this point?</label>
          <div className="radius-control">
            <input
              id="radius"
              type="range"
              min="0"
              max={RADIUS_STEPS.length - 1}
              step="1"
              value={stepIndex}
              onChange={(e) => setRadiusKm(RADIUS_STEPS[Number(e.target.value)])}
              aria-valuetext={`${radiusKm} kilometres`}
            />
            <output htmlFor="radius" className="radius-value">{radiusKm} km</output>
          </div>
          <p className="field-hint">Measured in a straight line, not by road.</p>
          {errs.radiusKm && <p className="field-error">{errs.radiusKm}</p>}
        </div>
        <Field label="Name of this area" optional error={errs.label} hint="Customers see this on your profile, e.g. Baabda and Hazmieh.">
          {({ id, describedBy }) => <input id={id} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} aria-describedby={describedBy} placeholder={pin ? shortName(pin) : 'Baabda and Hazmieh'} />}
        </Field>
      </div>

      {localError && <p className="field-error" role="alert">{localError}</p>}
      <ErrorMessage error={error && !Object.keys(errs).length ? error : null} />
      {errs.lat && <p className="field-error">{errs.lat}</p>}
      <div className="form-actions">
        <button type="button" className="button button-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />} Save area
        </button>
      </div>
    </form>
  )
}

export default function ProviderAreaPage() {
  const data = useApi((signal) => fetchMyAreas(signal), [])
  const [editing, setEditing] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [notice, setNotice] = useState(null)
  const areas = data.data?.areas ?? []
  const pending = data.data && data.data.verificationStatus !== 'verified'
  const mapAreas = useMemo(() => areas.map((a) => ({ center: { lat: a.lat, lng: a.lng }, radiusMeters: a.radiusKm * 1000, label: a.label })), [areas])

  async function remove(a) {
    setBusyId(a.id)
    setActionError(null)
    try {
      await deleteArea(a.id)
      setConfirmId(null)
      setNotice(`${a.label} was removed.`)
      data.reload()
    } catch (err) {
      setActionError(err)
    } finally {
      setBusyId(null)
    }
  }

  function startEditing(target) {
    setNotice(null)
    setEditing(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main className="page">
      <div className="container container-mid">
        <header className="page-header page-header-row">
          <div>
            <h1 className="page-title">Where you work</h1>
            <p className="lede">You receive requests only for jobs inside your areas. Add up to {MAX_AREAS}, for example around your home and around a second town.</p>
          </div>
          {!editing && areas.length > 0 && areas.length < MAX_AREAS && (
            <button type="button" className="button button-primary" onClick={() => startEditing('new')}>
              <Plus size={18} aria-hidden="true" /> Add an area
            </button>
          )}
        </header>

        {pending && (
          <p className="alert alert-info">
            <ShieldCheck size={18} aria-hidden="true" /> Your profile is waiting for verification. Set your areas now: customers will find you as soon as our team approves your profile.
          </p>
        )}
        {notice && <p className="alert alert-success" role="status"><Check size={18} aria-hidden="true" /> {notice}</p>}
        <ErrorMessage error={data.error ?? actionError} onRetry={data.error ? data.reload : undefined} />

        {editing && (
          <AreaEditor
            key={editing === 'new' ? 'new' : editing.id}
            area={editing === 'new' ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={(a) => {
              setEditing(null)
              setNotice(`${a.label} is saved. You cover up to ${a.radiusKm} km around it.`)
              data.reload()
            }}
          />
        )}

        {data.loading && !data.data && <Loading label="Loading your areas" />}
        {data.data && areas.length === 0 && !editing && (
          <EmptyState
            icon={MapPin}
            title="You have no service area yet"
            action={<button type="button" className="button button-primary" onClick={() => startEditing('new')}><Plus size={18} aria-hidden="true" /> Add your first area</button>}
          >
            Until you add one, customers searching near them will not see you.
          </EmptyState>
        )}

        {areas.length > 0 && !editing && (
          <div className="panel area-overview">
            <ServiceAreaMap areas={mapAreas} />
          </div>
        )}

        {areas.length > 0 && (
          <ul className="address-list">
            {areas.map((a) => (
              <li key={a.id} className="address-row">
                <div className="address-row-main">
                  <p className="address-row-title">{a.label}</p>
                  <p>Up to {a.radiusKm} km around {a.formattedAddress ?? 'the selected location'}</p>
                </div>
                {confirmId === a.id ? (
                  <div className="address-row-actions is-confirm" role="group" aria-label={`Remove ${a.label}?`}>
                    <span>Remove {a.label}?</span>
                    <button type="button" className="button button-danger button-small" disabled={busyId === a.id} onClick={() => remove(a)}>Remove</button>
                    <button type="button" className="button button-ghost button-small" onClick={() => setConfirmId(null)}>Keep it</button>
                  </div>
                ) : (
                  <div className="address-row-actions">
                    <button type="button" className="button button-secondary button-small" onClick={() => startEditing(a)}>
                      <Pencil size={15} aria-hidden="true" /> Edit
                    </button>
                    <button type="button" className="icon-button icon-button-danger" aria-label={`Remove ${a.label}`} title="Remove" onClick={() => setConfirmId(a.id)}>
                      <Trash2 size={17} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <p className="footnote">
          Your profile, services and hours are reviewed by our team. <Link to="/for-professionals">About professional accounts</Link>
        </p>
      </div>
    </main>
  )
}
