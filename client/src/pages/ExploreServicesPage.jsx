import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, SearchX } from 'lucide-react'
import { useCatalogue } from '../hooks/useCatalogue.js'
import CategoryIcon from '../components/ui/CategoryIcon.jsx'
import SubcategoryList from '../components/search/SubcategoryList.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import { SkeletonCards } from '../components/ui/Loading.jsx'

export default function ExploreServicesPage() {
  const { categories, loading, error } = useCatalogue()
  const [text, setText] = useState('')
  const [active, setActive] = useState('all')

  const visible = useMemo(() => {
    const t = text.trim().toLowerCase()
    return (categories ?? [])
      .filter((c) => active === 'all' || c.slug === active)
      .map((c) => ({
        ...c,
        subcategories: t
          ? c.subcategories.filter((s) => `${s.name} ${s.description ?? ''} ${c.name}`.toLowerCase().includes(t))
          : c.subcategories,
      }))
      .filter((c) => c.subcategories.length > 0)
  }, [categories, text, active])

  return (
    <main className="page">
      <div className="container container-mid">
        <header className="page-header">
          <h1 className="page-title">All services</h1>
          <p className="lede">Choose a service to see the verified professionals who offer it.</p>
        </header>

        <div className="explore-tools">
          <label className="field explore-filter">
            <span className="visually-hidden">Find a service</span>
            <span className="input-shell">
              <Search size={18} aria-hidden="true" className="input-shell-icon" />
              <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a service, e.g. cleaning or phone" />
            </span>
          </label>
          <div className="chip-scroller" role="group" aria-label="Show one category">
            <button type="button" className={`chip ${active === 'all' ? 'is-active' : ''}`} onClick={() => setActive('all')} aria-pressed={active === 'all'}>
              All categories
            </button>
            {(categories ?? []).map((c) => (
              <button key={c.slug} type="button" className={`chip ${active === c.slug ? 'is-active' : ''}`} onClick={() => setActive(c.slug)} aria-pressed={active === c.slug}>
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <ErrorMessage error={error} />
        {loading && <SkeletonCards count={3} />}
        {!loading && !error && visible.length === 0 && (
          <EmptyState icon={SearchX} title={`No service matches "${text}"`}>
            Try a shorter word, or show all categories.
          </EmptyState>
        )}

        <div className="category-sections">
          {visible.map((c) => (
            <section key={c.slug} className="category-section" aria-labelledby={`cat-${c.slug}`}>
              <header className="category-section-head">
                <CategoryIcon slug={c.slug} />
                <div>
                  <h2 id={`cat-${c.slug}`}><Link to={`/services/${c.slug}`}>{c.name}</Link></h2>
                  <p className="muted">{c.description}</p>
                </div>
              </header>
              <SubcategoryList subcategories={c.subcategories} />
            </section>
          ))}
        </div>
      </div>
    </main>
  )
}
