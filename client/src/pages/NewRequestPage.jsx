// Request a service in four short steps: What, Where, When, Review.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Loader2, Send, ArrowLeft, ArrowRight, Pencil, Sunrise, Sun, Moon, Check, Clock, Home } from 'lucide-react'
import Field from '../components/ui/Field.jsx'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import Avatar from '../components/ui/Avatar.jsx'
import CategoryIcon from '../components/ui/CategoryIcon.jsx'
import { useApi } from '../hooks/useApi.js'
import { useCatalogue } from '../hooks/useCatalogue.js'
import { useSearchLocation } from '../context/LocationContext.jsx'
import LocationPicker from '../components/map/LocationPicker.jsx'
import { fromSearchLocation, displayAddress, shortName, locationProblem } from '../components/map/location.js'
import { fetchProvider } from '../api/providers.api.js'
import { fetchAddresses } from '../api/location.api.js'
import { createRequest } from '../api/requests.api.js'
import { formatAvailability, formatDate, formatMoney, formatServicePrice } from '../utils/format.js'

const STEPS = ['What', 'Where', 'When', 'Review']
const SLOTS = [
  { id: 'morning', label: 'Morning', hint: '8:00 to 12:00', from: '08:00', to: '12:00', icon: Sunrise },
  { id: 'afternoon', label: 'Afternoon', hint: '12:00 to 17:00', from: '12:00', to: '17:00', icon: Sun },
  { id: 'evening', label: 'Evening', hint: '17:00 to 20:00', from: '17:00', to: '20:00', icon: Moon },
]
// Which step shows each field the server may reject
const FIELD_STEP = { subcategoryId: 0, title: 0, description: 0, addressId: 1, lat: 1, lng: 1, locationLabel: 1, locationAddress: 1, locationPlaceId: 1, preferredStart: 2, preferredEnd: 2, budgetMax: 2, currency: 2 }

function toIso(date, time) {
  if (!date || !time) return undefined
  const d = new Date(`${date}T${time}`) // the browser's local time (Beirut for Lebanese users)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

function beirutDate(offsetDays = 0) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut' }).format(new Date(Date.now() + offsetDays * 86400000))
}

const EMPTY_FORM = {
  subcategoryId: '', title: '', description: '', locationChoice: '', pin: null, date: '', slot: '', from: '', to: '',
  isFlexible: false, budgetMax: '', currency: 'USD',
}

// The title is optional: without one, the first words of the description are used.
function titleFrom(description, fallback) {
  const firstLine = description.trim().split(/\n|(?<=[.!?])\s/)[0].trim()
  if (firstLine.length < 3) return fallback ?? 'Service request'
  if (firstLine.length <= 60) return firstLine.replace(/[.!?]$/, '')
  return `${firstLine.slice(0, 60).replace(/\s+\S*$/, '')}…`
}

// What was typed is kept for this browser tab, so leaving the page (or reloading it) loses nothing.
const DRAFT_PREFIX = 'oncall.requestDraft:'
function readDraft(key) {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_PREFIX + key))
    if (d && d.form) return d
  } catch {
    /* storage unavailable or invalid */
  }
  return null
}
function writeDraft(key, value) {
  try {
    if (value) sessionStorage.setItem(DRAFT_PREFIX + key, JSON.stringify(value))
    else sessionStorage.removeItem(DRAFT_PREFIX + key)
  } catch {
    /* ignore */
  }
}

