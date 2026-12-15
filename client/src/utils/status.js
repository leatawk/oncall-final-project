// Request status names shown to customers, shared by the list and the detail page.
export const REQUEST_STATUS = {
  open: 'Waiting for quotations',
  quoted: 'Quotations received',
  booked: 'Booked',
  cancelled: 'Cancelled',
  expired: 'Expired',
  draft: 'Draft',
}

// The booking says more than the request once there is one
export function requestStatusLabel(r) {
  const b = r.booking
  if (b?.status === 'completed') return b.review ? 'Completed and reviewed' : 'Completed: leave a review'
  if (b?.status === 'cancelled') return 'Booking cancelled'
  if (b) return 'Booked'
  return REQUEST_STATUS[r.status] ?? r.status
}
