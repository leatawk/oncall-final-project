// One link in the React -> Express -> PostgreSQL -> PostGIS chain.
const STATE_TEXT = {
  ok: 'Connected',
  error: 'Not connected',
  loading: 'Checking',
}

export default function ConnectionStep({ name, role, state, detail }) {
  return (
    <li className={`connection-step is-${state}`}>
      <span className="connection-marker" aria-hidden="true" />
      <div className="connection-body">
        <div className="connection-heading">
          <h2>{name}</h2>
          <span className="connection-state">{STATE_TEXT[state]}</span>
        </div>
        <p className="connection-role">{role}</p>
        {detail && <p className="connection-detail">{detail}</p>}
      </div>
    </li>
  )
}
