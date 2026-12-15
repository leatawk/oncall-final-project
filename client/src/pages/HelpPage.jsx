import { Link } from 'react-router-dom'

const FAQ = [
  ['How do I find a professional?', 'Type the service you need on the home page, choose your area from the suggestions or use your current location, then press Search. You will see verified professionals who serve that place.'],
  ['What does the distance mean?', 'It is the straight-line distance between you and the professional\'s base, not the driving distance.'],
  ['How do prices work?', 'Some professionals show a fixed or hourly starting price. Others send a quotation after reading your request. You always see the price before you book.'],
  ['How do I pay?', 'For now, payments are in cash, directly to the professional after the job.'],
  ['Can I book for my family?', 'Yes. Save several addresses, for example your home and your parents\' home, and choose the right one when you send a request.'],
  ['What is a "Sample" profile?', 'During development, OnCall shows a few clearly marked sample profiles so the site can be tested. They are not real professionals and cannot receive real jobs.'],
  ['Why can\'t I find my street?', 'Many streets in Lebanon have no official name. Search for the nearest town or a well-known place, confirm the location preview, and add directions such as the building name and floor.'],
  ['How do professionals choose where they work?', 'Each professional chooses a location and a service radius. Your request only reaches professionals whose coverage area includes the job location.'],
]

export default function HelpPage() {
  return (
    <main className="page">
      <div className="container container-narrow">
        <h1 className="page-title">Help centre</h1>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q} className="faq-item">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <p className="muted">
          Still need help? <Link to="/contact">Contact us</Link>.
        </p>
      </div>
    </main>
  )
}
