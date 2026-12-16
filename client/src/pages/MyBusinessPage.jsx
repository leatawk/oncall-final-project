// A professional's own business listing: status, logo, details and contact, services and
// prices, opening hours, and links to the service area and the public profile.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Check, Clock3, CircleAlert, ShieldCheck, Upload, Trash2, MapPin, ExternalLink, Star, Wrench, Bot } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { useCatalogue } from '../hooks/useCatalogue.js'
import { fetchMyBusiness, saveBusinessDetails, saveBusinessServices, saveBusinessHours, uploadBusinessLogo, removeBusinessLogo, saveAutoReply } from '../api/business.api.js'
import Field from '../components/ui/Field.jsx'
import BusinessLogo from '../components/ui/BusinessLogo.jsx'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'
import { prepareLogo } from '../utils/image.js'
import { WEEKDAYS } from '../utils/format.js'

const MISSING = {
  category: 'Choose your category',
  services: 'Add at least one service',
  serviceArea: 'Set the area you cover (needed to appear in location searches)',
  hours: 'Add your opening hours',
  description: 'Write a short description',
}

function StatusBanner({ b }) {
  if (b.status === 'verified') {
    return (
      <div className="biz-status is-live">
        <ShieldCheck size={22} aria-hidden="true" />
        <div>
          <strong>Your business is live</strong>
          <p>Customers find it under {b.category?.name ?? 'its category'} and can send you requests and messages.</p>
        </div>
        <Link to={`/providers/${b.id}`} className="button button-secondary button-small">View public listing</Link>
      </div>
    )
  }
  if (b.status === 'pending') {
    return (
      <div className="biz-status is-pending">
        <Clock3 size={22} aria-hidden="true" />
        <div>
          <strong>Waiting for approval</strong>
          <p>An administrator reviews every new business before customers can see it. Complete your listing meanwhile.</p>
        </div>
        <Link to={`/providers/${b.id}`} className="button button-secondary button-small">Preview listing</Link>
      </div>
    )
  }
  return (
    <div className="biz-status is-blocked">
      <CircleAlert size={22} aria-hidden="true" />
      <div>
        <strong>{b.status === 'rejected' ? 'Not approved' : 'Suspended'}</strong>
        <p>{b.statusReason ?? 'Contact OnCall support for details.'} Customers cannot see your business.</p>
      </div>
    </div>
  )
}

function Saved({ show }) {
  return show ? <span className="saved-note" role="status"><Check size={16} aria-hidden="true" /> Saved</span> : null
}

