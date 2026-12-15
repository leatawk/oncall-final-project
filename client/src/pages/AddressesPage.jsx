// Saved addresses: home, parents' place, office... chosen in one tap when booking.
// Add or edit one (search or current location, with a map preview), make it the default, or delete it (asks first).
import { useState } from 'react'
import { Plus, Pencil, Trash2, Star, Home, Loader2, Check } from 'lucide-react'
import LocationPicker from '../components/map/LocationPicker.jsx'
import { fromSaved, locationFields, locationProblem, shortName } from '../components/map/location.js'
import Field from '../components/ui/Field.jsx'
import ErrorMessage, { fieldErrors } from '../components/ui/ErrorMessage.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import Loading from '../components/ui/Loading.jsx'
import { useApi } from '../hooks/useApi.js'
import { fetchAddresses, createAddress, updateAddress, setDefaultAddress, deleteAddress } from '../api/location.api.js'

const NAME_IDEAS = ['Home', 'Work', 'Parents']
const EMPTY = { label: '', building: '', floor: '', apartment: '', directions: '' }

function detailLine(a) {
  return [a.building && `Building ${a.building}`, a.floor && `Floor ${a.floor}`, a.apartment && `Apartment ${a.apartment}`].filter(Boolean).join(', ')
}

function AddressEditor({ address, onSaved, onCancel }) {
  const [pin, setPin] = useState(() => fromSaved(address))
  const [details, setDetails] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, address?.[k] ?? ''])) }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [localError, setLocalError] = useState(null)
  const errs = fieldErrors(error)
  const set = (k) => (e) => setDetails((d) => ({ ...d, [k]: e.target.value }))

  async function save(e) {
    e.preventDefault()
    setLocalError(null)
    const problem = locationProblem(pin)
    if (problem) return setLocalError(problem)
    if (!details.label.trim()) return setLocalError('Give this address a name, for example Home.')
    setSaving(true)
    setError(null)
    const body = { ...details, ...locationFields(pin) }
    try {
      const { address: saved } = address ? await updateAddress(address.id, body) : await createAddress(body)
      onSaved(saved)
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form className="panel editor" onSubmit={save} noValidate>
      <h2 className="panel-title">{address ? `Edit ${address.label}` : 'New address'}</h2>
      <LocationPicker value={pin} onChange={setPin} searchLabel="Address" />

      <div className="form-grid editor-fields">
        <Field label="Name this address" error={errs.label} className="span-2">
          {({ id, invalid }) => (
            <>
              <input id={id} value={details.label} onChange={set('label')} maxLength={50} aria-invalid={invalid} placeholder={pin ? shortName(pin) : 'Home'} />
              <div className="chip-row" aria-label="Name ideas">
                {NAME_IDEAS.map((n) => (
                  <button key={n} type="button" className={`chip ${details.label === n ? 'is-active' : ''}`} onClick={() => setDetails((d) => ({ ...d, label: n }))}>{n}</button>
                ))}
              </div>
            </>
          )}
        </Field>
        <Field label="Building name or number" optional error={errs.building}>
          {({ id }) => <input id={id} value={details.building} onChange={set('building')} maxLength={100} />}
        </Field>
        <div className="form-row-2">
          <Field label="Floor" optional error={errs.floor}>
            {({ id }) => <input id={id} value={details.floor} onChange={set('floor')} maxLength={20} />}
          </Field>
          <Field label="Apartment" optional error={errs.apartment}>
            {({ id }) => <input id={id} value={details.apartment} onChange={set('apartment')} maxLength={30} />}
          </Field>
        </div>
        <Field label="Directions" optional error={errs.directions} hint="Landmarks help: near the pharmacy, blue gate, second entrance." className="span-2">
          {({ id, describedBy }) => <textarea id={id} rows={3} aria-describedby={describedBy} value={details.directions} onChange={set('directions')} maxLength={500} />}
        </Field>
      </div>

      {localError && <p className="field-error" role="alert">{localError}</p>}
      <ErrorMessage error={error && !Object.keys(errs).length ? error : null} />
      {(errs.lat || errs.formattedAddress) && <p className="field-error">{errs.lat ?? errs.formattedAddress}</p>}
      <div className="form-actions">
        <button type="button" className="button button-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />} Save address
        </button>
      </div>
    </form>
  )
}

