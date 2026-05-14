// CreateProduct.jsx – product catalog card with add-product form and table
import { formatCurrency } from './utils'

export default function CreateProduct({
  products,
  productQuery,
  productForm,
  submittingProduct,
  onSearch,
  onChange,
  onSubmit,
  onDelete,
}) {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">Product Catalog</div>
          <div className="card-subtitle">{products.length} items</div>
        </div>
        <div className="search-input" style={{ width: 160 }}>
          <span className="search-icon">⌕</span>
          <input
            type="search"
            placeholder="Search…"
            value={productQuery}
            onChange={onSearch}
            style={{ width: '100%' }}
          />
        </div>
      </div>

      <form className="product-form" onSubmit={onSubmit}>
        <div className="form-row">
          <div className="form-group">
            <label>Name</label>
            <input
              name="name"
              placeholder="Product name"
              value={productForm.name}
              onChange={e => onChange('name', e.target.value)}
              required
            />
          </div>
          <div className="form-group" style={{ width: 100, flex: 'none' }}>
            <label>Price (₹)</label>
            <input
              name="price"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={productForm.price}
              onChange={e => onChange('price', e.target.value)}
              required
            />
          </div>
        </div>
        <div className="form-group">
          <label>Description</label>
          <textarea
            name="description"
            placeholder="Brief description…"
            value={productForm.description}
            rows={2}
            onChange={e => onChange('description', e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={submittingProduct}>
          {submittingProduct ? 'Saving…' : '+ Add Product'}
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
            {products.length === 0 && (
              <tr>
                <td colSpan={4} className="empty-state">No products yet.</td>
              </tr>
            )}
            {products.map(p => (
              <tr key={p.id}>
                <td style={{ fontWeight: 500, color: 'var(--ink)' }}>{p.name}</td>
                <td style={{ color: 'var(--ink-4)', fontSize: 12 }}>{p.description}</td>
                <td className="mono" style={{ color: 'var(--ink)' }}>{formatCurrency(p.price)}</td>
                <td>
                  <button className="btn btn-danger btn-sm" onClick={() => onDelete(p.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}