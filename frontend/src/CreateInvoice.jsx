// CreateInvoice.jsx – create invoice page with keyboard shortcuts:
//
//  Search box  → Enter       : add selected product with qty 1 (if qty field is 1)
//  Search box  → ArrowRight  : move focus to qty input
//  Anywhere    → Escape      : move focus to the Paid field
//  Paid field  → Enter       : submit the invoice
//
import { useRef, useCallback } from 'react'
import { formatCurrency } from './utils'

export default function CreateInvoice({
  invoiceDraft,
  setInvoiceDraft,
  filteredLookupProducts,
  selectedLookupProduct,
  invoiceTotal,
  submittingInvoice,
  canSubmit,
  onAddItem,
  onUpdateQty,
  onRemoveItem,
  onReset,
  onSubmit,
}) {
  const searchRef = useRef(null)
  const qtyRef    = useRef(null)
  const paidRef   = useRef(null)

  const paidAmount = Number(invoiceDraft.paid || 0)
  const balance    = paidAmount - invoiceTotal

  // ── Hint beneath submit button ───────────────────────────────────────────
  function getSubmitHint() {
    // const hasCustomer = invoiceDraft.customer.trim().length > 0
    const hasItems    = invoiceDraft.lineItems.length > 0
    // if (!hasCustomer && !hasItems) return 'Enter a customer name and add products to continue'
    // if (!hasCustomer) return 'Enter a customer name to continue'
    if (!hasItems)    return 'Add at least one product to continue'
    return null
  }

  // ── Keyboard handler for the product search input ─────────────────────
  const handleSearchKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        // Add with current qty (defaults to 1)
        onAddItem()
        // Return focus to search so the user can keep adding
        setTimeout(() => searchRef.current?.focus(), 0)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        qtyRef.current?.focus()
        qtyRef.current?.select()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        paidRef.current?.focus()
        paidRef.current?.select()
      }
    },
    [onAddItem]
  )

  // ── Keyboard handler for the qty input ────────────────────────────────
  const handleQtyKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        onAddItem()
        setTimeout(() => searchRef.current?.focus(), 0)
      } else if (e.key === 'Escape') {
        e.preventDefault()
        paidRef.current?.focus()
        paidRef.current?.select()
      }
    },
    [onAddItem]
  )

  // ── Keyboard handler for the Paid input ──────────────────────────────
  const handlePaidKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        if (canSubmit) onSubmit(e)
      } else if (e.key === 'Escape') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    },
    [canSubmit, onSubmit]
  )

  const hint = getSubmitHint()

  return (
    <div className="invoice-page-grid">
      {/* ── Left column ─────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

        {/* Meta row */}
        <div className="card">
          <div className="card-body">
            <div className="meta-row">
              <div className="meta-pill" style={{ flex: 2 }}>
                <label>Customer Name</label>
                <input
                  type="text"
                  placeholder="Enter customer…"
                  value={invoiceDraft.customer}
                  onChange={e => setInvoiceDraft(c => ({ ...c, customer: e.target.value }))}
                  style={{ border: 'none', background: 'none', padding: 0, fontSize: 15, fontWeight: 600, color: 'var(--ink)', fontFamily: 'var(--font)' }}
                />
              </div>
              <div className="meta-pill">
                <label>Date</label>
                <span className="meta-pill-value">
                  {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
              <div className="meta-pill highlight">
                <label>Net Total</label>
                <span className="meta-pill-value mono">{formatCurrency(invoiceTotal)}</span>
              </div>
              <div className="meta-pill">
                <label>Paid (₹)</label>
                <input
                  ref={paidRef}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  value={invoiceDraft.paid}
                  onChange={e => setInvoiceDraft(c => ({ ...c, paid: e.target.value }))}
                  onKeyDown={handlePaidKeyDown}
                  style={{ border: 'none', background: 'none', padding: 0, fontSize: 15, fontWeight: 600, fontFamily: 'var(--mono)', color: 'var(--ink)', outline: 'none', width: '100%' }}
                />
              </div>
              <div className={`meta-pill ${balance >= 0 ? 'positive' : 'negative'}`}>
                <label>Balance</label>
                <span className="meta-pill-value mono">{formatCurrency(balance)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Product lookup */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Product Lookup</div>
              <div className="card-subtitle">Select a product, set quantity, then press Enter or click Add Item</div>
            </div>
          </div>

          {/* Shortcut hint bar */}
          <div className="shortcut-hints">
            <span><kbd className="kbd">Enter</kbd> add with qty</span>
            <span><kbd className="kbd">→</kbd> focus qty</span>
            <span><kbd className="kbd">Esc</kbd> go to Paid</span>
            <span style={{ marginLeft: 'auto' }}><kbd className="kbd">Enter</kbd> on Paid → create invoice</span>
          </div>

          <div className="lookup-toolbar">
            <input
              ref={searchRef}
              type="search"
              placeholder="Search products…"
              value={invoiceDraft.productQuery}
              onChange={e => {
                const v = e.target.value
                setInvoiceDraft(c => {
                  const matches = (c._allProducts || []).filter(
                    p => `${p.name} ${p.description}`.toLowerCase().includes(v.toLowerCase())
                  )
                  return { ...c, productQuery: v, selectedProductId: String(matches[0]?.id ?? '') }
                })
              }}
              onKeyDown={handleSearchKeyDown}
              autoFocus
            />
            <input
              ref={qtyRef}
              type="number"
              min="1"
              value={invoiceDraft.quantity}
              onChange={e => setInvoiceDraft(c => ({ ...c, quantity: e.target.value }))}
              onKeyDown={handleQtyKeyDown}
              style={{ width: 80 }}
            />
            <button className="btn btn-primary" onClick={onAddItem}>+ Add Item</button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Product</th>
                  <th>Description</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {filteredLookupProducts.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty-state">No products match.</td>
                  </tr>
                )}
                {filteredLookupProducts.map(p => (
                  <tr
                    key={p.id}
                    className={selectedLookupProduct?.id === p.id ? 'selected-row' : ''}
                    onClick={() => setInvoiceDraft(c => ({ ...c, selectedProductId: String(p.id) }))}
                    style={{ cursor: 'pointer' }}
                  >
                    <td className="mono" style={{ color: 'var(--ink-4)', fontSize: 12 }}>{p.id}</td>
                    <td style={{ fontWeight: 500, color: 'var(--ink)' }}>{p.name}</td>
                    <td style={{ color: 'var(--ink-4)', fontSize: 12 }}>{p.description}</td>
                    <td className="mono" style={{ fontWeight: 600 }}>{formatCurrency(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Line items */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">
                Invoice Lines
                {invoiceDraft.lineItems.length > 0 && (
                  <span className="badge badge-count" style={{ marginLeft: 8 }}>
                    {invoiceDraft.lineItems.length}
                  </span>
                )}
              </div>
            </div>
            {invoiceDraft.lineItems.length > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={onReset}>Clear all</button>
            )}
          </div>

          {invoiceDraft.lineItems.length === 0 ? (
            <div className="line-items-empty">
              <div className="icon">📋</div>
              <div>No items added yet. Use the product lookup above.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceDraft.lineItems.map((item, idx) => (
                    <tr key={item.product_id}>
                      <td className="mono" style={{ color: 'var(--ink-4)', fontSize: 12 }}>{idx + 1}</td>
                      <td>
                        <div style={{ fontWeight: 500, color: 'var(--ink)' }}>{item.product_name}</div>
                        <div style={{ fontSize: 11, color: 'var(--ink-4)' }}>{item.description}</div>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          className="qty-input"
                          onChange={e => onUpdateQty(item.product_id, e.target.value)}
                        />
                      </td>
                      <td className="mono">{formatCurrency(item.unit_price)}</td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {formatCurrency(item.unit_price * item.quantity)}
                      </td>
                      <td>
                        <button className="btn btn-danger btn-sm" onClick={() => onRemoveItem(item.product_id)}>
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ── Right column: summary sidebar ───────────────────────────────── */}
      <div className="sidebar-card">
        <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>Invoice Summary</div>

        <div>
          {invoiceDraft.lineItems.map(item => (
            <div
              key={item.product_id}
              style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '0.5px solid var(--border)', fontSize: 13 }}
            >
              <span style={{ color: 'var(--ink-2)' }}>{item.product_name} × {item.quantity}</span>
              <span className="mono" style={{ color: 'var(--ink)' }}>{formatCurrency(item.unit_price * item.quantity)}</span>
            </div>
          ))}
          {invoiceDraft.lineItems.length === 0 && (
            <div style={{ fontSize: 12, color: 'var(--ink-4)', textAlign: 'center', padding: '1rem 0' }}>
              No items added
            </div>
          )}
        </div>

        <div>
          <div className="total-row grand">
            <span className="total-label">Net Total</span>
            <span className="total-value">{formatCurrency(invoiceTotal)}</span>
          </div>
          <div className="total-row">
            <span className="total-label">Paid</span>
            <span className="total-value">{formatCurrency(paidAmount)}</span>
          </div>
          <div className={`total-row ${balance >= 0 ? 'balance-positive' : 'balance-negative'}`}>
            <span className="total-label">Balance</span>
            <span className="total-value">
              {formatCurrency(Math.abs(balance))} {balance >= 0 ? '↑' : '↓'}
            </span>
          </div>
        </div>

        <button
          className="btn btn-success btn-lg btn-full"
          onClick={onSubmit}
          disabled={!canSubmit}
        >
          {submittingInvoice ? 'Creating…' : 'Create Invoice'}
        </button>

        {hint && (
          <div className="submit-hint">
            <span>⚠</span> {hint}
          </div>
        )}

        <button className="btn btn-ghost btn-full" onClick={onReset}>Clear Draft</button>

        {/* Keyboard shortcut reminder */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, fontSize: 11, color: 'var(--ink-4)', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontWeight: 600, color: 'var(--ink-3)', marginBottom: 2 }}>Keyboard shortcuts</div>
          <div><kbd className="kbd">Enter</kbd> in search → add item (qty 1)</div>
          <div><kbd className="kbd">→</kbd> in search → focus qty</div>
          <div><kbd className="kbd">Esc</kbd> → jump to Paid</div>
          <div><kbd className="kbd">Enter</kbd> in Paid → create invoice</div>
        </div>
      </div>
    </div>
  )
}