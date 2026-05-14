import { useMemo, useRef } from 'react'
import { formatCurrency } from './utils'

export default function CreatePurchaseEntry({
  purchaseDraft,
  setPurchaseDraft,
  lookupProducts,
  purchaseEntries,
  purchaseTotal,
  onSearchProducts,
  onAddItem,
  onRemoveItem,
  onSubmit,
  onReset,
  submittingPurchase,
}) {
  const searchRef = useRef(null)

  const filteredProducts = useMemo(() => {
    return lookupProducts
  }, [lookupProducts])

  const selectedProduct = useMemo(() => {
    if (purchaseDraft.selectedProductId) {
      return filteredProducts.find(p => p.id === Number(purchaseDraft.selectedProductId)) ?? null
    }
    return filteredProducts[0] ?? null
  }, [filteredProducts, purchaseDraft.selectedProductId])

  return (
    <div className="invoice-page-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="card">
          <div className="card-body">
            <div className="meta-row">
              <div className="meta-pill" style={{ flex: 2 }}>
                <label>Supplier</label>
                <input
                  type="text"
                  placeholder="Enter supplier…"
                  value={purchaseDraft.supplier}
                  onChange={e => setPurchaseDraft(c => ({ ...c, supplier: e.target.value }))}
                  style={{ border: 'none', background: 'none', padding: 0, fontSize: 15, fontWeight: 600, color: 'var(--ink)', fontFamily: 'var(--font)' }}
                />
              </div>
              <div className="meta-pill">
                <label>Date</label>
                <input
                  type="date"
                  value={purchaseDraft.date}
                  onChange={e => setPurchaseDraft(c => ({ ...c, date: e.target.value }))}
                />
              </div>
              <div className="meta-pill highlight">
                <label>Amount</label>
                <span className="meta-pill-value mono">{formatCurrency(purchaseTotal)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Purchase Items</div>
              <div className="card-subtitle">Add stock batches with expiry, HNS code, move price and quantity</div>
            </div>
          </div>

          <div className="lookup-toolbar" style={{ flexWrap: 'wrap', alignItems: 'end' }}>
            <div style={{ flex: '1 1 220px' }}>
              <label>Product</label>
              <input
                ref={searchRef}
                type="search"
                placeholder="Search products…"
                value={purchaseDraft.productQuery}
                onChange={e => onSearchProducts(e.target.value)}
              />
            </div>
            <div style={{ width: 160 }}>
              <label>Expiry</label>
              <input
                type="text"
                placeholder="2028-04-22"
                value={purchaseDraft.expiry}
                onChange={e => setPurchaseDraft(c => ({ ...c, expiry: e.target.value }))}
              />
            </div>
            <div style={{ width: 120 }}>
              <label>HNS Code</label>
              <input
                type="text"
                placeholder="8471"
                value={purchaseDraft.hns_code}
                onChange={e => setPurchaseDraft(c => ({ ...c, hns_code: e.target.value }))}
              />
            </div>
            <div style={{ width: 120 }}>
              <label>Price</label>
              <input
                type="number"
                min="0"
                value={purchaseDraft.price}
                onChange={e => setPurchaseDraft(c => ({ ...c, price: e.target.value }))}
              />
            </div>
            <div style={{ width: 100 }}>
              <label>Quantity</label>
              <input
                type="number"
                min="1"
                value={purchaseDraft.stock}
                onChange={e => setPurchaseDraft(c => ({ ...c, stock: e.target.value }))}
              />
            </div>
            <button className="btn btn-primary" onClick={() => {
              onAddItem(selectedProduct)
              setTimeout(() => searchRef.current?.focus(), 0)
            }}>
              + Add Batch
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Product</th>
                  <th>Description</th>
                  <th>Current Stock</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty-state">No products match.</td>
                  </tr>
                )}
                {filteredProducts.map(p => (
                  <tr
                    key={p.id}
                    className={selectedProduct?.id === p.id ? 'selected-row' : ''}
                    onClick={() => setPurchaseDraft(c => ({ ...c, selectedProductId: String(p.id) }))}
                    style={{ cursor: 'pointer' }}
                  >
                    <td className="mono">{p.id}</td>
                    <td style={{ fontWeight: 500, color: 'var(--ink)' }}>{p.name}</td>
                    <td style={{ color: 'var(--ink-4)', fontSize: 12 }}>{p.description}</td>
                    <td className="mono">{p.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Entry Lines</div>
              <div className="card-subtitle">{purchaseDraft.lineItems.length} batches ready</div>
            </div>
            {purchaseDraft.lineItems.length > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={onReset}>Clear all</button>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Expiry</th>
                  <th>HNS</th>
                  <th>Move Price</th>
                  <th>Stock</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {purchaseDraft.lineItems.length === 0 && (
                  <tr>
                    <td colSpan={7} className="empty-state">No purchase items added yet.</td>
                  </tr>
                )}
                {purchaseDraft.lineItems.map((item, idx) => (
                  <tr key={`${item.product_id}-${idx}`}>
                    <td>
                      <div style={{ fontWeight: 500, color: 'var(--ink)' }}>{item.product_name}</div>
                      <div style={{ fontSize: 11, color: 'var(--ink-4)' }}>{item.description}</div>
                    </td>
                    <td className="mono">{item.expiry || 'No expiry'}</td>
                    <td className="mono">{item.hns_code || '—'}</td>
                    <td className="mono">{formatCurrency(item.price)}</td>
                    <td className="mono">{item.stock}</td>
                    <td className="mono" style={{ fontWeight: 600 }}>{formatCurrency(item.price * item.stock)}</td>
                    <td>
                      <button className="btn btn-danger btn-sm" onClick={() => onRemoveItem(idx)}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="sidebar-card">
        <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>Purchase Summary</div>
        <div className="total-row">
          <span className="total-label">Supplier</span>
          <span className="total-value">{purchaseDraft.supplier || '—'}</span>
        </div>
        <div className="total-row">
          <span className="total-label">Date</span>
          <span className="total-value">{purchaseDraft.date || '—'}</span>
        </div>
        <div className="total-row">
          <span className="total-label">Batches</span>
          <span className="total-value">{purchaseDraft.lineItems.length}</span>
        </div>
        <div className="total-row grand">
          <span className="total-label">Amount</span>
          <span className="total-value">{formatCurrency(purchaseTotal)}</span>
        </div>
        <button
          className="btn btn-primary btn-full btn-lg"
          onClick={onSubmit}
          disabled={submittingPurchase || purchaseDraft.lineItems.length === 0 || !purchaseDraft.supplier.trim()}
        >
          {submittingPurchase ? 'Saving…' : 'Create Purchase Entry'}
        </button>

        <div style={{ marginTop: 8 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--ink)' }}>Recent Entries</div>
          <div className="table-wrap" style={{ marginTop: 8 }}>
            <table>
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Date</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {purchaseEntries.slice(0, 5).map(entry => (
                  <tr key={entry.id}>
                    <td>{entry.supplier}</td>
                    <td className="mono">{entry.date}</td>
                    <td className="mono">{formatCurrency(entry.amount)}</td>
                  </tr>
                ))}
                {purchaseEntries.length === 0 && (
                  <tr>
                    <td colSpan={3} className="empty-state">No purchase entries yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
