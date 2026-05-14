import { useEffect, useMemo, useState } from 'react'
import './App.css'
import CreateProduct from './CreateProduct'
import Invoice from './Invoice'
import CreateInvoice from './CreateInvoice'
import CreatePurchaseEntry from './CreatePurchaseEntry'
import PurchaseEntryList from './PurchaseEntryList'
import { formatCurrency } from './utils'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'

const initialProductForm = { name: '', description: '' }
const initialInvoiceDraft = {
  customer: '',
  paid: '',
  productQuery: '',
  quantity: '1',
  selectedProductId: '',
  lineItems: [],
}
const initialPurchaseDraft = {
  supplier: '',
  date: new Date().toISOString().slice(0, 10),
  productQuery: '',
  selectedProductId: '',
  expiry: '',
  hns_code: '',
  price: '',
  stock: '1',
  lineItems: [],
}

function getPageFromHash() {
  if (window.location.hash === '#/purchases/new') return 'create-purchase'
  if (window.location.hash === '#/invoices/new') return 'create-invoice'
  return 'dashboard'
}

export default function App() {
  const [page, setPage] = useState(getPageFromHash)
  const [summary, setSummary] = useState({ product_count: 0, purchase_entry_count: 0, invoice_count: 0, revenue: 0 })
  const [products, setProducts] = useState([])
  const [purchaseEntries, setPurchaseEntries] = useState([])
  const [invoices, setInvoices] = useState([])
  const [invoiceLookupProducts, setInvoiceLookupProducts] = useState([])
  const [purchaseLookupProducts, setPurchaseLookupProducts] = useState([])
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [productQuery, setProductQuery] = useState('')
  const [invoiceQuery, setInvoiceQuery] = useState('')
  const [productForm, setProductForm] = useState(initialProductForm)
  const [invoiceDraft, setInvoiceDraft] = useState(initialInvoiceDraft)
  const [purchaseDraft, setPurchaseDraft] = useState(initialPurchaseDraft)
  const [loading, setLoading] = useState(true)
  const [submittingProduct, setSubmittingProduct] = useState(false)
  const [submittingInvoice, setSubmittingInvoice] = useState(false)
  const [submittingPurchase, setSubmittingPurchase] = useState(false)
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

  useEffect(() => {
    if (page === 'create-invoice') {
      searchInvoiceProducts(invoiceDraft.productQuery)
    }
    if (page === 'create-purchase') {
      searchPurchaseProducts(purchaseDraft.productQuery)
    }
  }, [page])

  const selectedLookupProduct = useMemo(() => {
    if (invoiceDraft.selectedProductId) {
      return invoiceLookupProducts.find(p => p.id === Number(invoiceDraft.selectedProductId)) ?? null
    }
    return invoiceLookupProducts[0] ?? null
  }, [invoiceLookupProducts, invoiceDraft.selectedProductId])

  const invoiceTotal = useMemo(
    () => invoiceDraft.lineItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
    [invoiceDraft.lineItems]
  )

  const purchaseTotal = useMemo(
    () => purchaseDraft.lineItems.reduce((sum, item) => sum + item.price * item.stock, 0),
    [purchaseDraft.lineItems]
  )

  const hasItems = invoiceDraft.lineItems.length > 0
  const canSubmit = hasItems && !submittingInvoice

  async function api(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    })
    if (!res.ok) {
      let msg = 'Request failed.'
      try {
        const d = await res.json()
        msg = extractError(d)
      } catch {
        msg = res.statusText || msg
      }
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

  function navigate(nextPage) {
    window.location.hash =
      nextPage === 'create-invoice'
        ? '#/invoices/new'
        : nextPage === 'create-purchase'
          ? '#/purchases/new'
          : '#/'
  }

  function flash(type, msg) {
    if (type === 'success') {
      setSuccess(msg)
      setError('')
    } else {
      setError(msg)
      setSuccess('')
    }
  }

  async function loadAppData() {
    setLoading(true)
    setError('')
    try {
      const [s, p, pe, inv] = await Promise.all([
        api('/summary/'),
        api('/products/'),
        api('/purchase-entries/'),
        api('/invoices/'),
      ])
      setSummary(s)
      setProducts(p)
      setPurchaseEntries(pe)
      setInvoices(inv)
      setSelectedInvoice(inv[0] ?? null)
      setInvoiceDraft(c => ({
        ...c,
        selectedProductId: c.selectedProductId || String(p[0]?.id ?? ''),
      }))
      setPurchaseDraft(c => ({
        ...c,
        selectedProductId: c.selectedProductId || String(p[0]?.id ?? ''),
      }))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function refreshProducts(q = productQuery) {
    const s = q ? `?search=${encodeURIComponent(q)}` : ''
    const data = await api(`/products/${s}`)
    setProducts(data)
    return data
  }

  async function searchInvoiceProducts(query = '') {
    const s = query.trim() ? `?search=${encodeURIComponent(query.trim())}&limit=5` : '?limit=5'
    const data = await api(`/products/${s}`)
    setInvoiceLookupProducts(data)
    setInvoiceDraft(c => ({
      ...c,
      productQuery: query,
      selectedProductId: data.some(p => p.id === Number(c.selectedProductId)) ? c.selectedProductId : String(data[0]?.id ?? ''),
    }))
    return data
  }

  async function searchPurchaseProducts(query = '') {
    const s = query.trim() ? `?search=${encodeURIComponent(query.trim())}&limit=5` : '?limit=5'
    const data = await api(`/products/${s}`)
    setPurchaseLookupProducts(data)
    setPurchaseDraft(c => ({
      ...c,
      productQuery: query,
      selectedProductId: data.some(p => p.id === Number(c.selectedProductId)) ? c.selectedProductId : String(data[0]?.id ?? ''),
    }))
    return data
  }

  async function refreshPurchaseEntries() {
    const data = await api('/purchase-entries/')
    setPurchaseEntries(data)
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
    const v = e.target.value
    setProductQuery(v)
    try {
      await refreshProducts(v)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleInvoiceSearch(e) {
    const v = e.target.value
    setInvoiceQuery(v)
    try {
      await refreshInvoices(v)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleInvoiceProductSearch(value) {
    try {
      await searchInvoiceProducts(value)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handlePurchaseProductSearch(value) {
    try {
      await searchPurchaseProducts(value)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleCreateProduct(e) {
    e.preventDefault()
    setSubmittingProduct(true)
    setError('')
    setSuccess('')
    try {
      await api('/products/', { method: 'POST', body: JSON.stringify(productForm) })
      setProductForm(initialProductForm)
      await Promise.all([refreshProducts(), refreshSummary()])
      flash('success', 'Product added successfully.')
    } catch (err) {
      flash('error', err.message)
    } finally {
      setSubmittingProduct(false)
    }
  }

  async function handleDeleteProduct(id) {
    setError('')
    setSuccess('')
    try {
      await api(`/products/${id}/`, { method: 'DELETE' })
      setInvoiceDraft(c => ({ ...c, lineItems: c.lineItems.filter(i => i.product_id !== id) }))
      setPurchaseDraft(c => ({ ...c, lineItems: c.lineItems.filter(i => i.product_id !== id) }))
      await Promise.all([refreshProducts(), refreshSummary()])
      flash('success', 'Product deleted.')
    } catch (err) {
      flash('error', err.message)
    }
  }

  function addLineItem(e) {
    e?.preventDefault?.()
    const product = selectedLookupProduct
    if (!product) {
      flash('error', 'Select a product first.')
      return
    }
    const qty = Number(invoiceDraft.quantity || 0)
    if (!qty || qty < 1) {
      flash('error', 'Quantity must be at least 1.')
      return
    }
    const existingQty = invoiceDraft.lineItems.find(i => i.product_id === product.id)?.quantity ?? 0
    if (existingQty + qty > product.stock) {
      flash('error', `Only ${product.stock} in stock for ${product.name}.`)
      return
    }
    setError('')
    setSuccess('')
    setInvoiceDraft(c => {
      const existing = c.lineItems.find(i => i.product_id === product.id)
      const lineItems = existing
        ? c.lineItems.map(i => (i.product_id === product.id ? { ...i, quantity: i.quantity + qty, stock: product.stock } : i))
        : [
            ...c.lineItems,
            {
              product_id: product.id,
              product_name: product.name,
              description: product.description,
              unit_price: product.price,
              stock: product.stock,
              quantity: qty,
            },
          ]
      return { ...c, productQuery: '', quantity: '1', selectedProductId: String(invoiceLookupProducts[0]?.id ?? product.id), lineItems }
    })
    searchInvoiceProducts('')
  }

  function updateLineItemQty(productId, qty) {
    const n = Number(qty)
    const product = invoiceLookupProducts.find(p => p.id === productId)
      ?? invoiceDraft.lineItems.find(i => i.product_id === productId)
    const nextQty = !n || n < 1 ? 1 : product ? Math.min(n, product.stock) : n
    if (product && n > product.stock) {
      flash('error', `Only ${product.stock} in stock for ${product.name ?? product.product_name}.`)
    }
    setInvoiceDraft(c => ({
      ...c,
      lineItems: c.lineItems.map(i =>
        i.product_id === productId ? { ...i, quantity: nextQty, stock: product?.stock ?? i.stock, unit_price: product?.price ?? i.unit_price } : i
      ),
    }))
  }

  function removeLineItem(productId) {
    setInvoiceDraft(c => ({ ...c, lineItems: c.lineItems.filter(i => i.product_id !== productId) }))
  }

  function resetDraft() {
    setInvoiceDraft({ ...initialInvoiceDraft, selectedProductId: String(invoiceLookupProducts[0]?.id ?? '') })
    searchInvoiceProducts('')
  }

  function addPurchaseLineItem(selectedProduct) {
    if (!selectedProduct) {
      flash('error', 'Select a product first.')
      return
    }
    const price = Number(purchaseDraft.price || 0)
    const stock = Number(purchaseDraft.stock || 0)
    if (price < 0 || Number.isNaN(price)) {
      flash('error', 'Price must be 0 or more.')
      return
    }
    if (!stock || stock < 1) {
      flash('error', 'Stock must be at least 1.')
      return
    }
    setPurchaseDraft(c => ({
      ...c,
      productQuery: '',
      expiry: '',
      hns_code: '',
      price: '',
      stock: '1',
      selectedProductId: String(purchaseLookupProducts[0]?.id ?? selectedProduct.id),
      lineItems: [
        ...c.lineItems,
        {
          product_id: selectedProduct.id,
          product_name: selectedProduct.name,
          description: selectedProduct.description,
          expiry: c.expiry || null,
          hns_code: c.hns_code.trim(),
          price,
          stock,
        },
      ],
    }))
    setError('')
    setSuccess('')
    searchPurchaseProducts('')
  }

  function removePurchaseLineItem(index) {
    setPurchaseDraft(c => ({
      ...c,
      lineItems: c.lineItems.filter((_, idx) => idx !== index),
    }))
  }

  function resetPurchaseDraft() {
    setPurchaseDraft({
      ...initialPurchaseDraft,
      date: new Date().toISOString().slice(0, 10),
      selectedProductId: String(purchaseLookupProducts[0]?.id ?? ''),
    })
    searchPurchaseProducts('')
  }

  async function handleCreatePurchaseEntry(e) {
    e?.preventDefault?.()
    if (!purchaseDraft.supplier.trim()) {
      flash('error', 'Supplier is required.')
      return
    }
    if (purchaseDraft.lineItems.length === 0) {
      flash('error', 'Add at least one purchase item.')
      return
    }
    setSubmittingPurchase(true)
    setError('')
    setSuccess('')
    try {
      await api('/purchase-entries/', {
        method: 'POST',
        body: JSON.stringify({
          supplier: purchaseDraft.supplier,
          date: purchaseDraft.date,
          line_items: purchaseDraft.lineItems.map(item => ({
            product_id: item.product_id,
            expiry: item.expiry,
            hns_code: item.hns_code,
            price: item.price,
            stock: item.stock,
          })),
        }),
      })
      resetPurchaseDraft()
      await Promise.all([refreshProducts(), refreshPurchaseEntries(), refreshSummary()])
      await searchPurchaseProducts('')
      flash('success', 'Purchase entry created successfully.')
      navigate('dashboard')
    } catch (err) {
      flash('error', err.message)
    } finally {
      setSubmittingPurchase(false)
    }
  }

  async function handleCreateInvoice(e) {
    e?.preventDefault?.()
    if (!canSubmit) return
    setSubmittingInvoice(true)
    setError('')
    setSuccess('')
    try {
      await api('/invoices/', {
        method: 'POST',
        body: JSON.stringify({
          customer: invoiceDraft.customer,
          line_items: invoiceDraft.lineItems.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
        }),
      })
      resetDraft()
      const refreshed = await refreshInvoices()
      await Promise.all([refreshSummary(), refreshProducts(), refreshPurchaseEntries()])
      await searchInvoiceProducts('')
      setSelectedInvoice(refreshed[0] ?? null)
      flash('success', 'Invoice created successfully.')
      navigate('dashboard')
    } catch (err) {
      flash('error', err.message)
    } finally {
      setSubmittingInvoice(false)
    }
  }

  return (
    <div className="shell">
      <header className="header">
        <div className="logo">
          <div className="logo-icon">P</div>
          PyInventory
        </div>
        <nav className="nav">
          <button className={`nav-btn ${page === 'dashboard' ? 'active' : ''}`} onClick={() => navigate('dashboard')}>
            Dashboard
          </button>
          <button className={`nav-btn ${page === 'create-purchase' ? 'active' : ''}`} onClick={() => navigate('create-purchase')}>
            Create Purchase
          </button>
          <button className={`nav-btn ${page === 'create-invoice' ? 'active' : ''}`} onClick={() => navigate('create-invoice')}>
            Create Invoice
            {invoiceDraft.lineItems.length > 0 && (
              <span className="badge badge-count" style={{ marginLeft: 6 }}>
                {invoiceDraft.lineItems.length}
              </span>
            )}
          </button>
        </nav>
      </header>

      <div className="summary-strip">
        <div className="metric">
          <span className="metric-label">Products</span>
          <span className="metric-value">{summary.product_count}</span>
        </div>
        <div className="metric-sep" />
        <div className="metric">
          <span className="metric-label">Purchase Entries</span>
          <span className="metric-value">{summary.purchase_entry_count}</span>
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

      {(error || success || loading) && (
        <div className="banners">
          {loading && <div className="banner banner-info">⟳ Loading workspace…</div>}
          {error && <div className="banner banner-error">⚠ {error}<button className="banner-dismiss" onClick={() => setError('')}>×</button></div>}
          {success && <div className="banner banner-success">✓ {success}<button className="banner-dismiss" onClick={() => setSuccess('')}>×</button></div>}
        </div>
      )}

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
              <PurchaseEntryList purchaseEntries={purchaseEntries} onNew={() => navigate('create-purchase')} />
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

      {!loading && page === 'create-purchase' && (
        <main className="workspace">
          <CreatePurchaseEntry
            purchaseDraft={purchaseDraft}
            setPurchaseDraft={setPurchaseDraft}
            lookupProducts={purchaseLookupProducts}
            purchaseEntries={purchaseEntries}
            purchaseTotal={purchaseTotal}
            onSearchProducts={handlePurchaseProductSearch}
            onAddItem={addPurchaseLineItem}
            onRemoveItem={removePurchaseLineItem}
            onSubmit={handleCreatePurchaseEntry}
            onReset={resetPurchaseDraft}
            submittingPurchase={submittingPurchase}
          />
        </main>
      )}

      {!loading && page === 'create-invoice' && (
        <main className="workspace">
          <CreateInvoice
            invoiceDraft={invoiceDraft}
            setInvoiceDraft={setInvoiceDraft}
            lookupProducts={invoiceLookupProducts}
            selectedLookupProduct={selectedLookupProduct}
            invoiceTotal={invoiceTotal}
            submittingInvoice={submittingInvoice}
            canSubmit={canSubmit}
            onSearchProducts={handleInvoiceProductSearch}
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