export default function AddressesPage() {
  const list = useApi((signal) => fetchAddresses(signal), [])
  const [editing, setEditing] = useState(null) // null | 'new' | address
  const [confirmId, setConfirmId] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [notice, setNotice] = useState(null)
  const addresses = list.data?.addresses ?? []

  async function act(id, fn, message) {
    setBusyId(id)
    setActionError(null)
    try {
      await fn(id)
      setConfirmId(null)
      setNotice(message)
      list.reload()
    } catch (err) {
      setActionError(err)
    } finally {
      setBusyId(null)
    }
  }

  function startEditing(target) {
    setNotice(null)
    setEditing(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main className="page">
      <div className="container container-mid">
        <header className="page-header page-header-row">
          <div>
            <h1 className="page-title">Saved addresses</h1>
            <p className="lede">Save the places you book for, like your home or your parents' home, and choose them in one tap.</p>
          </div>
          {!editing && addresses.length > 0 && (
            <button type="button" className="button button-primary" onClick={() => startEditing('new')}>
              <Plus size={18} aria-hidden="true" /> Add an address
            </button>
          )}
        </header>

        {notice && <p className="alert alert-success" role="status"><Check size={18} aria-hidden="true" /> {notice}</p>}
        <ErrorMessage error={list.error ?? actionError} onRetry={list.error ? list.reload : undefined} />

        {editing && (
          <AddressEditor
            key={editing === 'new' ? 'new' : editing.id}
            address={editing === 'new' ? null : editing}
            onCancel={() => setEditing(null)}
            onSaved={(a) => {
              setEditing(null)
              setNotice(`${a.label} is saved.`)
              list.reload()
            }}
          />
        )}

        {list.loading && !list.data && <Loading label="Loading your addresses" />}
        {list.data && addresses.length === 0 && !editing && (
          <EmptyState
            icon={Home}
            title="No saved addresses yet"
            action={<button type="button" className="button button-primary" onClick={() => startEditing('new')}><Plus size={18} aria-hidden="true" /> Add your first address</button>}
          >
            Add the places you book for most. You can still choose any other place when you send a request.
          </EmptyState>
        )}

        {addresses.length > 0 && (
          <ul className="address-list">
            {addresses.map((a) => (
              <li key={a.id} className="address-row">
                <div className="address-row-main">
                  <p className="address-row-title">
                    {a.label} {a.isDefault && <span className="badge badge-quiet">Default</span>}
                  </p>
                  <p>{a.formattedAddress ?? ([a.street, a.area, a.city].filter(Boolean).join(', ') || 'Location saved without a street address')}</p>
                  {detailLine(a) && <p className="muted">{detailLine(a)}</p>}
                </div>
                {confirmId === a.id ? (
                  <div className="address-row-actions is-confirm" role="group" aria-label={`Delete ${a.label}?`}>
                    <span>Delete {a.label}?</span>
                    <button type="button" className="button button-danger button-small" disabled={busyId === a.id} onClick={() => act(a.id, deleteAddress, `${a.label} was deleted.`)}>
                      Delete
                    </button>
                    <button type="button" className="button button-ghost button-small" onClick={() => setConfirmId(null)}>Keep it</button>
                  </div>
                ) : (
                  <div className="address-row-actions">
                    <button type="button" className="button button-secondary button-small" onClick={() => startEditing(a)}>
                      <Pencil size={15} aria-hidden="true" /> Edit
                    </button>
                    {!a.isDefault && (
                      <button type="button" className="button button-ghost button-small" disabled={busyId === a.id} onClick={() => act(a.id, setDefaultAddress, `${a.label} is now your default address.`)}>
                        <Star size={15} aria-hidden="true" /> Make default
                      </button>
                    )}
                    <button type="button" className="icon-button icon-button-danger" aria-label={`Delete ${a.label}`} title="Delete" onClick={() => setConfirmId(a.id)}>
                      <Trash2 size={17} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
