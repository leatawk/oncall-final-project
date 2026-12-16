import { Home, Sparkles, PawPrint, HandHelping, Cpu, Truck, Car, Layers } from 'lucide-react'

const ICONS = {
  'home-services': Home,
  'beauty-care': Sparkles,
  'pet-services': PawPrint,
  'personal-assistance': HandHelping,
  'tech-electronics': Cpu,
  'moving-delivery': Truck,
  'car-services': Car,
}

// Each category keeps one tint wherever it appears: 0 blue, 1 teal, 2 lavender, 3 light blue
// eslint-disable-next-line react-refresh/only-export-components
export const CATEGORY_TONES = {
  'home-services': 0,
  'beauty-care': 2,
  'pet-services': 3,
  'personal-assistance': 1,
  'tech-electronics': 0,
  'moving-delivery': 1,
  'car-services': 2,
}

// One icon per category; the name next to it does the explaining.
export default function CategoryIcon({ slug, size = 22, framed = true, small = false }) {
  const Icon = ICONS[slug] ?? Layers
  if (!framed) return <Icon size={size} aria-hidden="true" />
  const tone = CATEGORY_TONES[slug] ?? 0
  return (
    <span className={`category-icon ${small ? 'category-icon-sm' : ''} ${tone ? `category-tone-${tone}` : ''}`} aria-hidden="true">
      <Icon size={small ? 16 : size} strokeWidth={1.75} />
    </span>
  )
}