export default function NewRequestPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const providerId = params.get('provider')
  const { subcategories, loading: catalogueLoading } = useCatalogue()
  const { location } = useSearchLocation()
  const draftKey = `${providerId ?? 'any'}:${params.get('service') ?? ''}`
  // Set by the location page when coming back here: 'address:<id>' or 'search'
  const returnedWhere = params.get('where')

  const provider = useApi((signal) => (providerId ? fetchProvider(providerId, null, signal) : Promise.resolve(null)), [providerId])
  const addresses = useApi((signal) => fetchAddresses(signal), [])

  const serviceOptions = useMemo(() => {
    if (providerId) {
      return (provider.data?.provider?.services ?? []).map((s) => ({ id: s.subcategoryId, slug: s.slug, name: s.name, categorySlug: s.categorySlug, price: formatServicePrice(s) }))
    }
    return subcategories.map((s) => ({ id: s.id, slug: s.slug, name: s.name, categorySlug: s.categorySlug, group: s.categoryName }))
  }, [providerId, provider.data, subcategories])

  const [draft] = useState(() => readDraft(draftKey))
  const [step, setStep] = useState(() => (returnedWhere ? 1 : draft?.step ?? 0))
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    ...draft?.form,
    ...(returnedWhere?.startsWith('address:') && { locationChoice: returnedWhere }),
    ...(returnedWhere === 'search' && location && { locationChoice: 'pin', pin: fromSearchLocation(location) }),
  }))
  const headingRef = useRef(null)
  const firstRender = useRef(true)
  const [localErrors, setLocalErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  // Preselect the service from the URL once the options are known
  useEffect(() => {
    if (form.subcategoryId || serviceOptions.length === 0) return
    const wanted = serviceOptions.find((s) => s.slug === params.get('service')) ?? (providerId ? serviceOptions[0] : null)
    if (wanted) setForm((f) => ({ ...f, subcategoryId: String(wanted.id) }))
  }, [serviceOptions, params, providerId, form.subcategoryId])

  // Default place: the default saved address, else a pin where the visitor searched
  useEffect(() => {
    if (form.locationChoice || !addresses.data) return
    const def = addresses.data.addresses.find((a) => a.isDefault)
    if (def) setForm((f) => ({ ...f, locationChoice: `address:${def.id}` }))
    else setForm((f) => ({ ...f, locationChoice: 'pin', pin: f.pin ?? fromSearchLocation(location) }))
  }, [addresses.data, location, form.locationChoice])

  // Keep the draft up to date, and move focus to the new step's heading for keyboard and screen reader users
  useEffect(() => writeDraft(draftKey, { form, step }), [draftKey, form, step])
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus({ preventScroll: true })
  }, [step])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const errs = { ...fieldErrors(error), ...localErrors }
  const today = beirutDate(0)
  const service = serviceOptions.find((s) => String(s.id) === form.subcategoryId)
  const address = addresses.data?.addresses.find((a) => `address:${a.id}` === form.locationChoice)
  const whereText = address
    ? [address.label, address.building, address.street, address.area, address.city].filter(Boolean).join(', ')
    : form.locationChoice === 'pin' && form.pin ? displayAddress(form.pin) : null

  function validate(s) {
    const e = {}
    if (s === 0) {
      if (!form.subcategoryId) e.subcategoryId = 'Choose a service.'
      if (form.description.trim().length < 10) e.description = 'Describe what you need in at least 10 characters.'
      if (form.title.trim() && form.title.trim().length < 3) e.title = 'Make the title at least 3 characters, or leave it empty.'
    }
    if (s === 1) {
      if (!form.locationChoice) e.where = 'Choose where the service should take place.'
      else if (form.locationChoice.startsWith('address:') && addresses.data && !address) e.where = 'This saved address is no longer available. Choose another place.'
      else if (form.locationChoice === 'pin') {
        const problem = locationProblem(form.pin)
        if (problem) e.where = problem
      }
    }
    if (s === 2 && form.slot === 'custom' && form.from && form.to && form.to <= form.from) e.preferredEnd = 'The end time must be after the start time.'
    if (s === 2 && form.slot && !form.date) e.date = 'Choose a date for this time.'
    setLocalErrors(e)
    return Object.keys(e).length === 0
  }

  function next() {
    if (validate(step)) {
      setStep((s) => Math.min(s + 1, STEPS.length - 1))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function back() {
    setLocalErrors({})
    setStep((s) => s - 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Morning / afternoon / evening fill in the times; without a day yet, tomorrow is assumed
  function pickSlot(slot) {
    setLocalErrors({})
    setForm((f) => ({ ...f, slot: slot.id, from: slot.from, to: slot.to, date: f.date || beirutDate(1) }))
  }

  async function handleSubmit() {
    // Check every step again (a saved draft can skip steps); show the first one with a problem
    for (let s = 0; s < STEPS.length - 1; s++) {
      if (!validate(s)) {
        setStep(s)
        return
      }
    }
    setError(null)
    setSubmitting(true)
    const body = {
      subcategoryId: Number(form.subcategoryId),
      title: finalTitle,
      description: form.description,
      preferredStart: toIso(form.date, form.from),
      preferredEnd: toIso(form.date, form.to),
      isFlexible: form.isFlexible,
      budgetMax: form.budgetMax === '' ? undefined : Number(form.budgetMax),
      currency: form.currency,
      ...(providerId && { providerIds: [Number(providerId)] }),
    }
    if (form.locationChoice.startsWith('address:')) body.addressId = Number(form.locationChoice.slice(8))
    else {
      Object.assign(body, {
        lat: form.pin.lat,
        lng: form.pin.lng,
        locationLabel: shortName(form.pin),
        locationAddress: form.pin.address?.formattedAddress ?? undefined,
        locationPlaceId: form.pin.address?.placeId ?? undefined,
      })
    }

    try {
      const { request } = await createRequest(body)
      writeDraft(draftKey, null)
      navigate(`/requests/${request.id}?created=1`)
    } catch (err) {
      setError(err)
      setSubmitting(false)
      // Send the visitor back to the step with the problem
      const first = Object.keys(fieldErrors(err)).map((f) => FIELD_STEP[f]).filter((n) => n !== undefined)
      if (first.length) setStep(Math.min(...first))
    }
  }

  const finalTitle = form.title.trim() || titleFrom(form.description, service?.name)

  if (provider.loading || catalogueLoading) return <Loading label="Preparing your request" />
  const p = provider.data?.provider
  const timeText = form.date
    ? `${formatDate(`${form.date}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' })}${form.from ? `, ${form.from} to ${form.to || '…'}` : ''}`
    : 'No preferred time'

  return (
    <main className="page">
      <div className="container container-narrow">
        <header className="wizard-header">
          {p ? (
            <div className="wizard-provider">
              <Avatar name={p.displayName} id={p.id} size="md" />
              <div>
                <p className="muted">Request to</p>
                <p className="wizard-provider-name">{p.displayName} {p.isSample && <SampleBadge />}</p>
              </div>
            </div>
          ) : (
            <p className="muted">We send your request to up to 10 verified professionals near you.</p>
          )}
          <h1 className="page-title" ref={headingRef} tabIndex={-1}>{['What do you need?', 'Where should they come?', 'When suits you?', 'Check and send'][step]}</h1>
        </header>

        <ol className="wizard-progress" aria-label="Steps">
          {STEPS.map((name, i) => (
            <li key={name} className={i < step ? 'is-done' : i === step ? 'is-current' : ''} aria-current={i === step ? 'step' : undefined}>
              <span className="wizard-dot">{i < step ? <Check size={14} aria-hidden="true" /> : i + 1}</span>
              <span className="wizard-name">{name}</span>
            </li>
          ))}
        </ol>

        <ErrorMessage error={provider.error} />

        <div className="panel wizard-panel" key={step}>
          {step === 0 && (
            <div className="form-stack">
              <fieldset className="field">
                <legend className="field-label">Service</legend>
                {serviceOptions.length <= 6 ? (
                  <div className="service-choices">
                    {serviceOptions.map((s) => (
                      <label key={s.id} className={`service-choice ${form.subcategoryId === String(s.id) ? 'is-active' : ''}`}>
                        <input type="radio" name="service" value={s.id} checked={form.subcategoryId === String(s.id)} onChange={set('subcategoryId')} />
                        <CategoryIcon slug={s.categorySlug} size={18} />
                        <span>
                          <strong>{s.name}</strong>
                          {s.price && <span className="muted">{s.price}</span>}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <select value={form.subcategoryId} onChange={set('subcategoryId')} aria-label="Service">
                    <option value="" disabled>Choose a service</option>
                    {serviceOptions.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.group})</option>
                    ))}
                  </select>
                )}
                {errs.subcategoryId && <p className="field-error">{errs.subcategoryId}</p>}
              </fieldset>

              <Field label="Describe the job" error={errs.description} hint="What needs doing, how big the job is, materials, access. It helps them give an accurate price.">
                {({ id, describedBy, invalid }) => (
                  <textarea
                    id={id}
                    rows={5}
                    value={form.description}
                    onChange={set('description')}
                    maxLength={4000}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                    placeholder="For example: The kitchen sink is leaking under the cabinet. It started yesterday."
                    autoFocus={!form.description}
                  />
                )}
              </Field>

              <Field label="Short title" optional error={errs.title} hint="Leave empty and we will use the start of your description.">
                {({ id, describedBy, invalid }) => (
                  <input id={id} value={form.title} onChange={set('title')} maxLength={120} aria-describedby={describedBy} aria-invalid={invalid} placeholder={form.description.trim().length >= 3 ? titleFrom(form.description) : 'Kitchen sink is leaking'} />
                )}
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="form-stack">
              <div className="choice-list" role="radiogroup" aria-label="Where">
                {addresses.data?.addresses.map((a) => (
                  <label key={a.id} className={`choice ${form.locationChoice === `address:${a.id}` ? 'is-active' : ''}`}>
                    <input type="radio" name="where" value={`address:${a.id}`} checked={form.locationChoice === `address:${a.id}`} onChange={set('locationChoice')} />
                    <span className="choice-body">
                      <span className="choice-title"><Home size={16} aria-hidden="true" /> {a.label} {a.isDefault && <span className="badge badge-quiet">Default</span>}</span>
                      <span className="choice-sub">{a.formattedAddress ?? ([a.building, a.street, a.area, a.city].filter(Boolean).join(', ') || 'Location saved without a street address')}</span>
                    </span>
                  </label>
                ))}
                <label className={`choice ${form.locationChoice === 'pin' ? 'is-active' : ''}`}>
                  <input type="radio" name="where" value="pin" checked={form.locationChoice === 'pin'} onChange={set('locationChoice')} />
                  <span className="choice-body">
                    <span className="choice-title">{addresses.data?.addresses.length ? 'Somewhere else' : 'Choose the place'}</span>
                    <span className="choice-sub">
                      {form.pin ? displayAddress(form.pin) : 'Search for the address or use your current location.'}
                    </span>
                  </span>
                </label>
              </div>
              {form.locationChoice === 'pin' && (
                <LocationPicker
                  value={form.pin}
                  onChange={(pin) => {
                    setLocalErrors({})
                    setForm((f) => ({ ...f, pin }))
                  }}
                  searchLabel="Address of the job"
                />
              )}
              {errs.where && <p className="field-error" role="alert">{errs.where}</p>}
              {(errs.lat || errs.lng || errs.locationAddress) && <p className="field-error">{errs.lat ?? errs.lng ?? errs.locationAddress}</p>}
            </div>
          )}

          {step === 2 && (
            <div className="form-stack">
              <fieldset className="field">
                <legend className="field-label">Day <span className="field-optional">(optional)</span></legend>
                {p && (
                  <p className="field-hint inline-icon">
                    <Clock size={14} aria-hidden="true" /> {p.displayName}: {formatAvailability(p.availability, p.availableToday)}
                  </p>
                )}
                <div className="chip-row">
                  {[[beirutDate(0), 'Today'], [beirutDate(1), 'Tomorrow'], [beirutDate(2), formatDate(`${beirutDate(2)}T12:00:00`, { weekday: 'long' })]].map(([d, text]) => (
                    <button key={d} type="button" className={`chip ${form.date === d ? 'chip-active' : ''}`} onClick={() => setForm((f) => ({ ...f, date: d }))} aria-pressed={form.date === d}>
                      {text}
                    </button>
                  ))}
                  <input type="date" className="chip-date" min={today} value={form.date} onChange={set('date')} aria-label="Another date" />
                </div>
                {errs.date && <p className="field-error">{errs.date}</p>}
              </fieldset>

              <fieldset className="field">
                <legend className="field-label">Time of day <span className="field-optional">(optional)</span></legend>
                <div className="slot-grid">
                  {SLOTS.map((s) => (
                    <button key={s.id} type="button" className={`slot ${form.slot === s.id ? 'is-active' : ''}`} onClick={() => pickSlot(s)} aria-pressed={form.slot === s.id}>
                      <s.icon size={20} aria-hidden="true" />
                      <strong>{s.label}</strong>
                      <span className="muted">{s.hint}</span>
                    </button>
                  ))}
                </div>
                <button type="button" className="link-button" onClick={() => setForm((f) => ({ ...f, slot: 'custom' }))}>
                  Choose exact times instead
                </button>
                {form.slot === 'custom' && (
                  <div className="form-row-2">
                    <input type="time" value={form.from} onChange={set('from')} aria-label="From" />
                    <input type="time" value={form.to} onChange={set('to')} aria-label="To" />
                  </div>
                )}
                {(errs.preferredStart || errs.preferredEnd) && <p className="field-error">{errs.preferredStart ?? errs.preferredEnd}</p>}
              </fieldset>

              <label className="toggle">
                <input type="checkbox" checked={form.isFlexible} onChange={set('isFlexible')} />
                <span className="toggle-track" aria-hidden="true" />
                <span>I'm flexible, professionals can suggest another time</span>
              </label>

              <div className="form-row-2">
                <Field label="Maximum budget" optional error={errs.budgetMax}>
                  {({ id }) => <input id={id} type="number" min="0" step="1" inputMode="numeric" value={form.budgetMax} onChange={set('budgetMax')} placeholder="No limit" />}
                </Field>
                <Field label="Currency">
                  {({ id }) => (
                    <select id={id} value={form.currency} onChange={set('currency')}>
                      <option value="USD">USD</option>
                      <option value="LBP">LBP</option>
                    </select>
                  )}
                </Field>
              </div>
            </div>
          )}

          {step === 3 && (
            <dl className="review-list">
              <div>
                <dt>What</dt>
                <dd>
                  <strong>{finalTitle}</strong>
                  <span className="muted">{service?.name}</span>
                  <span className="review-text">{form.description}</span>
                </dd>
                <button type="button" className="icon-button" onClick={() => setStep(0)} aria-label="Edit what"><Pencil size={16} /></button>
              </div>
              <div>
                <dt>Where</dt>
                <dd>{whereText}</dd>
                <button type="button" className="icon-button" onClick={() => setStep(1)} aria-label="Edit where"><Pencil size={16} /></button>
              </div>
              <div>
                <dt>When</dt>
                <dd>
                  {timeText}
                  {form.isFlexible && <span className="muted">Flexible</span>}
                </dd>
                <button type="button" className="icon-button" onClick={() => setStep(2)} aria-label="Edit when"><Pencil size={16} /></button>
              </div>
              <div>
                <dt>Budget</dt>
                <dd>{form.budgetMax ? `Up to ${formatMoney(Number(form.budgetMax), form.currency)}` : 'No limit'}, paid in cash</dd>
                <button type="button" className="icon-button" onClick={() => setStep(2)} aria-label="Edit budget"><Pencil size={16} /></button>
              </div>
            </dl>
          )}

          <ErrorMessage error={error && !Object.keys(fieldErrors(error)).length ? error : null} />
        </div>

        <div className="wizard-nav">
          {step > 0 ? (
            <button type="button" className="button button-ghost" onClick={back}>
              <ArrowLeft size={18} aria-hidden="true" /> Back
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" className="button button-primary button-large" onClick={next}>
              Continue <ArrowRight size={18} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className="button button-primary button-large" onClick={handleSubmit} disabled={submitting}>
              {submitting ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
              Send request
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
