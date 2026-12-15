import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import Field from '../components/ui/Field.jsx'
import PasswordInput from '../components/ui/PasswordInput.jsx'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { safeRedirect } from '../utils/safeRedirect.js'

export default function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeRedirect(params.get('next'), '/')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(email, password)
      navigate(next, { replace: true }) // the home page, unless they were heading somewhere else
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }
  const errs = fieldErrors(error)

  // Already logged in: go straight to where the visitor was heading
  if (user && !busy) return <Navigate to={next} replace />

  return (
    <main className="page auth-page">
      <div className="auth-card panel">
        <h1 className="page-title">Log in</h1>
        <p className="muted">
          {params.get('next')?.startsWith('/request')
            ? 'Log in to send your request. You will come straight back to it.'
            : params.get('next') ? 'Log in to continue. You will go straight back to where you were.' : 'Log in to find trusted professionals near you.'}
        </p>
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <Field label="Email" error={errs.email}>
            {({ id, invalid }) => <input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={invalid} required />}
          </Field>
          <Field label="Password" error={errs.password}>
            {({ id, invalid }) => <PasswordInput id={id} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={invalid} required />}
          </Field>
          <ErrorMessage error={error && !Object.keys(errs).length ? error : null} />
          <button type="submit" className="button button-primary button-block" disabled={busy}>
            {busy && <Loader2 size={18} className="spin" aria-hidden="true" />} Log in
          </button>
        </form>
        <p className="auth-switch">
          New to OnCall? <Link to={`/signup${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link>
        </p>
      </div>
    </main>
  )
}
