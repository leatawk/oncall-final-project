import { Link } from 'react-router-dom'

export default function AboutPage() {
  return (
    <main className="page">
      <article className="container container-narrow prose-page">
        <h1 className="page-title">About OnCall</h1>
        <p className="lede">OnCall connects people in Lebanon with trusted professionals for everyday services, from a leaking pipe to a dog walk.</p>
        <h2>Why we built it</h2>
        <p>
          Finding a plumber, a hairdresser or someone to help an elderly parent with errands usually means asking friends for a phone number and
          hoping it works out. Prices are unclear, availability is a guess and nobody knows exactly where you live.
        </p>
        <p>
          OnCall keeps the personal trust and adds structure: verified profiles, the exact area each professional serves, clear quotations before
          the job, and reviews after it.
        </p>
        <h2>Built for how Lebanon works</h2>
        <ul>
          <li>Addresses that rely on landmarks, with a selected location preview and extra directions for the exact building.</li>
          <li>Cash payments, agreed in advance.</li>
          <li>Families who manage services for several homes and relatives.</li>
        </ul>
        <h2>Who we are</h2>
        <p>
          OnCall started as a full-stack project at the Lebanese University. It is built with React, Node.js, Express, PostgreSQL and PostGIS, and uses
          Google Maps embeds for map previews and OpenStreetMap data (via Photon) for address search.
        </p>
        <p>
          <Link to="/services" className="button button-primary">Explore services</Link>
        </p>
      </article>
    </main>
  )
}
