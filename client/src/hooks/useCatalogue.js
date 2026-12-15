// The service catalogue changes rarely, so it is loaded once per page visit and shared.
import { useEffect, useState } from 'react'
import { fetchCategories } from '../api/catalogue.api.js'

let cached = null
let pending = null

function load() {
  if (cached) return Promise.resolve(cached)
  if (!pending) {
    pending = fetchCategories()
      .then((d) => {
        cached = d.categories
        return cached
      })
      .finally(() => {
        pending = null
      })
  }
  return pending
}

export function useCatalogue() {
  const [state, setState] = useState({ categories: cached, error: null, loading: !cached })
  useEffect(() => {
    if (cached) return
    let alive = true
    load()
      .then((categories) => alive && setState({ categories, error: null, loading: false }))
      .catch((error) => alive && setState({ categories: null, error, loading: false }))
    return () => {
      alive = false
    }
  }, [])

  const subcategories = (state.categories ?? []).flatMap((c) =>
    c.subcategories.map((s) => ({ ...s, categorySlug: c.slug, categoryName: c.name })),
  )
  return { ...state, subcategories }
}

// Turns what the visitor typed ("cleaning", "Plumbing") into a known service, if one matches.
export function matchService(text, subcategories) {
  const t = text.trim().toLowerCase()
  if (!t) return null
  return (
    subcategories.find((s) => s.name.toLowerCase() === t || s.slug === t) ??
    subcategories.find((s) => s.name.toLowerCase().startsWith(t)) ??
    null
  )
}

// "Home Services" or "All Home Services" means the whole category.
export function matchCategory(text, categories) {
  const t = text.trim().toLowerCase().replace(/^all\s+/, '')
  if (!t) return null
  return categories.find((c) => c.name.toLowerCase() === t || c.slug === t) ?? null
}

// Suggestions while typing in the service field: best matches first, a few categories too.
export function suggestServices(text, categories, subcategories, limit = 7) {
  const t = text.trim().toLowerCase()
  if (!t) return []
  const score = (name, extra = '') => {
    const n = name.toLowerCase()
    if (n === t) return 0
    if (n.startsWith(t)) return 1
    if (n.split(/[\s&-]+/).some((w) => w.startsWith(t))) return 2
    if (n.includes(t)) return 3
    if (extra.toLowerCase().includes(t)) return 4
    return null
  }
  const services = subcategories
    .map((s) => ({ type: 'service', slug: s.slug, name: s.name, categorySlug: s.categorySlug, categoryName: s.categoryName, rank: score(s.name, `${s.description ?? ''} ${s.categoryName}`) }))
    .filter((s) => s.rank !== null)
  const cats = categories
    .map((c) => ({ type: 'category', slug: c.slug, name: c.name, categorySlug: c.slug, rank: score(c.name) }))
    .filter((c) => c.rank !== null && c.rank <= 2)
    .map((c) => ({ ...c, rank: c.rank + 0.5 }))
  return [...services, ...cats].sort((a, b) => a.rank - b.rank).slice(0, limit)
}
