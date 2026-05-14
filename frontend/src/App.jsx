// App.jsx – root shell; owns all shared state and API calls.
// Child components: CreateProduct, Invoice, CreateInvoice.
import { useEffect, useMemo, useState } from 'react'
import './App.css'
import CreateProduct from './CreateProduct'
import Invoice       from './Invoice'
import CreateInvoice from './CreateInvoice'
import { formatCurrency } from './utils'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'

const initialProductForm = { name: '', description: '', price: '' }
const initialInvoiceDraft = {
  customer: '',
  paid: '',
  productQuery: '',
  quantity: '1',
  selectedProductId: '',
  lineItems: [],
  _allProducts: [],   // shadow copy so CreateInvoice can filter without closure staleness
}

function getPageFromHash() {
  return window.location.hash === '#/invoices/new' ? 'create-invoice' : 'dashboard'
}

export default function App() {
  const [page, setPage]                   = useState(getPageFromHash)
  const [summary, setSummary]             = useState({ product_count: 0, invoice_count: 0, revenue: 0 })
  const [products, setProducts]           = useState([])
  const [invoices, setInvoices]           = useState([])
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [productQuery, setProductQuery]   = useState('')
  const [invoiceQuery, setInvoiceQuery]   = useState('')
  const [productForm, setProductForm]     = useState(initialProductForm)
  const [invoiceDraft, setInvoiceDraft]   = useState(initialInvoiceDraft)
  const [loading, setLoading]             = useState(true)
  const [submittingProduct, setSubmittingProduct] = useState(false)
  const [submittingInvoice, setSubmittingInvoice] = useState(false)
  const [error, setError]   = useState('')
  const [success, setSuccess] = useState('')

  // ── Bootstrap ─────────────────────────────────────────────────────────
  useEffect(() => {
    function onHashChange() {
      setPage(getPageFromHash())
      setError(''); setSuccess('')
    }
    window.addEventListener('hashchange', onHashChange)
    loadAppData()
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // ── Derived: product lookup inside the create-invoice page ─────────
  const filteredLookupProducts = useMemo(() => {
    const q = invoiceDraft.productQuery.trim().toLowerCase()
    return q
      ? products.filter(p => `${p.name} ${p.description}`.toLowerCase().includes(q))
      : products
  }, [invoiceDraft.productQuery, products])

  const selectedLookupProduct = useMemo(() => {
    if (invoiceDraft.selectedProductId)
      return filteredLookupProducts.find(p => p.id === Number(invoiceDraft.selectedProductId)) ?? null
    return filteredLookupProducts[0] ?? null
  }, [filteredLookupProducts, invoiceDraft.selectedProductId])

  const invoiceTotal = useMemo(
    () => invoiceDraft.lineItems.reduce((s, i) => s + i.unit_price * i.quantity, 0),
    [invoiceDraft.lineItems]
  )

  // const hasCustomer = invoiceDraft.customer.trim().length > 0
  const hasItems    = invoiceDraft.lineItems.length > 0
  const canSubmit   = hasItems && !submittingInvoice

  // ── API helpers ───────────────────────────────────────────────────────
  async function api(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    })
    if (!res.ok) {
      let msg = 'Request failed.'
      try { const d = await res.json(); msg = extractError(d) } catch { msg = res.statusText || msg }
      throw new Error(msg)
    }
    return res.status === 204 ? null : res.json()
  }

  function extractError(data) {
    if (typeof data === 'string') return data
    if (Array.isArray(data)) return data.join(', ')
    if (data?.detail) return data.detail
    for (const v of Object.values(data ?? {})) {
      if (Array.isArray(v) && v.length > 0) return v[0]
      if (typeof v === 'string') return v
    }
    return 'Request failed.'
  }

  function navigate(p) {
    window.location.hash = p === 'create-invoice' ? '#/invoices/new' : '#/'
  }

  function flash(type, msg) {
    if (type === 'success') { setSuccess(msg); setError('') }
    else { setError(msg); setSuccess('') }
  }

  // ── Data loading ──────────────────────────────────────────────────────
  async function loadAppData() {
    setLoading(true); setError('')
    try {
      const [s, p, inv] = await Promise.all([api('/summary/'), api('/products/'), api('/invoices/')])
      setSummary(s); setProducts(p); setInvoices(inv)
      setSelectedInvoice(inv[0] ?? null)
      setInvoiceDraft(c => ({
        ...c,
        selectedProductId: c.selectedProductId || String(p[0]?.id ?? ''),
        _allProducts: p,
      }))
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }

  async function refreshProducts(q = productQuery) {
    const s = q ? `?search=${encodeURIComponent(q)}` : ''
    const data = await api(`/products/${s}`)
    setProducts(data)
    setInvoiceDraft(c => {
      const ok = data.some(p => p.id === Number(c.selectedProductId))
      return { ...c, selectedProductId: ok ? c.selectedProductId : String(data[0]?.id ?? ''), _allProducts: data }
    })
    return data
  }

  async function refreshInvoices(q = invoiceQuery) {
    const s = q ? `?search=${encodeURIComponent(q)}` : ''
    const data = await api(`/invoices/${s}`)
    setInvoices(data)
    const cur = selectedInvoice ? data.find(inv => inv.id === selectedInvoice.id) : null
    setSelectedInvoice(cur ?? data[0] ?? null)
    return data
  }

  async function refreshSummary() {
    setSummary(await api('/summary/'))
  }

  // ── Event handlers ────────────────────────────────────────────────────
  async function handleProductSearch(e) {
    const v = e.target.value; setProductQuery(v)
    try { await refreshProducts(v) } catch (e) { setError(e.message) }
  }

  async function handleInvoiceSearch(e) {
    const v = e.target.value; setInvoiceQuery(v)
    try { await refreshInvoices(v) } catch (e) { setError(e.message) }
  }

  async function handleCreateProduct(e) {
    e.preventDefault(); setSubmittingProduct(true); setError(''); setSuccess('')
    try {
      await api('/products/', { method: 'POST', body: JSON.stringify({ ...productForm, price: Number(productForm.price) }) })
      setProductForm(initialProductForm)
      await Promise.all([refreshProducts(), refreshSummary()])
      flash('success', 'Product added successfully.')
    } catch (e) { flash('error', e.message) }
    finally { setSubmittingProduct(false) }
  }

  async function handleDeleteProduct(id) {
    setError(''); setSuccess('')
    try {
      await api(`/products/${id}/`, { method: 'DELETE' })
      setInvoiceDraft(c => ({ ...c, lineItems: c.lineItems.filter(i => i.product_id !== id) }))
      await Promise.all([refreshProducts(), refreshSummary()])
      flash('success', 'Product deleted.')
    } catch (e) { flash('error', e.message) }
  }

  function addLineItem(e) {
    e?.preventDefault?.()
    const product = selectedLookupProduct
    if (!product) { flash('error', 'Select a product first.'); return }
    const qty = Number(invoiceDraft.quantity || 0)
    if (!qty || qty < 1) { flash('error', 'Quantity must be at least 1.'); return }
    setError(''); setSuccess('')
    setInvoiceDraft(c => {
      const existing = c.lineItems.find(i => i.product_id === product.id)
      const lineItems = existing
        ? c.lineItems.map(i =>
            i.product_id === product.id ? { ...i, quantity: i.quantity + qty } : i
          )
        : [
            ...c.lineItems,
            {
              product_id:   product.id,
              product_name: product.name,
              description:  product.description,
              unit_price:   product.price,
              quantity:     qty,
            },
          ]
      return { ...c, productQuery: '', quantity: '1', selectedProductId: String(products[0]?.id ?? product.id), lineItems }
    })
  }

  function updateLineItemQty(productId, qty) {
    const n = Number(qty)
    setInvoiceDraft(c => ({
      ...c,
      lineItems: c.lineItems.map(i => i.product_id === productId ? { ...i, quantity: n > 0 ? n : 1 } : i),
    }))
  }

  function removeLineItem(productId) {
    setInvoiceDraft(c => ({ ...c, lineItems: c.lineItems.filter(i => i.product_id !== productId) }))
  }

  function resetDraft() {
    setInvoiceDraft({ ...initialInvoiceDraft, selectedProductId: String(products[0]?.id ?? ''), _allProducts: products })
  }

  async function handleCreateInvoice(e) {
    e?.preventDefault?.()
    if (!canSubmit) return
    setSubmittingInvoice(true); setError(''); setSuccess('')
    try {
      await api('/invoices/', {
        method: 'POST',
        body: JSON.stringify({
          customer:   invoiceDraft.customer,
          line_items: invoiceDraft.lineItems.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
        }),
      })
      resetDraft()
      const refreshed = await refreshInvoices()
      await refreshSummary()
      setSelectedInvoice(refreshed[0] ?? null)
      flash('success', 'Invoice created successfully.')
      navigate('dashboard')
    } catch (e) { flash('error', e.message) }
    finally { setSubmittingInvoice(false) }
  }

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="shell">
      {/* Header */}
      <header className="header">
        <div className="logo">
          <div className="logo-icon">P</div>
          PyInventory
        </div>
        <nav className="nav">
          <button
            className={`nav-btn ${page === 'dashboard' ? 'active' : ''}`}
            onClick={() => navigate('dashboard')}
          >
            Dashboard
          </button>
          <button
            className={`nav-btn ${page === 'create-invoice' ? 'active' : ''}`}
            onClick={() => navigate('create-invoice')}
          >
            Create Invoice
            {invoiceDraft.lineItems.length > 0 && (
              <span className="badge badge-count" style={{ marginLeft: 6 }}>
                {invoiceDraft.lineItems.length}
              </span>
            )}
          </button>
        </nav>
      </header>

      {/* Summary strip */}
      <div className="summary-strip">
        <div className="metric">
          <span className="metric-label">Products</span>
          <span className="metric-value">{summary.product_count}</span>
        </div>
        <div className="metric-sep" />
        <div className="metric">
          <span className="metric-label">Invoices</span>
          <span className="metric-value">{summary.invoice_count}</span>
        </div>
        <div className="metric-sep" />
        <div className="metric">
          <span className="metric-label">Revenue</span>
          <span className="metric-value">{formatCurrency(summary.revenue)}</span>
        </div>
      </div>

      {/* Banners */}
      {(error || success || loading) && (
        <div className="banners">
          {loading   && <div className="banner banner-info">⟳ Loading workspace…</div>}
          {error     && <div className="banner banner-error">⚠ {error}<button className="banner-dismiss" onClick={() => setError('')}>×</button></div>}
          {success   && <div className="banner banner-success">✓ {success}<button className="banner-dismiss" onClick={() => setSuccess('')}>×</button></div>}
        </div>
      )}

      {/* ── Dashboard ── */}
      {!loading && page === 'dashboard' && (
        <main className="workspace">
          <div className="dashboard-grid">
            <div className="left-col">
              <CreateProduct
                products={products}
                productQuery={productQuery}
                productForm={productForm}
                submittingProduct={submittingProduct}
                onSearch={handleProductSearch}
                onChange={(field, value) => setProductForm(f => ({ ...f, [field]: value }))}
                onSubmit={handleCreateProduct}
                onDelete={handleDeleteProduct}
              />
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Invoice History</div>
                  <div className="card-subtitle">{invoices.length} invoices</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <div className="search-input" style={{ width: 160 }}>
                    <span className="search-icon">⌕</span>
                    <input
                      type="search"
                      placeholder="Search customer…"
                      value={invoiceQuery}
                      onChange={handleInvoiceSearch}
                      style={{ width: '100%' }}
                    />
                  </div>
                  <button className="btn btn-primary btn-sm" onClick={() => navigate('create-invoice')}>+ New</button>
                </div>
              </div>
              <Invoice
                invoices={invoices}
                selectedInvoice={selectedInvoice}
                onSelect={setSelectedInvoice}
                onNew={() => navigate('create-invoice')}
              />
            </div>
          </div>
        </main>
      )}

      {/* ── Create Invoice ── */}
      {!loading && page === 'create-invoice' && (
        <main className="workspace">
          <CreateInvoice
            invoiceDraft={invoiceDraft}
            setInvoiceDraft={setInvoiceDraft}
            filteredLookupProducts={filteredLookupProducts}
            selectedLookupProduct={selectedLookupProduct}
            invoiceTotal={invoiceTotal}
            submittingInvoice={submittingInvoice}
            canSubmit={canSubmit}
            onAddItem={addLineItem}
            onUpdateQty={updateLineItemQty}
            onRemoveItem={removeLineItem}
            onReset={resetDraft}
            onSubmit={handleCreateInvoice}
          />
        </main>
      )}
    </div>
  )
}