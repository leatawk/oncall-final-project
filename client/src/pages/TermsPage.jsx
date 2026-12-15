export default function TermsPage() {
  return (
    <main className="page">
      <article className="container container-narrow prose-page">
        <h1 className="page-title">Terms and conditions</h1>
        <div className="alert alert-info">This is a draft outline for the university prototype. A lawyer must write the final terms before OnCall opens to the public.</div>
        <h2>What the final terms will cover</h2>
        <ul>
          <li>OnCall connects customers with independent professionals; the service contract is between the customer and the professional.</li>
          <li>Account rules: accurate information, one person per account, keeping your password private.</li>
          <li>How quotations, bookings, cancellations and rescheduling work.</li>
          <li>Cash payments and how payment status is recorded.</li>
          <li>Reviews: honest, about a completed booking, one per booking.</li>
          <li>Verification of professionals and suspension of accounts that break the rules.</li>
          <li>Complaints and how disputes are handled.</li>
          <li>The law that applies (Lebanon) and how to contact us.</li>
        </ul>
        <h2>Maps and address search</h2>
        <p>
          OnCall shows map previews from Google Maps and searches addresses with Photon, using OpenStreetMap data. Google map previews are subject to the{' '}
          <a href="https://maps.google.com/help/terms_maps/" target="_blank" rel="noreferrer">Google Maps/Google Earth Additional Terms of Service</a>{' '}
          and address data is © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, available under the Open Database License.
        </p>
      </article>
    </main>
  )
}
