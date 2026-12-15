import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { fetchCategory } from '../api/catalogue.api.js'
import { useSearchLocation } from '../context/LocationContext.jsx'
import CategoryIcon from '../components/ui/CategoryIcon.jsx'
import SubcategoryList from '../components/search/SubcategoryList.jsx'
import { buildSearchUrl } from '../components/search/ServiceSearchBar.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import Loading from '../components/ui/Loading.jsx'

export default function CategoryPage() {
  const { categorySlug } = useParams()
  const { location } = useSearchLocation()
  const { data, error, loading } = useApi((signal) => fetchCategory(categorySlug, signal), [categorySlug])

  return (
    <main className="page">
      <div className="container container-mid">
        <Link to="/services" className="back-link"><ArrowLeft size={18} aria-hidden="true" /> All services</Link>
        <ErrorMessage error={error} />
        {loading && <Loading label="Loading services" />}
        {data && (
          <>
            <header className="page-header category-hero">
              <CategoryIcon slug={data.category.slug} size={26} />
              <div>
                <h1 className="page-title">{data.category.name}</h1>
                <p className="lede">{data.category.description}</p>
              </div>
            </header>
            <div className="category-actions">
              <p className="muted">{location ? `Showing professionals who serve ${location.label}.` : 'Pick a service, then tell us where the job is.'}</p>
              <Link to={buildSearchUrl({ category: data.category.slug, location })} className="button button-secondary">
                All {data.category.name.toLowerCase()} professionals
              </Link>
            </div>
            <div className="category-section">
              <SubcategoryList subcategories={data.category.subcategories} />
            </div>
          </>
        )}
      </div>
    </main>
  )
}
