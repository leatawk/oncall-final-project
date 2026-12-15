import { Link, useNavigate } from 'react-router-dom'
import { ShieldCheck, MapPin, ChevronRight, Store, Inbox } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

const POINTS = [
  ['Requests from your area', 'You choose the towns you cover and how far you travel. Only jobs inside those areas reach you.'],
  ['You set the price', 'Show a fixed or hourly price, or reply to each request with your own quotation.'],
  ['Your hours', 'Customers see the days and times you work.'],
  ['Paid in cash', 'The customer pays you directly when the job is done.'],
  ['A verified profile', 'Our team checks every professional, so customers know who is coming.'],
]

const STEPS = [
  ['Create your account', 'Tell us whether you work alone or as a business.'],
  ['Set your service area', 'Search for the town you work from and choose how far you travel.'],
  ['Get verified', 'Our team reviews your profile. Customers can find you once it is approved.'],
  ['Receive requests', 'Reply with quotations and confirm bookings.'],
]

export default function ForProfessionalsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isProvider = user?.role === 'provider'

  // A customer account cannot also be a professional account: the sign-up page logs them out
  // first (it is open to visitors, so nothing sends them to the login page in between)
  const switchToProfessional = () => navigate('/signup?role=provider&switch=1')
  const pending = isProvider && user.provider?.verificationStatus !== 'verified'

  return (
    <main className="page">
      <div className="container container-mid">
        {isProvider && (
          <section className="panel pro-account" aria-labelledby="account-title">
            <h2 id="account-title" className="panel-title">Your professional account</h2>
            {pending ? (
              <p className="alert alert-info">
                <ShieldCheck size={18} aria-hidden="true" /> {user.provider.displayName}, your profile is waiting for verification. Customers will find you once our team approves it.
              </p>
            ) : (
              <p className="muted">{user.provider.displayName}, your profile is verified and visible to customers.</p>
            )}
            <Link to="/provider/business" className="pro-account-link">
              <Store size={20} aria-hidden="true" />
              <span>
                <strong>My business</strong>
                <span className="muted">Logo, description, services, prices, contact and opening hours</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/provider/requests" className="pro-account-link">
              <Inbox size={20} aria-hidden="true" />
              <span>
                <strong>Requests</strong>
                <span className="muted">Reply with quotations and manage your bookings</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/provider/service-area" className="pro-account-link">
              <MapPin size={20} aria-hidden="true" />
              <span>
                <strong>Where you work</strong>
                <span className="muted">The towns you cover and how far you travel</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </section>
        )}

        <header className="page-header">
          <h1 className="page-title">Get work from customers near you</h1>
          <p className="lede">OnCall sends you requests from people in the areas you cover, for the services you offer.</p>
          {!isProvider && (
            <div className="pro-switch">
              <p className="muted">You are logged in with a customer account. Professionals use a separate account.</p>
              <p>
                <button type="button" className="button button-primary button-large" onClick={switchToProfessional}>
                  Log out and create a professional account
                </button>
              </p>
            </div>
          )}
        </header>

        <section className="pro-section" aria-labelledby="points-title">
          <h2 id="points-title" className="section-title section-title-spaced">What you get</h2>
          <dl className="point-list">
            {POINTS.map(([title, text]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="pro-section" aria-labelledby="join-title">
          <h2 id="join-title" className="section-title section-title-spaced">How joining works</h2>
          <ol className="steps steps-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="step">
                <span className="step-number" aria-hidden="true">{i + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  )
}
