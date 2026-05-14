import { useEffect, useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api'

const initialProductForm = {
  name: '',
  description: '',
  price: '',
}

function App() {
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
  const [customer, setCustomer] = useState('')
  const [productForm, setProductForm] = useState(initialProductForm)
  const [lineItems, setLineItems] = useState([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [submittingProduct, setSubmittingProduct] = useState(false)
  const [submittingInvoice, setSubmittingInvoice] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void loadAppData()
  }, [])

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
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmittingProduct(false)
    }
  }

  async function handleDeleteProduct(productId) {
    setError('')
    try {
      await api(`/products/${productId}/`, { method: 'DELETE' })
      setLineItems((current) => current.filter((item) => item.product_id !== productId))
      await Promise.all([refreshProducts(), refreshSummary()])
    } catch (err) {
      setError(err.message)
    }
  }

  function addLineItem() {
    const product = products.find((item) => item.id === Number(selectedProductId))
    if (!product) {
      setError('Select a product before adding an item.')
      return
    }

    const normalizedQuantity = Number(quantity)
    if (!normalizedQuantity || normalizedQuantity < 1) {
      setError('Quantity must be at least 1.')
      return
    }

    setError('')
    setLineItems((current) => {
      const existing = current.find((item) => item.product_id === product.id)
      if (existing) {
        return current.map((item) =>
          item.product_id === product.id
            ? { ...item, quantity: item.quantity + normalizedQuantity }
            : item,
        )
      }

      return [
        ...current,
        {
          product_id: product.id,
          product_name: product.name,
          description: product.description,
          unit_price: product.price,
          quantity: normalizedQuantity,
        },
      ]
    })
    setQuantity(1)
  }

  function updateLineItemQuantity(productId, nextQuantity) {
    const normalizedQuantity = Number(nextQuantity)
    setLineItems((current) =>
      current.map((item) =>
        item.product_id === productId
          ? { ...item, quantity: normalizedQuantity > 0 ? normalizedQuantity : 1 }
          : item,
      ),
    )
  }

  function removeLineItem(productId) {
    setLineItems((current) => current.filter((item) => item.product_id !== productId))
  }

  async function handleCreateInvoice(event) {
    event.preventDefault()
    setSubmittingInvoice(true)
    setError('')

    try {
      await api('/invoices/', {
        method: 'POST',
        body: JSON.stringify({
          customer,
          line_items: lineItems.map((item) => ({
            product_id: item.product_id,
            quantity: item.quantity,
          })),
        }),
      })
      setCustomer('')
      setLineItems([])
      const refreshed = await refreshInvoices()
      await refreshSummary()
      setSelectedInvoice(refreshed[0] ?? null)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmittingInvoice(false)
    }
  }

  const invoiceTotal = lineItems.reduce(
    (sum, item) => sum + item.unit_price * item.quantity,
    0,
  )

  return (
    <div className="app-shell">
      <header className="hero-panel">
        <div>
          <p className="eyebrow">PyInventory Web</p>
          <h1>Inventory, invoices, and totals in one place.</h1>
          <p className="hero-copy">
            The original Tkinter flows are now available as a Django REST API
            with a React client for products, invoice lookup, and invoice
            creation.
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
            <strong>₹{summary.revenue}</strong>
          </article>
        </div>
      </header>

      {error ? <div className="banner error">{error}</div> : null}
      {loading ? <div className="banner">Loading inventory workspace...</div> : null}

      <main className="workspace">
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
                    <td>₹{product.price}</td>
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

        <section className="panel accent-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Create Invoice</p>
              <h2>Checkout Builder</h2>
            </div>
            <div className="invoice-total">Total ₹{invoiceTotal}</div>
          </div>

          <form className="stack-form" onSubmit={handleCreateInvoice}>
            <input
              placeholder="Customer name"
              value={customer}
              onChange={(event) => setCustomer(event.target.value)}
              required
            />

            <div className="inline-controls">
              <select
                value={selectedProductId}
                onChange={(event) => setSelectedProductId(event.target.value)}
              >
                <option value="">Select product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} - ₹{product.price}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
              <button type="button" onClick={addLineItem}>
                Add item
              </button>
            </div>

            <div className="line-items">
              {lineItems.length === 0 ? (
                <p className="empty-state">Add products to start building an invoice.</p>
              ) : (
                lineItems.map((item) => (
                  <div className="line-item" key={item.product_id}>
                    <div>
                      <strong>{item.product_name}</strong>
                      <p>{item.description}</p>
                    </div>
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(event) =>
                        updateLineItemQuantity(item.product_id, event.target.value)
                      }
                    />
                    <span>₹{item.unit_price * item.quantity}</span>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => removeLineItem(item.product_id)}
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>

            <button type="submit" disabled={submittingInvoice || lineItems.length === 0}>
              {submittingInvoice ? 'Creating...' : 'Create invoice'}
            </button>
          </form>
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
                  <span>{new Date(invoice.date).toLocaleDateString()}</span>
                  <span>₹{invoice.amount}</span>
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
                    <strong>₹{selectedInvoice.amount}</strong>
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
                            <td>₹{item.unit_price}</td>
                            <td>₹{item.total}</td>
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
    </div>
  )
}

export default App
