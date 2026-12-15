import { AlertCircle } from 'lucide-react'

export default function ErrorMessage({ error, onRetry }) {
  if (!error) return null
  const message = typeof error === 'string' ? error : error.message
  return (
    <div className="alert alert-error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="link-button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

// Field-level messages from the API ({ error: { details: { fields } } })
// eslint-disable-next-line react-refresh/only-export-components
export function fieldErrors(error) {
  return error?.data?.error?.details?.fields ?? {}
}
