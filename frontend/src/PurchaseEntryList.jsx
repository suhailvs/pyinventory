import { formatCurrency, formatDate } from './utils'

export default function PurchaseEntryList({ purchaseEntries, onNew }) {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">Purchase Entries</div>
          <div className="card-subtitle">{purchaseEntries.length} entries</div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={onNew}>+ New Purchase</button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Supplier</th>
              <th>Date</th>
              <th>Items</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {purchaseEntries.length === 0 && (
              <tr>
                <td colSpan={4} className="empty-state">No purchase entries yet.</td>
              </tr>
            )}
            {purchaseEntries.slice(0, 8).map(entry => (
              <tr key={entry.id}>
                <td style={{ fontWeight: 500, color: 'var(--ink)' }}>{entry.supplier}</td>
                <td className="mono">{formatDate(entry.date)}</td>
                <td className="mono">{entry.item_count}</td>
                <td className="mono" style={{ fontWeight: 600 }}>{formatCurrency(entry.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
