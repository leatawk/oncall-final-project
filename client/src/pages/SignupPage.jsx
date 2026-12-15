import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Loader2, User, Briefcase } from 'lucide-react'
import Field from '../components/ui/Field.jsx'
import PasswordInput from '../components/ui/PasswordInput.jsx'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useCatalogue } from '../hooks/useCatalogue.js'
import { safeRedirect } from '../utils/safeRedirect.js'

export default function SignupPage() {
  const { register, logout, user } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeRedirect(params.get('next'), '/')
  const [role, setRole] = useState(params.get('role') === 'provider' ? 'provider' : 'customer')
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '', providerType: 'business', displayName: '', city: '', categoryId: '', businessPhone: '' })
  const [serviceIds, setServiceIds] = useState([])
  const { categories } = useCatalogue()
  const category = (categories ?? []).find((c) => String(c.id) === String(form.categoryId))
  const toggleService = (id) => setServiceIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const errs = fieldErrors(error)

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const body = { role, fullName: form.fullName, email: form.email, password: form.password, phone: form.phone || undefined }
    if (role === 'provider') {
      Object.assign(body, {
        providerType: form.providerType,
        displayName: form.displayName || (form.providerType === 'individual' ? form.fullName : ''),
        categoryId: form.categoryId ? Number(form.categoryId) : undefined,
        subcategoryIds: serviceIds,
        businessPhone: form.businessPhone,
        city: form.city || undefined,
      })
    }
    try {
      await register(body)
      navigate(next, { replace: true }) // straight to the home page (or where they were heading)
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  // Coming from "Log out and create a professional account": end the current login first
  const switching = params.get('switch') === '1'
  useEffect(() => {
    if (user && switching && !busy) logout()
  }, [user, switching, busy, logout])

  if (user && switching && !busy) return <main className="page auth-page"><p className="muted">Logging you out…</p></main>
  // Already logged in: go straight to where the visitor was heading
  if (user && !busy) return <Navigate to={next} replace />

  return (
    <main className="page auth-page">
      <div className="auth-card panel">
        <h1 className="page-title">Create your account</h1>
        {params.get('next') && <p className="muted">It takes a minute. You will go straight back to where you were afterwards.</p>}
        <div className="role-switch" role="radiogroup" aria-label="Account type">
          <button type="button" role="radio" aria-checked={role === 'customer'} className={`role-option ${role === 'customer' ? 'is-active' : ''}`} onClick={() => setRole('customer')}>
            <User size={20} aria-hidden="true" />
            <span><strong>I need services</strong><span className="muted">Book professionals for me, my family or my business</span></span>
          </button>
          <button type="button" role="radio" aria-checked={role === 'provider'} className={`role-option ${role === 'provider' ? 'is-active' : ''}`} onClick={() => setRole('provider')}>
            <Briefcase size={20} aria-hidden="true" />
            <span><strong>I offer services</strong><span className="muted">Receive requests from customers near you</span></span>
          </button>
        </div>

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <Field label="Full name" error={errs.fullName}>
            {({ id, invalid }) => <input id={id} autoComplete="name" value={form.fullName} onChange={set('fullName')} aria-invalid={invalid} required />}
          </Field>
          {role === 'provider' && (
            <>
              <fieldset className="field">
                <legend className="field-label">You work as</legend>
                <div className="segmented">
                  {[['individual', 'An individual'], ['business', 'A business']].map(([v, label]) => (
                    <label key={v} className={`segment ${form.providerType === v ? 'is-active' : ''}`}>
                      <input type="radio" name="providerType" value={v} checked={form.providerType === v} onChange={set('providerType')} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field
                label={form.providerType === 'business' ? 'Business name' : 'Name customers will see'}
                error={errs.displayName}
                hint={form.providerType === 'individual' ? 'Leave empty to use your full name' : 'For example: CleanPro Lebanon'}
              >
                {({ id, describedBy, invalid }) => <input id={id} value={form.displayName} onChange={set('displayName')} aria-describedby={describedBy} aria-invalid={invalid} />}
              </Field>
              <Field label="Service category" error={errs.categoryId} hint="Your business is listed inside this category">
                {({ id, describedBy, invalid }) => (
                  <select
                    id={id}
                    value={form.categoryId}
                    onChange={(e) => {
                      set('categoryId')(e)
                      setServiceIds([])
                    }}
                    aria-describedby={describedBy}
                    aria-invalid={invalid}
                  >
                    <option value="">Choose a category</option>
                    {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
              </Field>
              {category && (
                <fieldset className={`field ${errs.subcategoryIds ? 'field-invalid' : ''}`}>
                  <legend className="field-label">Services you offer</legend>
                  <div className="check-grid">
                    {category.subcategories.map((s) => (
                      <label key={s.id} className={`check-option ${serviceIds.includes(s.id) ? 'is-active' : ''}`}>
                        <input type="checkbox" checked={serviceIds.includes(s.id)} onChange={() => toggleService(s.id)} />
                        {s.name}
                      </label>
                    ))}
                  </div>
                  {errs.subcategoryIds ? <p className="field-error">{errs.subcategoryIds}</p> : <p className="field-hint">You can set prices, hours and your area after signing up.</p>}
                </fieldset>
              )}
              {!category && errs.subcategoryIds && <p className="field-error">{errs.subcategoryIds}</p>}
              <Field label="Business phone" error={errs.businessPhone} hint="Shown to customers on your profile">
                {({ id, describedBy, invalid }) => <input id={id} type="tel" autoComplete="tel" value={form.businessPhone} onChange={set('businessPhone')} placeholder="+961 3 123 456" aria-describedby={describedBy} aria-invalid={invalid} />}
              </Field>
              <Field label="City you work from" optional error={errs.city}>
                {({ id }) => <input id={id} value={form.city} onChange={set('city')} placeholder="e.g. Jounieh" />}
              </Field>
            </>
          )}
          <Field label="Email" error={errs.email}>
            {({ id, invalid }) => <input id={id} type="email" autoComplete="email" value={form.email} onChange={set('email')} aria-invalid={invalid} required />}
          </Field>
          {role === 'customer' && (
            <Field label="Phone" optional error={errs.phone}>
              {({ id }) => <input id={id} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="+961 3 123 456" />}
            </Field>
          )}
          <Field label="Password" error={errs.password} hint="At least 8 characters, with a letter and a number">
            {({ id, describedBy, invalid }) => (
              <PasswordInput id={id} autoComplete="new-password" value={form.password} onChange={set('password')} aria-describedby={describedBy} aria-invalid={invalid} required />
            )}
          </Field>
          <ErrorMessage error={error && !Object.keys(errs).length ? error : null} />
          <button type="submit" className="button button-primary button-block" disabled={busy}>
            {busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Create account
          </button>
          <p className="field-hint">
            By creating an account you accept the <Link to="/terms">Terms and Conditions</Link> and <Link to="/privacy">Privacy Policy</Link>.
          </p>
        </form>
        <p className="auth-switch">
          Already have an account? <Link to={`/login${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Log in</Link>
        </p>
      </div>
    </main>
  )
}
