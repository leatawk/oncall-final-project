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

// One quiet icon per category; the name next to it does the explaining.
export default function CategoryIcon({ slug, size = 22, framed = true, small = false }) {
  const Icon = ICONS[slug] ?? Layers
  if (!framed) return <Icon size={size} aria-hidden="true" />
  return (
    <span className={`category-icon ${small ? 'category-icon-sm' : ''}`} aria-hidden="true">
      <Icon size={small ? 16 : size} strokeWidth={1.75} />
    </span>
  )
}
