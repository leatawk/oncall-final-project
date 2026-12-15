// A business's uploaded logo, or its initials when it has none.
import { useState } from 'react'
import Avatar from './Avatar.jsx'

export default function BusinessLogo({ name, url, size = 'md' }) {
  const [broken, setBroken] = useState(false)
  if (!url || broken) return <Avatar name={name} size={size} />
  return <img src={url} alt="" className={`avatar avatar-${size} avatar-image`} loading="lazy" onError={() => setBroken(true)} />
}
