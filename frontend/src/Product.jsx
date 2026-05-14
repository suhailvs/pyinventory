// Product.jsx – read-only invoice detail panel (right side of invoice list)
import { formatCurrency, formatDate } from './utils'

export default function Product({ invoice }) {
  if (!invoice) {
    return <div className="empty-state">Select an invoice to view details</div>
  }

  return (
    <>
      <div className="detail-title">{invoice.customer}</div>
      <div className="detail-meta">Invoice #{invoice.id} · {formatDate(invoice.date)}</div>
      <div className="detail-amount">{formatCurrency(invoice.amount)}</div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items?.map(item => (
              <tr key={item.id}>
                <td>
                  <div style={{ fontWeight: 500, color: 'var(--ink)' }}>{item.product_name}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-4)' }}>{item.description}</div>
                </td>
                <td className="mono">{item.quantity}</td>
                <td className="mono">{formatCurrency(item.unit_price)}</td>
                <td className="mono" style={{ fontWeight: 600 }}>{formatCurrency(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}