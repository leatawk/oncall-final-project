import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { buildSearchUrl } from './ServiceSearchBar.jsx'
import { useSearchLocation } from '../../context/LocationContext.jsx'
import { formatMoney } from '../../utils/format.js'

// One row per service: name, description, how many professionals offer it, starting price.
export default function SubcategoryList({ subcategories }) {
  const { location } = useSearchLocation()
  return (
    <ul className="subcategory-list">
      {subcategories.map((s) => (
        <li key={s.slug}>
          <Link to={buildSearchUrl({ service: s.slug, location })} className="subcategory-row">
            <span className="subcategory-main">
              <strong>{s.name}</strong>
              {s.description && <span>{s.description}</span>}
            </span>
            <span className="subcategory-meta">
              {s.providerCount ? `${s.providerCount} professional${s.providerCount === 1 ? '' : 's'}` : <span className="muted">No professionals yet</span>}
              {s.minPrice !== null && s.minPrice !== undefined && <span className="muted">from {formatMoney(s.minPrice)}</span>}
            </span>
            <ChevronRight size={18} aria-hidden="true" className="subcategory-chevron" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
