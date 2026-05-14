import { useEffect, useMemo, useState } from 'react'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'

const initialProductForm = { name: '', description: '', price: '' }
const initialInvoiceDraft = {
  customer: '',
  paid: '',
  productQuery: '',
  quantity: '1',
  selectedProductId: '',
  lineItems: [],
}

function getPageFromHash() {
  return window.location.hash === '#/invoices/new' ? 'create-invoice' : 'dashboard'
}

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

function formatDate(value) {
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --ink: #0f1117;
    --ink-2: #3d4151;
    --ink-3: #6b7280;
    --ink-4: #9ca3af;
    --surface: #ffffff;
    --surface-2: #f8f9fc;
    --surface-3: #f1f3f8;
    --border: #e5e8ef;
    --border-2: #d1d5de;
    --accent: #1a56db;
    --accent-light: #eff3ff;
    --accent-text: #1e40af;
    --success: #059669;
    --success-light: #ecfdf5;
    --danger: #dc2626;
    --danger-light: #fef2f2;
    --warning: #d97706;
    --warning-light: #fffbeb;
    --radius: 10px;
    --radius-sm: 6px;
    --radius-lg: 16px;
    --shadow: 0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.04);
    --shadow-md: 0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04);
    --font: 'DM Sans', system-ui, sans-serif;
    --mono: 'DM Mono', monospace;
  }

  body { font-family: var(--font); background: var(--surface-2); color: var(--ink); line-height: 1.5; }

  .shell { min-height: 100vh; display: flex; flex-direction: column; }

  /* ── Header ── */
  .header {
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    padding: 0 2rem;
    position: sticky; top: 0; z-index: 100;
    display: flex; align-items: center; gap: 2rem; height: 56px;
  }
  .logo { font-weight: 600; font-size: 15px; color: var(--ink); letter-spacing: -0.3px; display: flex; align-items: center; gap: 8px; }
  .logo-icon { width: 28px; height: 28px; background: var(--accent); border-radius: 7px; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 13px; font-weight: 700; }
  .nav { display: flex; gap: 2px; flex: 1; }
  .nav-btn { padding: 6px 14px; border-radius: var(--radius-sm); border: none; background: none; cursor: pointer; font-family: var(--font); font-size: 14px; color: var(--ink-3); font-weight: 500; transition: all 0.15s; }
  .nav-btn:hover { background: var(--surface-3); color: var(--ink); }
  .nav-btn.active { background: var(--accent-light); color: var(--accent-text); }

  /* ── Summary strip ── */
  .summary-strip { background: var(--surface); border-bottom: 1px solid var(--border); padding: 1rem 2rem; display: flex; gap: 2rem; }
  .metric { display: flex; flex-direction: column; gap: 2px; }
  .metric-label { font-size: 11px; font-weight: 500; color: var(--ink-4); text-transform: uppercase; letter-spacing: 0.6px; }
  .metric-value { font-size: 20px; font-weight: 600; color: var(--ink); letter-spacing: -0.5px; font-family: var(--mono); }
  .metric-sep { width: 1px; background: var(--border); align-self: stretch; }

  /* ── Banners ── */
  .banners { padding: 0.75rem 2rem 0; display: flex; flex-direction: column; gap: 8px; }
  .banner { padding: 10px 14px; border-radius: var(--radius); font-size: 13.5px; font-weight: 500; display: flex; align-items: center; gap: 8px; }
  .banner-info { background: var(--accent-light); color: var(--accent-text); border: 1px solid #c7d7f9; }
  .banner-success { background: var(--success-light); color: var(--success); border: 1px solid #a7f3d0; }
  .banner-error { background: var(--danger-light); color: var(--danger); border: 1px solid #fecaca; }
  .banner-dismiss { margin-left: auto; background: none; border: none; cursor: pointer; color: inherit; opacity: 0.6; font-size: 16px; line-height: 1; padding: 0 2px; }

  /* ── Main layouts ── */
  .workspace { padding: 1.5rem 2rem; flex: 1; }
  .dashboard-grid { display: grid; grid-template-columns: 380px 1fr; gap: 1.5rem; align-items: start; }
  .left-col { display: flex; flex-direction: column; gap: 1.5rem; }

  /* ── Cards / Panels ── */
  .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow); overflow: hidden; }
  .card-header { padding: 1rem 1.25rem; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
  .card-title { font-size: 13px; font-weight: 600; color: var(--ink); letter-spacing: -0.1px; }
  .card-subtitle { font-size: 11px; color: var(--ink-4); margin-top: 1px; }
  .card-body { padding: 1rem 1.25rem; }

  /* ── Form elements ── */
  input[type=text], input[type=number], input[type=search], textarea, select {
    width: 100%; padding: 8px 10px; border: 1px solid var(--border-2); border-radius: var(--radius-sm);
    font-family: var(--font); font-size: 13.5px; color: var(--ink); background: var(--surface);
    outline: none; transition: border-color 0.15s, box-shadow 0.15s;
  }
  input:focus, textarea:focus, select:focus {
    border-color: var(--accent); box-shadow: 0 0 0 3px rgba(26,86,219,0.12);
  }
  textarea { resize: vertical; }
  label { font-size: 12px; font-weight: 500; color: var(--ink-3); display: block; margin-bottom: 4px; }
  .form-row { display: flex; gap: 8px; }
  .form-group { display: flex; flex-direction: column; gap: 4px; flex: 1; }

  /* ── Buttons ── */
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 8px 16px; border-radius: var(--radius-sm); font-family: var(--font); font-size: 13.5px; font-weight: 500; cursor: pointer; border: none; transition: all 0.15s; white-space: nowrap; }
  .btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-primary { background: var(--accent); color: #fff; }
  .btn-primary:hover:not(:disabled) { background: #1648c2; }
  .btn-danger { background: var(--danger-light); color: var(--danger); border: 1px solid #fecaca; }
  .btn-danger:hover:not(:disabled) { background: #fee2e2; }
  .btn-ghost { background: none; color: var(--ink-3); border: 1px solid var(--border-2); }
  .btn-ghost:hover:not(:disabled) { background: var(--surface-3); color: var(--ink); }
  .btn-success { background: var(--success); color: #fff; }
  .btn-success:hover:not(:disabled) { background: #047857; }
  .btn-sm { padding: 5px 10px; font-size: 12.5px; border-radius: 5px; }
  .btn-lg { padding: 10px 20px; font-size: 14.5px; }
  .btn-full { width: 100%; }

  /* ── Tables ── */
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { padding: 8px 10px; text-align: left; font-size: 11px; font-weight: 600; color: var(--ink-4); text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid var(--border); white-space: nowrap; }
  td { padding: 9px 10px; border-bottom: 1px solid var(--border); color: var(--ink-2); vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  tbody tr:hover { background: var(--surface-3); }
  .selected-row { background: var(--accent-light) !important; }
  .selected-row td { color: var(--accent-text); }

  /* ── Product catalog ── */
  .search-input { position: relative; }
  .search-input input { padding-left: 32px; }
  .search-icon { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--ink-4); font-size: 14px; pointer-events: none; }
  .product-form { display: flex; flex-direction: column; gap: 8px; padding: 1rem 1.25rem; border-bottom: 1px solid var(--border); background: var(--surface-2); }

  /* ── Invoice list ── */
  .invoice-layout { display: flex; gap: 0; }
  .invoice-list { width: 220px; flex-shrink: 0; border-right: 1px solid var(--border); overflow-y: auto; max-height: 480px; }
  .invoice-item { padding: 10px 12px; border-bottom: 1px solid var(--border); cursor: pointer; transition: background 0.1s; }
  .invoice-item:hover { background: var(--surface-3); }
  .invoice-item.selected { background: var(--accent-light); border-right: 2px solid var(--accent); }
  .invoice-item:last-child { border-bottom: none; }
  .invoice-item .customer { font-weight: 600; font-size: 13px; color: var(--ink); margin-bottom: 2px; }
  .invoice-item .meta { font-size: 11.5px; color: var(--ink-4); }
  .invoice-item .amount { font-family: var(--mono); font-size: 12px; font-weight: 500; color: var(--ink-2); margin-top: 2px; }
  .invoice-detail { flex: 1; padding: 1rem 1.25rem; overflow-y: auto; max-height: 480px; }
  .detail-title { font-size: 15px; font-weight: 600; color: var(--ink); margin-bottom: 2px; }
  .detail-meta { font-size: 12px; color: var(--ink-4); margin-bottom: 1rem; }
  .detail-amount { font-family: var(--mono); font-size: 22px; font-weight: 600; color: var(--ink); margin-bottom: 1rem; }

  /* ── Create Invoice page ── */
  .invoice-page-grid { display: grid; grid-template-columns: 1fr 360px; gap: 1.5rem; align-items: start; }
  .meta-row { display: flex; gap: 12px; flex-wrap: wrap; }
  .meta-pill { background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius); padding: 10px 14px; display: flex; flex-direction: column; gap: 2px; min-width: 110px; }
  .meta-pill label { margin-bottom: 0; }
  .meta-pill input { border: none; background: none; padding: 0; font-size: 15px; font-weight: 600; font-family: var(--mono); color: var(--ink); outline: none; }
  .meta-pill.highlight { background: var(--accent-light); border-color: #c7d7f9; }
  .meta-pill.positive { background: var(--success-light); border-color: #a7f3d0; }
  .meta-pill.negative { background: var(--danger-light); border-color: #fecaca; }
  .meta-pill-value { font-size: 15px; font-weight: 600; font-family: var(--mono); color: var(--ink); }

  .lookup-toolbar { display: flex; gap: 8px; padding: 0.75rem 1.25rem; background: var(--surface-2); border-bottom: 1px solid var(--border); }
  .lookup-toolbar input[type=search] { flex: 1; }
  .lookup-toolbar input[type=number] { width: 80px; }

  .line-items-empty { padding: 2rem; text-align: center; color: var(--ink-4); font-size: 13px; }
  .line-items-empty .icon { font-size: 28px; margin-bottom: 8px; opacity: 0.4; }

  .sidebar-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: var(--shadow-md); padding: 1.25rem; display: flex; flex-direction: column; gap: 12px; position: sticky; top: 72px; }
  .total-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-top: 1px solid var(--border); }
  .total-row.grand { border-top: 2px solid var(--border-2); padding-top: 12px; }
  .total-label { font-size: 13px; color: var(--ink-3); }
  .total-value { font-family: var(--mono); font-size: 14px; font-weight: 600; color: var(--ink); }
  .total-row.grand .total-value { font-size: 18px; color: var(--ink); }
  .balance-positive .total-value { color: var(--success); }
  .balance-negative .total-value { color: var(--danger); }

  .submit-hint { font-size: 11.5px; color: var(--ink-4); text-align: center; }
  .submit-hint span { color: var(--danger); }

  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  .badge-count { background: var(--accent); color: #fff; }

  .empty-state { padding: 2rem; text-align: center; color: var(--ink-4); font-size: 13px; }

  input[type=number] { font-family: var(--mono); }
  .mono { font-family: var(--mono); }

  .qty-input { width: 70px !important; text-align: center; padding: 5px 6px !important; font-size: 13px !important; }

  @media (max-width: 900px) {
    .dashboard-grid, .invoice-page-grid { grid-template-columns: 1fr; }
    .invoice-layout { flex-direction: column; }
    .invoice-list { width: 100%; max-height: 200px; border-right: none; border-bottom: 1px solid var(--border); }
  }
`

export default function App() {
  const [page, setPage] = useState(getPageFromHash())
  const [summary, setSummary] = useState({ product_count: 0, invoice_count: 0, revenue: 0 })
  const [products, setProducts] = useState([])
  const [invoices, setInvoices] = useState([])
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [productQuery, setProductQuery] = useState('')
  const [invoiceQuery, setInvoiceQuery] = useState('')
  const [productForm, setProductForm] = useState(initialProductForm)
  const [invoiceDraft, setInvoiceDraft] = useState(initialInvoiceDraft)
  const [loading, setLoading] = useState(true)
  const [submittingProduct, setSubmittingProduct] = useState(false)
  const [submittingInvoice, setSubmittingInvoice] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    function onHashChange() {
      setPage(getPageFromHash())
      setError('')
      setSuccess('')
    }
    window.addEventListener('hashchange', onHashChange)
    loadAppData()
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const filteredLookupProducts = useMemo(() => {
    const q = invoiceDraft.productQuery.trim().toLowerCase()
    return q ? products.filter(p => `${p.name} ${p.description}`.toLowerCase().includes(q)) : products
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

  const paidAmount = Number(invoiceDraft.paid || 0)
  const balance = paidAmount - invoiceTotal

  // Validation state for the create invoice button
  const hasCustomer = invoiceDraft.customer.trim().length > 0
  const hasItems = invoiceDraft.lineItems.length > 0
  const canSubmit = hasCustomer && hasItems && !submittingInvoice

  function getSubmitHint() {
    if (!hasCustomer && !hasItems) return 'Enter a customer name and add products to continue'
    if (!hasCustomer) return 'Enter a customer name to continue'
    if (!hasItems) return 'Add at least one product to continue'
    return null
  }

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

  async function loadAppData() {
    setLoading(true); setError('')
    try {
      const [s, p, inv] = await Promise.all([api('/summary/'), api('/products/'), api('/invoices/')])
      setSummary(s); setProducts(p); setInvoices(inv)
      setSelectedInvoice(inv[0] ?? null)
      setInvoiceDraft(c => ({ ...c, selectedProductId: c.selectedProductId || String(p[0]?.id ?? '') }))
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }

  async function refreshProducts(q = productQuery) {
    const s = q ? `?search=${encodeURIComponent(q)}` : ''
    const data = await api(`/products/${s}`)
    setProducts(data)
    setInvoiceDraft(c => {
      const ok = data.some(p => p.id === Number(c.selectedProductId))
      return { ...c, selectedProductId: ok ? c.selectedProductId : String(data[0]?.id ?? '') }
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

  function handleLookupQueryChange(e) {
    const v = e.target.value
    setInvoiceDraft(c => {
      const matches = products.filter(p => `${p.name} ${p.description}`.toLowerCase().includes(v.toLowerCase()))
      return { ...c, productQuery: v, selectedProductId: String(matches[0]?.id ?? '') }
    })
  }

  function addLineItem(e) {
    e?.preventDefault()
    const product = selectedLookupProduct
    if (!product) { flash('error', 'Select a product first.'); return }
    const qty = Number(invoiceDraft.quantity || 0)
    if (!qty || qty < 1) { flash('error', 'Quantity must be at least 1.'); return }
    setError(''); setSuccess('')
    setInvoiceDraft(c => {
      const existing = c.lineItems.find(i => i.product_id === product.id)
      const lineItems = existing
        ? c.lineItems.map(i => i.product_id === product.id ? { ...i, quantity: i.quantity + qty } : i)
        : [...c.lineItems, { product_id: product.id, product_name: product.name, description: product.description, unit_price: product.price, quantity: qty }]
      return { ...c, productQuery: '', quantity: '1', selectedProductId: String(products[0]?.id ?? product.id), lineItems }
    })
  }

  function updateLineItemQty(productId, qty) {
    const n = Number(qty)
    setInvoiceDraft(c => ({ ...c, lineItems: c.lineItems.map(i => i.product_id === productId ? { ...i, quantity: n > 0 ? n : 1 } : i) }))
  }

  function removeLineItem(productId) {
    setInvoiceDraft(c => ({ ...c, lineItems: c.lineItems.filter(i => i.product_id !== productId) }))
  }

  function resetDraft() {
    setInvoiceDraft({ ...initialInvoiceDraft, selectedProductId: String(products[0]?.id ?? '') })
  }

  async function handleCreateInvoice(e) {
    e.preventDefault()
    if (!canSubmit) return
    setSubmittingInvoice(true); setError(''); setSuccess('')
    try {
      await api('/invoices/', {
        method: 'POST',
        body: JSON.stringify({ customer: invoiceDraft.customer, line_items: invoiceDraft.lineItems.map(i => ({ product_id: i.product_id, quantity: i.quantity })) }),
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

  const hint = getSubmitHint()

  return (
    <>
      <style>{styles}</style>
      <div className="shell">
        {/* Header */}
        <header className="header">
          <div className="logo">
            <div className="logo-icon">P</div>
            PyInventory
          </div>
          <nav className="nav">
            <button className={`nav-btn ${page === 'dashboard' ? 'active' : ''}`} onClick={() => navigate('dashboard')}>Dashboard</button>
            <button className={`nav-btn ${page === 'create-invoice' ? 'active' : ''}`} onClick={() => navigate('create-invoice')}>
              Create Invoice
              {invoiceDraft.lineItems.length > 0 && <span className="badge badge-count" style={{marginLeft: 6}}>{invoiceDraft.lineItems.length}</span>}
            </button>
          </nav>
        </header>

        {/* Summary strip */}
        <div className="summary-strip">
          <div className="metric">
            <span className="metric-label">Products</span>
            <span className="metric-value">{summary.product_count}</span>
          </div>
          <div className="metric-sep"/>
          <div className="metric">
            <span className="metric-label">Invoices</span>
            <span className="metric-value">{summary.invoice_count}</span>
          </div>
          <div className="metric-sep"/>
          <div className="metric">
            <span className="metric-label">Revenue</span>
            <span className="metric-value">{formatCurrency(summary.revenue)}</span>
          </div>
        </div>

        {/* Banners */}
        {(error || success || loading) && (
          <div className="banners">
            {loading && <div className="banner banner-info">⟳ Loading workspace…</div>}
            {error && <div className="banner banner-error">⚠ {error}<button className="banner-dismiss" onClick={() => setError('')}>×</button></div>}
            {success && <div className="banner banner-success">✓ {success}<button className="banner-dismiss" onClick={() => setSuccess('')}>×</button></div>}
          </div>
        )}

        {/* ── Dashboard ── */}
        {!loading && page === 'dashboard' && (
          <main className="workspace">
            <div className="dashboard-grid">
              {/* Left col */}
              <div className="left-col">
                {/* Product catalog */}
                <div className="card">
                  <div className="card-header">
                    <div>
                      <div className="card-title">Product Catalog</div>
                      <div className="card-subtitle">{products.length} items</div>
                    </div>
                    <div className="search-input" style={{width: 160}}>
                      <span className="search-icon">⌕</span>
                      <input type="search" placeholder="Search…" value={productQuery} onChange={handleProductSearch} style={{width: '100%'}} />
                    </div>
                  </div>

                  <form className="product-form" onSubmit={handleCreateProduct}>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Name</label>
                        <input name="name" placeholder="Product name" value={productForm.name} onChange={e => setProductForm(f => ({...f, name: e.target.value}))} required />
                      </div>
                      <div className="form-group" style={{width: 100, flex: 'none'}}>
                        <label>Price (₹)</label>
                        <input name="price" type="number" min="0" step="0.01" placeholder="0.00" value={productForm.price} onChange={e => setProductForm(f => ({...f, price: e.target.value}))} required />
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Description</label>
                      <textarea name="description" placeholder="Brief description…" value={productForm.description} rows={2} onChange={e => setProductForm(f => ({...f, description: e.target.value}))} required />
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={submittingProduct}>
                      {submittingProduct ? 'Saving…' : '+ Add Product'}
                    </button>
                  </form>

                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Name</th><th>Description</th><th>Price</th><th></th></tr></thead>
                      <tbody>
                        {products.length === 0 && <tr><td colSpan={4} className="empty-state">No products yet.</td></tr>}
                        {products.map(p => (
                          <tr key={p.id}>
                            <td style={{fontWeight: 500, color: 'var(--ink)'}}>{p.name}</td>
                            <td style={{color: 'var(--ink-4)', fontSize: 12}}>{p.description}</td>
                            <td className="mono" style={{color: 'var(--ink)'}}>{formatCurrency(p.price)}</td>
                            <td><button className="btn btn-danger btn-sm" onClick={() => handleDeleteProduct(p.id)}>Delete</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Right col – Invoices */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">Invoice History</div>
                    <div className="card-subtitle">{invoices.length} invoices</div>
                  </div>
                  <div style={{display:'flex',gap:8,alignItems:'center'}}>
                    <div className="search-input" style={{width: 160}}>
                      <span className="search-icon">⌕</span>
                      <input type="search" placeholder="Search customer…" value={invoiceQuery} onChange={handleInvoiceSearch} style={{width: '100%'}} />
                    </div>
                    <button className="btn btn-primary btn-sm" onClick={() => navigate('create-invoice')}>+ New</button>
                  </div>
                </div>

                {invoices.length === 0 ? (
                  <div className="empty-state" style={{padding: '3rem'}}>No invoices yet. <button className="btn btn-ghost btn-sm" style={{marginLeft: 6}} onClick={() => navigate('create-invoice')}>Create one</button></div>
                ) : (
                  <div className="invoice-layout">
                    <div className="invoice-list">
                      {invoices.map(inv => (
                        <div key={inv.id} className={`invoice-item ${selectedInvoice?.id === inv.id ? 'selected' : ''}`} onClick={() => setSelectedInvoice(inv)}>
                          <div className="customer">{inv.customer}</div>
                          <div className="meta">#{inv.id} · {formatDate(inv.date)}</div>
                          <div className="amount">{formatCurrency(inv.amount)}</div>
                        </div>
                      ))}
                    </div>
                    <div className="invoice-detail">
                      {selectedInvoice ? (
                        <>
                          <div className="detail-title">{selectedInvoice.customer}</div>
                          <div className="detail-meta">Invoice #{selectedInvoice.id} · {formatDate(selectedInvoice.date)}</div>
                          <div className="detail-amount">{formatCurrency(selectedInvoice.amount)}</div>
                          <div className="table-wrap">
                            <table>
                              <thead><tr><th>Product</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead>
                              <tbody>
                                {selectedInvoice.items?.map(item => (
                                  <tr key={item.id}>
                                    <td>
                                      <div style={{fontWeight: 500, color: 'var(--ink)'}}>{item.product_name}</div>
                                      <div style={{fontSize: 11, color: 'var(--ink-4)'}}>{item.description}</div>
                                    </td>
                                    <td className="mono">{item.quantity}</td>
                                    <td className="mono">{formatCurrency(item.unit_price)}</td>
                                    <td className="mono" style={{fontWeight: 600}}>{formatCurrency(item.total)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      ) : <div className="empty-state">Select an invoice to view details</div>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </main>
        )}

        {/* ── Create Invoice ── */}
        {!loading && page === 'create-invoice' && (
          <main className="workspace">
            <div className="invoice-page-grid">
              {/* Left: main form */}
              <div style={{display:'flex',flexDirection:'column',gap:'1.25rem'}}>
                {/* Meta row */}
                <div className="card">
                  <div className="card-body">
                    <div className="meta-row">
                      <div className="meta-pill" style={{flex: 2}}>
                        <label>Customer Name</label>
                        <input
                          type="text"
                          placeholder="Enter customer…"
                          value={invoiceDraft.customer}
                          onChange={e => setInvoiceDraft(c => ({...c, customer: e.target.value}))}
                          style={{border:'none',background:'none',padding:0,fontSize:15,fontWeight:600,color:'var(--ink)',fontFamily:'var(--font)'}}
                        />
                      </div>
                      <div className="meta-pill">
                        <label>Date</label>
                        <span className="meta-pill-value">{new Date().toLocaleDateString('en-IN', {day:'numeric',month:'short',year:'numeric'})}</span>
                      </div>
                      <div className="meta-pill highlight">
                        <label>Net Total</label>
                        <span className="meta-pill-value mono">{formatCurrency(invoiceTotal)}</span>
                      </div>
                      <div className="meta-pill">
                        <label>Paid (₹)</label>
                        <input
                          type="number" min="0" step="0.01" placeholder="0"
                          value={invoiceDraft.paid}
                          onChange={e => setInvoiceDraft(c => ({...c, paid: e.target.value}))}
                          style={{border:'none',background:'none',padding:0,fontSize:15,fontWeight:600,fontFamily:'var(--mono)',color:'var(--ink)',outline:'none',width:'100%'}}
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
                      <div className="card-subtitle">Select a product and set quantity, then click Add Item</div>
                    </div>
                  </div>
                  <div className="lookup-toolbar">
                    <input type="search" placeholder="Search products…" value={invoiceDraft.productQuery} onChange={handleLookupQueryChange} />
                    <input type="number" min="1" value={invoiceDraft.quantity} onChange={e => setInvoiceDraft(c => ({...c, quantity: e.target.value}))} style={{width:80}} />
                    <button className="btn btn-primary" onClick={addLineItem}>+ Add Item</button>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>ID</th><th>Product</th><th>Description</th><th>Price</th></tr></thead>
                      <tbody>
                        {filteredLookupProducts.length === 0 && <tr><td colSpan={4} className="empty-state">No products match.</td></tr>}
                        {filteredLookupProducts.map(p => (
                          <tr
                            key={p.id}
                            className={selectedLookupProduct?.id === p.id ? 'selected-row' : ''}
                            onClick={() => setInvoiceDraft(c => ({...c, selectedProductId: String(p.id)}))}
                            style={{cursor:'pointer'}}
                          >
                            <td className="mono" style={{color:'var(--ink-4)',fontSize:12}}>{p.id}</td>
                            <td style={{fontWeight: 500, color: 'var(--ink)'}}>{p.name}</td>
                            <td style={{color:'var(--ink-4)',fontSize:12}}>{p.description}</td>
                            <td className="mono" style={{fontWeight:600}}>{formatCurrency(p.price)}</td>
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
                        {invoiceDraft.lineItems.length > 0 && <span className="badge badge-count" style={{marginLeft:8}}>{invoiceDraft.lineItems.length}</span>}
                      </div>
                    </div>
                    {invoiceDraft.lineItems.length > 0 && (
                      <button className="btn btn-ghost btn-sm" onClick={resetDraft}>Clear all</button>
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
                        <thead><tr><th>#</th><th>Product</th><th>Qty</th><th>Unit Price</th><th>Total</th><th></th></tr></thead>
                        <tbody>
                          {invoiceDraft.lineItems.map((item, idx) => (
                            <tr key={item.product_id}>
                              <td className="mono" style={{color:'var(--ink-4)',fontSize:12}}>{idx + 1}</td>
                              <td>
                                <div style={{fontWeight: 500, color: 'var(--ink)'}}>{item.product_name}</div>
                                <div style={{fontSize: 11, color: 'var(--ink-4)'}}>{item.description}</div>
                              </td>
                              <td>
                                <input
                                  type="number" min="1" value={item.quantity}
                                  className="qty-input"
                                  onChange={e => updateLineItemQty(item.product_id, e.target.value)}
                                />
                              </td>
                              <td className="mono">{formatCurrency(item.unit_price)}</td>
                              <td className="mono" style={{fontWeight:600}}>{formatCurrency(item.unit_price * item.quantity)}</td>
                              <td><button className="btn btn-danger btn-sm" onClick={() => removeLineItem(item.product_id)}>×</button></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: sidebar summary + submit */}
              <div className="sidebar-card">
                <div style={{fontWeight: 600, fontSize: 14, color: 'var(--ink)'}}>Invoice Summary</div>

                <div>
                  {invoiceDraft.lineItems.map(item => (
                    <div key={item.product_id} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:'0.5px solid var(--border)',fontSize:13}}>
                      <span style={{color:'var(--ink-2)'}}>{item.product_name} × {item.quantity}</span>
                      <span className="mono" style={{color:'var(--ink)'}}>{formatCurrency(item.unit_price * item.quantity)}</span>
                    </div>
                  ))}
                  {invoiceDraft.lineItems.length === 0 && (
                    <div style={{fontSize:12,color:'var(--ink-4)',textAlign:'center',padding:'1rem 0'}}>No items added</div>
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
                    <span className="total-value">{formatCurrency(Math.abs(balance))} {balance >= 0 ? '↑' : '↓'}</span>
                  </div>
                </div>

                <button
                  className="btn btn-success btn-lg btn-full"
                  onClick={handleCreateInvoice}
                  disabled={!canSubmit}
                >
                  {submittingInvoice ? 'Creating…' : 'Create Invoice'}
                </button>

                {hint && (
                  <div className="submit-hint">
                    <span>⚠</span> {hint}
                  </div>
                )}

                <button className="btn btn-ghost btn-full" onClick={resetDraft}>Clear Draft</button>
              </div>
            </div>
          </main>
        )}
      </div>
    </>
  )
}