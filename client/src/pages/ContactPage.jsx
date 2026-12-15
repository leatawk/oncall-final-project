import { Mail } from 'lucide-react'
import { site } from '../config/site.js'

export default function ContactPage() {
  return (
    <main className="page">
      <div className="container container-narrow">
        <h1 className="page-title">Contact us</h1>
        <p className="lede">Questions about a booking, your account or joining as a professional? Write to us.</p>
        <div className="panel contact-panel">
          <Mail size={22} aria-hidden="true" className="contact-icon" />
          <div>
            <p className="muted">Email</p>
            <a href={`mailto:${site.contactEmail}`} className="contact-email">{site.contactEmail}</a>
          </div>
        </div>
      </div>
    </main>
  )
}
