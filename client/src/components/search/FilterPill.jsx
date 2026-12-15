// A filter shown as a pill ("Distance: 10 km"). Clicking opens a small panel
// (a bottom sheet on phones). Closes on outside click, Escape, or "Done".
import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, X } from 'lucide-react'

export default function FilterPill({ label, value, active = false, icon: Icon, children }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div className={`pill-wrap ${open ? 'is-open' : ''}`} ref={ref}>
      <button
        type="button"
        className={`pill ${active ? 'is-active' : ''}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {Icon && <Icon size={15} aria-hidden="true" />}
        <span className="pill-label">{value ?? label}</span>
        <ChevronDown size={15} aria-hidden="true" className="pill-chevron" />
      </button>
      {open && (
        <>
          <div className="pill-backdrop" onClick={close} aria-hidden="true" />
          <div className="pill-panel" id={id} role="dialog" aria-label={label}>
            <div className="pill-panel-head">
              <p>{label}</p>
              <button type="button" className="icon-button" onClick={close} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            {typeof children === 'function' ? children(close) : children}
          </div>
        </>
      )}
    </div>
  )
}

// A list of choices inside a pill panel; picking one applies it and closes the panel.
export function OptionList({ options, value, onPick, close }) {
  return (
    <ul className="option-list" role="listbox">
      {options.map(([v, text]) => (
        <li key={String(v)}>
          <button
            type="button"
            role="option"
            aria-selected={value === v}
            className={value === v ? 'is-selected' : ''}
            onClick={() => {
              onPick(v)
              close()
            }}
          >
            {text}
          </button>
        </li>
      ))}
    </ul>
  )
}
