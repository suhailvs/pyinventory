// utils.js – shared formatting helpers
 
export function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}
 
export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
