// Only allow redirects to pages inside this site (prevents ?next=https://evil.example).
export function safeRedirect(value, fallback = '/') {
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')) return value
  return fallback
}