function LogoSection({ b, onChange }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function choose(file) {
    setError(null)
    setBusy(true)
    try {
      const image = await prepareLogo(file)
      onChange((await uploadBusinessLogo(image)).business)
    } catch (err) {
      setError(fieldErrors(err).image ?? err.message)
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <section className="panel biz-section" aria-labelledby="logo-title">
      <h2 id="logo-title" className="panel-title">Logo</h2>
      <div className="logo-editor">
        <BusinessLogo name={b.displayName} url={b.logoUrl} size="xl" />
        <div className="logo-editor-actions">
          <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="visually-hidden" id="logo-file" onChange={(e) => choose(e.target.files?.[0])} />
          <label htmlFor="logo-file" className={`button button-secondary ${busy ? 'is-disabled' : ''}`}>
            {busy ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Upload size={18} aria-hidden="true" />}
            {b.logoUrl ? 'Change logo' : 'Upload logo'}
          </label>
          {b.logoUrl && (
            <button type="button" className="button button-ghost" disabled={busy} onClick={async () => onChange((await removeBusinessLogo()).business)}>
              <Trash2 size={18} aria-hidden="true" /> Remove
            </button>
          )}
          <p className="field-hint">PNG, JPEG or WebP. It is resized to a square; nothing is cut off.</p>
          {error && <p className="field-error" role="alert">{error}</p>}
        </div>
      </div>
    </section>
  )
}

function DetailsSection({ b, categories, onChange }) {
  const [form, setForm] = useState(() => ({
    displayName: b.displayName ?? '',
    providerType: b.providerType,
    categoryId: b.category?.id ? String(b.category.id) : '',
    bio: b.bio ?? '',
    yearsExperience: b.yearsExperience ?? '',
    businessPhone: b.businessPhone ?? '',
    whatsapp: b.whatsapp ?? '',
    contactEmail: b.contactEmail ?? '',
    website: b.website ?? '',
    city: b.city ?? '',
  }))
  const [state, setState] = useState({ busy: false, error: null, saved: false, note: null })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const errs = fieldErrors(state.error)
  const categoryChanges = b.category && form.categoryId && String(b.category.id) !== form.categoryId

  async function save(e) {
    e.preventDefault()
    setState({ busy: true, error: null, saved: false, note: null })
    try {
      const res = await saveBusinessDetails({
        ...form,
        categoryId: form.categoryId ? Number(form.categoryId) : undefined,
        yearsExperience: form.yearsExperience === '' ? undefined : Number(form.yearsExperience),
        whatsapp: form.whatsapp || undefined,
        contactEmail: form.contactEmail || undefined,
        website: form.website || undefined,
        city: form.city || undefined,
      })
      onChange(res.business)
      setState({ busy: false, error: null, saved: true, note: res.removedServices ? `${res.removedServices} service${res.removedServices === 1 ? ' was' : 's were'} removed because ${res.removedServices === 1 ? 'it is' : 'they are'} not in the new category. Choose your services below.` : null })
    } catch (err) {
      setState({ busy: false, error: err, saved: false, note: null })
    }
  }

  return (
    <section className="panel biz-section" aria-labelledby="details-title">
      <h2 id="details-title" className="panel-title">Business details</h2>
      <form className="form-stack" onSubmit={save} noValidate>
        <div className="form-row">
          <Field label="Business name" error={errs.displayName}>
            {({ id, invalid }) => <input id={id} value={form.displayName} onChange={set('displayName')} aria-invalid={invalid} />}
          </Field>
          <Field label="You work as" error={errs.providerType}>
            {({ id }) => (
              <select id={id} value={form.providerType} onChange={set('providerType')}>
                <option value="business">A business</option>
                <option value="individual">An individual</option>
              </select>
            )}
          </Field>
        </div>
        <Field label="Service category" error={errs.categoryId} hint={categoryChanges ? 'Changing the category removes services that are not in the new one.' : 'Customers find your business inside this category'}>
          {({ id, describedBy, invalid }) => (
            <select id={id} value={form.categoryId} onChange={set('categoryId')} aria-describedby={describedBy} aria-invalid={invalid}>
              <option value="">Choose a category</option>
              {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
        </Field>
        <Field label="Description" error={errs.bio} hint={`What you do and what makes your service good. ${form.bio.length}/2000`}>
          {({ id, describedBy }) => <textarea id={id} rows={5} maxLength={2000} value={form.bio} onChange={set('bio')} aria-describedby={describedBy} placeholder="Professional residential cleaning services." />}
        </Field>
        <div className="form-row">
          <Field label="Business phone" error={errs.businessPhone}>
            {({ id, invalid }) => <input id={id} type="tel" value={form.businessPhone} onChange={set('businessPhone')} placeholder="+961 3 123 456" aria-invalid={invalid} />}
          </Field>
          <Field label="WhatsApp" optional error={errs.whatsapp}>
            {({ id, invalid }) => <input id={id} type="tel" value={form.whatsapp} onChange={set('whatsapp')} placeholder="+961 3 123 456" aria-invalid={invalid} />}
          </Field>
        </div>
        <div className="form-row">
          <Field label="Contact email" optional error={errs.contactEmail}>
            {({ id, invalid }) => <input id={id} type="email" value={form.contactEmail} onChange={set('contactEmail')} aria-invalid={invalid} />}
          </Field>
          <Field label="Website" optional error={errs.website}>
            {({ id, invalid }) => <input id={id} type="url" value={form.website} onChange={set('website')} placeholder="https://" aria-invalid={invalid} />}
          </Field>
        </div>
        <div className="form-row">
          <Field label="City you work from" optional error={errs.city}>
            {({ id }) => <input id={id} value={form.city} onChange={set('city')} placeholder="e.g. Jounieh" />}
          </Field>
          <Field label="Years of experience" optional error={errs.yearsExperience}>
            {({ id }) => <input id={id} type="number" min="0" max="70" inputMode="numeric" value={form.yearsExperience} onChange={set('yearsExperience')} />}
          </Field>
        </div>
        <ErrorMessage error={state.error && !Object.keys(errs).length ? state.error : null} />
        {state.note && <p className="alert alert-warning" role="status">{state.note}</p>}
        <div className="form-actions">
          <button type="submit" className="button button-primary" disabled={state.busy}>
            {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Save details
          </button>
          <Saved show={state.saved} />
        </div>
      </form>
    </section>
  )
}

function ServicesSection({ b, categories, onChange }) {
  const category = (categories ?? []).find((c) => c.id === b.category?.id)
  const toRows = (biz) => Object.fromEntries(biz.services.map((s) => [s.subcategoryId, { pricingType: s.pricingType, basePrice: s.basePrice ?? '', description: s.description ?? '' }]))
  const [rows, setRows] = useState(() => toRows(b))
  const [state, setState] = useState({ busy: false, error: null, saved: false })
  useEffect(() => setRows(toRows(b)), [b])

  if (!b.category) return null
  const toggle = (id) => setRows((r) => {
    const next = { ...r }
    if (next[id]) delete next[id]
    else next[id] = { pricingType: 'quote', basePrice: '', description: '' }
    return next
  })
  const update = (id, k, v) => setRows((r) => ({ ...r, [id]: { ...r[id], [k]: v } }))

  async function save() {
    setState({ busy: true, error: null, saved: false })
    try {
      const services = Object.entries(rows).map(([id, r]) => ({
        subcategoryId: Number(id),
        pricingType: r.pricingType,
        basePrice: r.pricingType === 'quote' ? null : r.basePrice,
        description: r.description || null,
      }))
      onChange((await saveBusinessServices(services)).business)
      setState({ busy: false, error: null, saved: true })
    } catch (err) {
      setState({ busy: false, error: err, saved: false })
    }
  }

  const errs = fieldErrors(state.error)
  return (
    <section className="panel biz-section" aria-labelledby="services-title">
      <h2 id="services-title" className="panel-title">Services and prices</h2>
      <p className="muted">Services in {b.category.name}. Customers searching for a service you tick will find your business.</p>
      <ul className="service-editor">
        {(category?.subcategories ?? []).map((s, i) => {
          const row = rows[s.id]
          const rowError = Object.entries(errs).find(([k]) => k === `services.${Object.keys(rows).indexOf(String(s.id))}`)?.[1]
          return (
            <li key={s.id} className={row ? 'is-on' : ''}>
              <label className="service-editor-name">
                <input type="checkbox" checked={Boolean(row)} onChange={() => toggle(s.id)} />
                <strong>{s.name}</strong>
              </label>
              {row && (
                <div className="service-editor-price">
                  <label className="visually-hidden" htmlFor={`pt-${i}`}>How you charge for {s.name}</label>
                  <select id={`pt-${i}`} value={row.pricingType} onChange={(e) => update(s.id, 'pricingType', e.target.value)}>
                    <option value="quote">Price on request</option>
                    <option value="hourly">Per hour</option>
                    <option value="fixed">Fixed price</option>
                  </select>
                  {row.pricingType !== 'quote' && (
                    <span className="price-input">
                      <span aria-hidden="true">$</span>
                      <label className="visually-hidden" htmlFor={`pp-${i}`}>Price in USD for {s.name}</label>
                      <input id={`pp-${i}`} type="number" min="1" step="0.5" inputMode="decimal" value={row.basePrice} onChange={(e) => update(s.id, 'basePrice', e.target.value)} />
                    </span>
                  )}
                  {rowError && <p className="field-error">{rowError}</p>}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <ErrorMessage error={state.error && !Object.keys(errs).some((k) => k.startsWith('services.')) ? state.error : null} />
      <div className="form-actions">
        <button type="button" className="button button-primary" onClick={save} disabled={state.busy || Object.keys(rows).length === 0}>
          {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Save services
        </button>
        <Saved show={state.saved} />
        {Object.keys(rows).length === 0 && <span className="field-hint">Tick at least one service.</span>}
      </div>
    </section>
  )
}

function HoursSection({ b, onChange }) {
  const toDays = (biz) => WEEKDAYS.map((_, d) => {
    const h = biz.hours.find((x) => x.weekday === d)
    return h ? { open: true, start: h.start, end: h.end } : { open: false, start: '09:00', end: '17:00' }
  })
  const [days, setDays] = useState(() => toDays(b))
  const [state, setState] = useState({ busy: false, error: null, saved: false })
  const update = (d, k, v) => setDays((all) => all.map((x, i) => (i === d ? { ...x, [k]: v } : x)))
  const order = [1, 2, 3, 4, 5, 6, 0] // Monday first

  async function save() {
    setState({ busy: true, error: null, saved: false })
    try {
      const hours = days.flatMap((x, weekday) => (x.open ? [{ weekday, start: x.start, end: x.end }] : []))
      onChange((await saveBusinessHours(hours)).business)
      setState({ busy: false, error: null, saved: true })
    } catch (err) {
      setState({ busy: false, error: err, saved: false })
    }
  }

  return (
    <section className="panel biz-section" aria-labelledby="hours-title">
      <h2 id="hours-title" className="panel-title">Opening hours</h2>
      <ul className="hours-editor">
        {order.map((d) => (
          <li key={d}>
            <label className="hours-day">
              <input type="checkbox" checked={days[d].open} onChange={(e) => update(d, 'open', e.target.checked)} />
              <span>{WEEKDAYS[d]}</span>
            </label>
            {days[d].open ? (
              <span className="hours-times">
                <label className="visually-hidden" htmlFor={`from-${d}`}>{WEEKDAYS[d]} opening time</label>
                <input id={`from-${d}`} type="time" value={days[d].start} onChange={(e) => update(d, 'start', e.target.value)} />
                <span aria-hidden="true">to</span>
                <label className="visually-hidden" htmlFor={`to-${d}`}>{WEEKDAYS[d]} closing time</label>
                <input id={`to-${d}`} type="time" value={days[d].end} onChange={(e) => update(d, 'end', e.target.value)} />
              </span>
            ) : (
              <span className="muted">Closed</span>
            )}
          </li>
        ))}
      </ul>
      <ErrorMessage error={state.error} />
      <div className="form-actions">
        <button type="button" className="button button-primary" onClick={save} disabled={state.busy}>
          {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Save hours
        </button>
        <Saved show={state.saved} />
        <span className="field-hint">Beirut time.</span>
      </div>
    </section>
  )
}

// The message customers receive at once when they start a conversation with the business
function AutoReplySection({ b, onChange }) {
  if (!b.autoReply) {
    // The server did not send the settings (it is running an older version): say so instead of failing
    return (
      <section className="panel biz-section" aria-labelledby="auto-reply-title">
        <h2 id="auto-reply-title" className="panel-title">Automatic reply</h2>
        <p className="alert alert-warning" role="status">Automatic reply settings are not available right now. Reload the page in a moment.</p>
      </section>
    )
  }
  return <AutoReplyForm b={b} onChange={onChange} />
}

function AutoReplyForm({ b, onChange }) {
  const [enabled, setEnabled] = useState(b.autoReply.enabled)
  const [message, setMessage] = useState(b.autoReply.message ?? '')
  const [state, setState] = useState({ busy: false, error: null, saved: false })
  const errs = fieldErrors(state.error)
  const preview = (message.trim() || b.autoReply.defaultMessage).replaceAll('[Business Name]', b.displayName)

  async function save(e) {
    e.preventDefault()
    setState({ busy: true, error: null, saved: false })
    try {
      onChange((await saveAutoReply({ enabled, message })).business)
      setState({ busy: false, error: null, saved: true })
    } catch (err) {
      setState({ busy: false, error: err, saved: false })
    }
  }

  return (
    <section className="panel biz-section" aria-labelledby="auto-reply-title">
      <h2 id="auto-reply-title" className="panel-title">Automatic reply</h2>
      <p className="muted">When a customer starts a conversation with you, they receive this message at once, marked as an automatic reply. You still see their message and answer it yourself.</p>
      <form className="form-stack" onSubmit={save} noValidate>
        <label className="switch-row">
          <input type="checkbox" role="switch" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <span><strong>Send an automatic reply to new conversations</strong></span>
        </label>
        <Field label="Your message" optional error={errs.message} hint={`Leave it empty to use the default. [Business Name] is replaced by your business name. ${message.length}/1000`}>
          {({ id, describedBy, invalid }) => (
            <textarea id={id} rows={3} maxLength={1000} value={message} disabled={!enabled}
              onChange={(e) => setMessage(e.target.value)} placeholder={b.autoReply.defaultMessage} aria-describedby={describedBy} aria-invalid={invalid} />
          )}
        </Field>
        {enabled && (
          <div className="auto-reply-preview">
            <p className="field-label">What customers will see</p>
            <div className="bubble-row is-theirs is-auto">
              <div className="bubble">
                <p className="bubble-auto-label"><Bot size={15} aria-hidden="true" /> Automatic reply</p>
                <p className="bubble-text">{preview}</p>
              </div>
            </div>
          </div>
        )}
        <ErrorMessage error={state.error && !Object.keys(errs).length ? state.error : null} />
        <div className="form-actions">
          <button type="submit" className="button button-primary" disabled={state.busy}>
            {state.busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Save automatic reply
          </button>
          <Saved show={state.saved} />
        </div>
      </form>
    </section>
  )
}

export default function MyBusinessPage() {
  const { data, error, loading, reload, setData } = useApi((signal) => fetchMyBusiness(signal), [])
  const { categories } = useCatalogue()
  const b = data?.business
  const onChange = (business) => setData({ business })

  return (
    <main className="page">
      <div className="container container-mid">
        <header className="page-header">
          <h1 className="page-title">My business</h1>
          <p className="lede">What customers see when they find you{b?.category ? ` in ${b.category.name}` : ''}.</p>
        </header>
        <ErrorMessage error={error} onRetry={reload} />
        {loading && !b && <Loading label="Loading your business" />}
        {b && (
          <div className="biz-layout">
            <StatusBanner b={b} />
            <ul className="dash-stats" aria-label="Your business at a glance">
              <li className="dash-stat tone-lavender">
                <Star size={22} aria-hidden="true" />
                <strong>{b.rating.count ? b.rating.average.toFixed(1) : '–'}</strong>
                <span>{b.rating.count ? <Link to={`/providers/${b.id}#reviews`}>{b.rating.count} review{b.rating.count === 1 ? '' : 's'}</Link> : 'No reviews yet'}</span>
              </li>
              <li className="dash-stat tone-teal">
                <Wrench size={22} aria-hidden="true" />
                <strong>{b.services.length}</strong>
                <span>Service{b.services.length === 1 ? '' : 's'} offered</span>
              </li>
              <li className="dash-stat tone-blue">
                <MapPin size={22} aria-hidden="true" />
                <strong>{b.serviceAreaCount}</strong>
                <span>Service area{b.serviceAreaCount === 1 ? '' : 's'}</span>
              </li>
            </ul>
            {b.missing.length > 0 && (
              <div className="panel biz-todo">
                <h2 className="panel-title">To complete your listing</h2>
                <ul>
                  {b.missing.map((m) => (
                    <li key={m}>
                      {m === 'serviceArea' ? <Link to="/provider/service-area">{MISSING[m]}</Link> : MISSING[m]}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <LogoSection b={b} onChange={onChange} />
            <DetailsSection key={`d-${b.id}`} b={b} categories={categories} onChange={onChange} />
            <ServicesSection b={b} categories={categories} onChange={onChange} />
            <HoursSection key={`h-${b.id}`} b={b} onChange={onChange} />
            <AutoReplySection key={`a-${b.id}`} b={b} onChange={onChange} />
            <section className="panel biz-section" aria-labelledby="area-title">
              <h2 id="area-title" className="panel-title">Service area</h2>
              <p className="muted">
                {b.serviceAreaCount
                  ? `${b.serviceAreaCount} area${b.serviceAreaCount === 1 ? '' : 's'} set. Customers searching inside them find you.`
                  : 'No area yet: customers searching near a place will not find you until you add one.'}
              </p>
              <Link to="/provider/service-area" className="button button-secondary">
                <MapPin size={18} aria-hidden="true" /> {b.serviceAreaCount ? 'Edit service area' : 'Set service area'}
              </Link>
            </section>
            <p className="footnote">
              <Link to={`/providers/${b.id}`} className="inline-link">See your public listing <ExternalLink size={14} aria-hidden="true" /></Link>
            </p>
          </div>
        )}
      </div>
    </main>
  )
}
