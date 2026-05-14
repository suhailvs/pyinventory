// Invoice.jsx – invoice list sidebar + detail panel for the dashboard
import { formatCurrency, formatDate } from './utils'
import Product from './Product'

export default function Invoice({ invoices, selectedInvoice, onSelect, onNew }) {
  if (invoices.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '3rem' }}>
        No invoices yet.{' '}
        <button className="btn btn-ghost btn-sm" style={{ marginLeft: 6 }} onClick={onNew}>
          Create one
        </button>
      </div>
    )
  }

  return (
    <div className="invoice-layout">
      {/* Left: list */}
      <div className="invoice-list">
        {invoices.map(inv => (
          <div
            key={inv.id}
            className={`invoice-item ${selectedInvoice?.id === inv.id ? 'selected' : ''}`}
            onClick={() => onSelect(inv)}
          >
            <div className="customer">{inv.customer}</div>
            <div className="meta">#{inv.id} · {formatDate(inv.date)}</div>
            <div className="amount">{formatCurrency(inv.amount)}</div>
          </div>
        ))}
      </div>

      {/* Right: detail */}
      <div className="invoice-detail">
        <Product invoice={selectedInvoice} />
      </div>
    </div>
  )
}