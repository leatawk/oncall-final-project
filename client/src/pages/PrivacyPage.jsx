export default function PrivacyPage() {
  return (
    <main className="page">
      <article className="container container-narrow prose-page">
        <h1 className="page-title">Privacy policy</h1>
        <div className="alert alert-info">This is a draft outline for the university prototype. The final policy must be reviewed before OnCall opens to the public.</div>
        <h2>What OnCall stores</h2>
        <ul>
          <li>Account details: name, email, phone (optional) and a securely hashed password. We never store your password itself.</li>
          <li>Saved addresses, including map coordinates and the details you add.</li>
          <li>Service requests, quotations, bookings, messages and reviews.</li>
        </ul>
        <h2>Location</h2>
        <ul>
          <li>Your browser asks before sharing your current position. You can refuse and search for the address instead.</li>
          <li>Your last search location is remembered in your own browser only, for at most 30 days.</li>
          <li>Address search uses Photon, a search service built on OpenStreetMap data. What you type in a city or address field, and the coordinates of your current location when you use it, are sent through our server to Photon to find matching places and addresses.</li>
          <li>Map previews are Google Maps embedded in the page: your browser loads them directly from Google, with the coordinates of the place shown.</li>
          <li>When you save an address or send a request, we store its coordinates and the address found for them, together with the details you add.</li>
        </ul>
        <h2>Who sees what</h2>
        <ul>
          <li>Professionals see the requests sent to them, including the location of the job.</li>
          <li>Other customers never see your requests, addresses or messages.</li>
        </ul>
        <h2>Map and address services</h2>
        <p>
          Google processes what its map previews load under the{' '}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google Privacy Policy</a>. Photon is operated by komoot; address data is ©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>.
        </p>
      </article>
    </main>
  )
}
