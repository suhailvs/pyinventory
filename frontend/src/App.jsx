import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'

const initialProductForm = {
  name: '',
  description: '',
  price: '',
}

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
  return `₹${Number(value || 0)}`
}

function formatDate(value) {
  return new Date(value).toLocaleDateString()
}

function App() {
  const [page, setPage] = useState(getPageFromHash())
  const [summary, setSummary] = useState({
    product_count: 0,
    invoice_count: 0,
    revenue: 0,
  })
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
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    function onHashChange() {
      setPage(getPageFromHash())
      setError('')
      setSuccessMessage('')
    }

    window.addEventListener('hashchange', onHashChange)
    void loadAppData()
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const filteredLookupProducts = useMemo(() => {
    const query = invoiceDraft.productQuery.trim().toLowerCase()
    if (!query) {
      return products
    }

    return products.filter((product) =>
      `${product.name} ${product.description}`.toLowerCase().includes(query),
    )
  }, [invoiceDraft.productQuery, products])

  const selectedLookupProduct = useMemo(() => {
    if (invoiceDraft.selectedProductId) {
      return (
        filteredLookupProducts.find(
          (product) => product.id === Number(invoiceDraft.selectedProductId),
        ) ?? null
      )
    }

    return filteredLookupProducts[0] ?? null
  }, [filteredLookupProducts, invoiceDraft.selectedProductId])

  const invoiceTotal = useMemo(
    () =>
      invoiceDraft.lineItems.reduce(
        (sum, item) => sum + item.unit_price * item.quantity,
        0,
      ),
    [invoiceDraft.lineItems],
  )

  const paidAmount = Number(invoiceDraft.paid || 0)
  const balance = paidAmount - invoiceTotal
  const invoiceDateLabel = new Date().toLocaleDateString()

  async function api(path, options = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    })

    if (!response.ok) {
      let message = 'Request failed.'
      try {
        const data = await response.json()
        message = extractError(data)
      } catch {
        message = response.statusText || message
      }
      throw new Error(message)
    }

    if (response.status === 204) {
      return null
    }

    return response.json()
  }

  function extractError(data) {
    if (typeof data === 'string') {
      return data
    }
    if (Array.isArray(data)) {
      return data.join(', ')
    }
    if (data?.detail) {
      return data.detail
    }
    for (const value of Object.values(data ?? {})) {
      if (Array.isArray(value) && value.length > 0) {
        return value[0]
      }
      if (typeof value === 'string') {
        return value
      }
    }
    return 'Request failed.'
  }

  function navigate(nextPage) {
    window.location.hash = nextPage === 'create-invoice' ? '#/invoices/new' : '#/'
  }

  async function loadAppData() {
    setLoading(true)
    setError('')
    try {
      const [summaryData, productsData, invoicesData] = await Promise.all([
        api('/summary/'),
        api('/products/'),
        api('/invoices/'),
      ])
      setSummary(summaryData)
      setProducts(productsData)
      setInvoices(invoicesData)
      setSelectedInvoice(invoicesData[0] ?? null)
      setInvoiceDraft((current) => ({
        ...current,
        selectedProductId: current.selectedProductId || String(productsData[0]?.id ?? ''),
      }))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function refreshProducts(query = productQuery) {
    const search = query ? `?search=${encodeURIComponent(query)}` : ''
    const data = await api(`/products/${search}`)
    setProducts(data)
    setInvoiceDraft((current) => {
      const stillExists = data.some(
        (product) => product.id === Number(current.selectedProductId),
      )
      return {
        ...current,
        selectedProductId: stillExists ? current.selectedProductId : String(data[0]?.id ?? ''),
      }
    })
    return data
  }

  async function refreshInvoices(query = invoiceQuery) {
    const search = query ? `?search=${encodeURIComponent(query)}` : ''
    const data = await api(`/invoices/${search}`)
    setInvoices(data)

    if (!selectedInvoice) {
      setSelectedInvoice(data[0] ?? null)
      return data
    }

    const current = data.find((invoice) => invoice.id === selectedInvoice.id)
    setSelectedInvoice(current ?? data[0] ?? null)
    return data
  }

  async function refreshSummary() {
    const data = await api('/summary/')
    setSummary(data)
  }

  async function handleProductSearch(event) {
    const value = event.target.value
    setProductQuery(value)
    try {
      await refreshProducts(value)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleInvoiceSearch(event) {
    const value = event.target.value
    setInvoiceQuery(value)
    try {
      await refreshInvoices(value)
    } catch (err) {
      setError(err.message)
    }
  }

  function handleProductFormChange(event) {
    const { name, value } = event.target
    setProductForm((current) => ({ ...current, [name]: value }))
  }

  async function handleCreateProduct(event) {
    event.preventDefault()
    setSubmittingProduct(true)
    setError('')
    setSuccessMessage('')

    try {
      await api('/products/', {
        method: 'POST',
        body: JSON.stringify({
          ...productForm,
          price: Number(productForm.price),
        }),
      })
      setProductForm(initialProductForm)
      await Promise.all([refreshProducts(), refreshSummary()])
      setSuccessMessage('Product added.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmittingProduct(false)
    }
  }

  async function handleDeleteProduct(productId) {
    setError('')
    setSuccessMessage('')
    try {
      await api(`/products/${productId}/`, { method: 'DELETE' })
      setInvoiceDraft((current) => ({
        ...current,
        lineItems: current.lineItems.filter((item) => item.product_id !== productId),
      }))
      await Promise.all([refreshProducts(), refreshSummary()])
      setSuccessMessage('Product deleted.')
    } catch (err) {
      setError(err.message)
    }
  }

  function updateInvoiceDraft(field, value) {
    setInvoiceDraft((current) => ({ ...current, [field]: value }))
  }

  function selectLookupProduct(productId) {
    setInvoiceDraft((current) => ({ ...current, selectedProductId: String(productId) }))
  }

  function handleLookupQueryChange(event) {
    const value = event.target.value
    setInvoiceDraft((current) => {
      const nextMatches = products.filter((product) =>
        `${product.name} ${product.description}`.toLowerCase().includes(value.toLowerCase()),
      )
      return {
        ...current,
        productQuery: value,
        selectedProductId: String(nextMatches[0]?.id ?? ''),
      }
    })
  }

  function addLineItem(event) {
    event?.preventDefault()
    const product = selectedLookupProduct
    if (!product) {
      setError('Select a product before adding an item.')
      return
    }

    const normalizedQuantity = Number(invoiceDraft.quantity || 0)
    if (!normalizedQuantity || normalizedQuantity < 1) {
      setError('Quantity must be at least 1.')
      return
    }

    setError('')
    setSuccessMessage('')
    setInvoiceDraft((current) => {
      const existing = current.lineItems.find((item) => item.product_id === product.id)
      const nextLineItems = existing
        ? current.lineItems.map((item) =>
            item.product_id === product.id
              ? { ...item, quantity: item.quantity + normalizedQuantity }
              : item,
          )
        : [
            ...current.lineItems,
            {
              product_id: product.id,
              product_name: product.name,
              description: product.description,
              unit_price: product.price,
              quantity: normalizedQuantity,
            },
          ]

      return {
        ...current,
        productQuery: '',
        quantity: '1',
        selectedProductId: String(products[0]?.id ?? product.id),
        lineItems: nextLineItems,
      }
    })
  }

  function updateLineItemQuantity(productId, nextQuantity) {
    const normalizedQuantity = Number(nextQuantity)
    setInvoiceDraft((current) => ({
      ...current,
      lineItems: current.lineItems.map((item) =>
        item.product_id === productId
          ? { ...item, quantity: normalizedQuantity > 0 ? normalizedQuantity : 1 }
          : item,
      ),
    }))
  }

  function removeLineItem(productId) {
    setInvoiceDraft((current) => ({
      ...current,
      lineItems: current.lineItems.filter((item) => item.product_id !== productId),
    }))
  }

  function resetInvoiceDraft() {
    setInvoiceDraft({
      ...initialInvoiceDraft,
      selectedProductId: String(products[0]?.id ?? ''),
    })
  }

  async function handleCreateInvoice(event) {
    event.preventDefault()
    setSubmittingInvoice(true)
    setError('')
    setSuccessMessage('')

    try {
      await api('/invoices/', {
        method: 'POST',
        body: JSON.stringify({
          customer: invoiceDraft.customer,
          line_items: invoiceDraft.lineItems.map((item) => ({
            product_id: item.product_id,
            quantity: item.quantity,
          })),
        }),
      })
      resetInvoiceDraft()
      const refreshed = await refreshInvoices()
      await refreshSummary()
      setSelectedInvoice(refreshed[0] ?? null)
      setSuccessMessage('Invoice created.')
      navigate('dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmittingInvoice(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="hero-panel">
        <div>
          <p className="eyebrow">PyInventory Web</p>
          <h1>Inventory, invoices, and totals in one place.</h1>
          <p className="hero-copy">
            The original Tkinter flows are now available as a Django REST API
            with a React client, including a dedicated create-invoice page.
          </p>
        </div>

        <div className="summary-grid">
          <article className="metric-card">
            <span>Products</span>
            <strong>{summary.product_count}</strong>
          </article>
          <article className="metric-card">
            <span>Invoices</span>
            <strong>{summary.invoice_count}</strong>
          </article>
          <article className="metric-card">
            <span>Revenue</span>
            <strong>{formatCurrency(summary.revenue)}</strong>
          </article>
        </div>
      </header>

      <nav className="top-nav">
        <button
          type="button"
          className={page === 'dashboard' ? 'nav-button active' : 'nav-button'}
          onClick={() => navigate('dashboard')}
        >
          Dashboard
        </button>
        <button
          type="button"
          className={page === 'create-invoice' ? 'nav-button active' : 'nav-button'}
          onClick={() => navigate('create-invoice')}
        >
          Create Invoice
        </button>
      </nav>

      {error ? <div className="banner error">{error}</div> : null}
      {successMessage ? <div className="banner success">{successMessage}</div> : null}
      {loading ? <div className="banner">Loading inventory workspace...</div> : null}

      {!loading && page === 'dashboard' ? (
        <main className="workspace dashboard-grid">
          <section className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Products</p>
                <h2>Catalog</h2>
              </div>
              <input
                type="search"
                placeholder="Search products"
                value={productQuery}
                onChange={handleProductSearch}
              />
            </div>

            <form className="stack-form" onSubmit={handleCreateProduct}>
              <input
                name="name"
                placeholder="Product name"
                value={productForm.name}
                onChange={handleProductFormChange}
                required
              />
              <input
                name="price"
                type="number"
                min="0"
                placeholder="Price"
                value={productForm.price}
                onChange={handleProductFormChange}
                required
              />
              <textarea
                name="description"
                placeholder="Description"
                value={productForm.description}
                onChange={handleProductFormChange}
                rows="3"
                required
              />
              <button type="submit" disabled={submittingProduct}>
                {submittingProduct ? 'Saving...' : 'Add product'}
              </button>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Price</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>{product.name}</td>
                      <td>{product.description}</td>
                      <td>{formatCurrency(product.price)}</td>
                      <td>
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => handleDeleteProduct(product.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel panel-link">
            <p className="eyebrow">Invoice Entry</p>
            <h2>Open the dedicated create-invoice page</h2>
            <p className="panel-copy">
              This flow now mirrors the Tkinter window more closely: customer,
              date, live product lookup, quantity entry, running total, paid,
              and balance.
            </p>
            <button type="button" onClick={() => navigate('create-invoice')}>
              Go to Create Invoice
            </button>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Invoices</p>
                <h2>History</h2>
              </div>
              <input
                type="search"
                placeholder="Search customer"
                value={invoiceQuery}
                onChange={handleInvoiceSearch}
              />
            </div>

            <div className="invoice-layout">
              <div className="invoice-list">
                {invoices.map((invoice) => (
                  <button
                    type="button"
                    key={invoice.id}
                    className={`invoice-card ${
                      selectedInvoice?.id === invoice.id ? 'selected' : ''
                    }`}
                    onClick={() => setSelectedInvoice(invoice)}
                  >
                    <strong>{invoice.customer}</strong>
                    <span>Invoice #{invoice.id}</span>
                    <span>{formatDate(invoice.date)}</span>
                    <span>{formatCurrency(invoice.amount)}</span>
                  </button>
                ))}
              </div>

              <div className="invoice-detail">
                {selectedInvoice ? (
                  <>
                    <div className="detail-header">
                      <div>
                        <p className="eyebrow">Invoice #{selectedInvoice.id}</p>
                        <h3>{selectedInvoice.customer}</h3>
                      </div>
                      <strong>{formatCurrency(selectedInvoice.amount)}</strong>
                    </div>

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
                          {selectedInvoice.items.map((item) => (
                            <tr key={item.id}>
                              <td>
                                <strong>{item.product_name}</strong>
                                <p>{item.description}</p>
                              </td>
                              <td>{item.quantity}</td>
                              <td>{formatCurrency(item.unit_price)}</td>
                              <td>{formatCurrency(item.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p className="empty-state">No invoice selected yet.</p>
                )}
              </div>
            </div>
          </section>
        </main>
      ) : null}

      {!loading && page === 'create-invoice' ? (
        <main className="workspace invoice-page">
          <section className="panel invoice-hero">
            <div>
              <p className="eyebrow">Create Invoice</p>
              <h2>Tkinter-style invoice entry</h2>
              <p className="panel-copy">
                Search products, press add with a quantity, track paid and
                balance, and review line totals before saving.
              </p>
            </div>
            <button type="button" className="ghost-button strong" onClick={resetInvoiceDraft}>
              Clear Draft
            </button>
          </section>

          <section className="panel invoice-meta">
            <div className="meta-card">
              <label htmlFor="customer">Customer</label>
              <input
                id="customer"
                placeholder="Customer name"
                value={invoiceDraft.customer}
                onChange={(event) => updateInvoiceDraft('customer', event.target.value)}
              />
            </div>
            <div className="meta-card">
              <span>Date</span>
              <strong>{invoiceDateLabel}</strong>
            </div>
            <div className="meta-card">
              <span>Net</span>
              <strong>{formatCurrency(invoiceTotal)}</strong>
            </div>
            <div className="meta-card">
              <label htmlFor="paid">Paid</label>
              <input
                id="paid"
                type="number"
                min="0"
                placeholder="0"
                value={invoiceDraft.paid}
                onChange={(event) => updateInvoiceDraft('paid', event.target.value)}
              />
            </div>
            <div className={`meta-card balance-card ${balance < 0 ? 'negative' : 'positive'}`}>
              <span>Balance</span>
              <strong>{formatCurrency(balance)}</strong>
            </div>
          </section>

          <section className="panel lookup-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Product Lookup</p>
                <h2>Choose item</h2>
              </div>
              <div className="lookup-help">
                Enter to add. Change quantity before adding.
              </div>
            </div>

            <form className="lookup-toolbar" onSubmit={addLineItem}>
              <input
                type="search"
                placeholder="Search product"
                value={invoiceDraft.productQuery}
                onChange={handleLookupQueryChange}
              />
              <input
                type="number"
                min="1"
                value={invoiceDraft.quantity}
                onChange={(event) => updateInvoiceDraft('quantity', event.target.value)}
              />
              <button type="submit">Add Item</button>
            </form>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Product</th>
                    <th>Description</th>
                    <th>Unit Price</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLookupProducts.map((product) => (
                    <tr
                      key={product.id}
                      className={
                        selectedLookupProduct?.id === product.id ? 'selected-row' : ''
                      }
                      onClick={() => selectLookupProduct(product.id)}
                    >
                      <td>{product.id}</td>
                      <td>{product.name}</td>
                      <td>{product.description}</td>
                      <td>{formatCurrency(product.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Invoice Items</p>
                <h2>Current lines</h2>
              </div>
              <strong className="invoice-total">{formatCurrency(invoiceTotal)}</strong>
            </div>

            {invoiceDraft.lineItems.length === 0 ? (
              <p className="empty-state">Add products from the lookup list to build the invoice.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>LN#</th>
                      <th>ID#</th>
                      <th>Product</th>
                      <th>Qty</th>
                      <th>Description</th>
                      <th>Unit Price</th>
                      <th>Total</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoiceDraft.lineItems.map((item, index) => (
                      <tr key={item.product_id}>
                        <td>{index + 1}</td>
                        <td>{item.product_id}</td>
                        <td>{item.product_name}</td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(event) =>
                              updateLineItemQuantity(item.product_id, event.target.value)
                            }
                          />
                        </td>
                        <td>{item.description}</td>
                        <td>{formatCurrency(item.unit_price)}</td>
                        <td>{formatCurrency(item.unit_price * item.quantity)}</td>
                        <td>
                          <button
                            type="button"
                            className="ghost-button"
                            onClick={() => removeLineItem(item.product_id)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <form className="invoice-submit-row" onSubmit={handleCreateInvoice}>
              <button
                type="submit"
                disabled={
                  submittingInvoice ||
                  invoiceDraft.lineItems.length === 0 ||
                  !invoiceDraft.customer.trim()
                }
              >
                {submittingInvoice ? 'Creating...' : 'Create Invoice'}
              </button>
            </form>
          </section>
        </main>
      ) : null}
    </div>
  )
}

export default App
