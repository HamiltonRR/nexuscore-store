
import { useCallback, useEffect, useState } from 'react'
import './AdminProducts.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const emptyForm = {
  nombre: '',
  categoria_id: '',
  descripcion: '',
  precio: '',
  imagen: '',
  stock: '',
  especificaciones: '{}'
}

function AdminProducts({ token }) {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('todos')
  const [showForm, setShowForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [processingId, setProcessingId] = useState(null)

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [productsResponse, categoriesResponse] = await Promise.all([
        fetch(`${API_URL}/api/admin/products`, { headers }),
        fetch(`${API_URL}/api/admin/categories`, { headers })
      ])

      const productsData = await productsResponse.json()
      const categoriesData = await categoriesResponse.json()

      if (!productsResponse.ok) {
        throw new Error(productsData.error || 'No se pudieron cargar los productos')
      }

      if (!categoriesResponse.ok) {
        throw new Error(categoriesData.error || 'No se pudieron cargar las categorías')
      }

      setProducts(
        Array.isArray(productsData)
          ? productsData
          : productsData.products || []
      )

      setCategories(
        Array.isArray(categoriesData)
          ? categoriesData
          : categoriesData.categories || []
      )
    } catch (err) {
      setError(err.message || 'Error al conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openNewForm = () => {
    setEditingProduct(null)
    setForm(emptyForm)
    setMessage('')
    setShowForm(true)
  }

  const openEditForm = (product) => {
    setEditingProduct(product)
    setForm({
      nombre: product.nombre || '',
      categoria_id: product.categoria_id || '',
      descripcion: product.descripcion || '',
      precio: product.precio ?? '',
      imagen: product.imagen || '',
      stock: product.stock ?? '',
      especificaciones: JSON.stringify(product.especificaciones || {}, null, 2)
    })
    setMessage('')
    setShowForm(true)
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(previous => ({ ...previous, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setMessage('')

    try {
      let specifications

      try {
        specifications = JSON.parse(form.especificaciones || '{}')
      } catch {
        throw new Error('Las especificaciones deben tener un formato JSON válido')
      }

      const payload = {
        nombre: form.nombre.trim(),
        categoria_id: form.categoria_id ? Number(form.categoria_id) : null,
        descripcion: form.descripcion.trim(),
        precio: Number(form.precio),
        imagen: form.imagen.trim(),
        stock: Number(form.stock),
        especificaciones: specifications
      }

      const isEditing = Boolean(editingProduct)

      const response = await fetch(
        isEditing
          ? `${API_URL}/api/admin/products/${editingProduct.id}`
          : `${API_URL}/api/admin/products`,
        {
          method: isEditing ? 'PUT' : 'POST',
          headers,
          body: JSON.stringify(payload)
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'No se pudo guardar el producto')
      }

      setShowForm(false)
      setForm(emptyForm)
      setEditingProduct(null)
      setMessage(
        isEditing
          ? 'Producto actualizado correctamente.'
          : 'Producto creado correctamente.'
      )

      await loadData()
    } catch (err) {
      setMessage(err.message || 'Ocurrió un error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const handleDeactivate = async (product) => {
    const confirmed = window.confirm(
      `¿Deseas desactivar el producto "${product.nombre}"? Ya no aparecerá en la tienda, pero se conservará su historial.`
    )

    if (!confirmed) return

    setProcessingId(product.id)
    setMessage('')

    try {
      const response = await fetch(
        `${API_URL}/api/admin/products/${product.id}`,
        {
          method: 'DELETE',
          headers
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'No se pudo desactivar el producto')
      }

      setMessage('Producto desactivado correctamente.')
      await loadData()
    } catch (err) {
      setMessage(err.message || 'Ocurrió un error al desactivar')
    } finally {
      setProcessingId(null)
    }
  }

  const handleActivate = async (product) => {
    const confirmed = window.confirm(
      `¿Deseas volver a activar el producto "${product.nombre}"? Aparecerá nuevamente en la tienda.`
    )

    if (!confirmed) return

    setProcessingId(product.id)
    setMessage('')

    try {
      const response = await fetch(
        `${API_URL}/api/admin/products/${product.id}/status`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ activo: true })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'No se pudo activar el producto')
      }

      setMessage('Producto reactivado correctamente.')
      await loadData()
    } catch (err) {
      setMessage(err.message || 'Ocurrió un error al activar')
    } finally {
      setProcessingId(null)
    }
  }

  const filteredProducts = products.filter(product => {
    const matchesSearch =
      product.nombre?.toLowerCase().includes(search.toLowerCase()) ||
      String(product.id).includes(search)

    const matchesFilter =
      filter === 'todos' ||
      (filter === 'activos' && product.activo !== false) ||
      (filter === 'inactivos' && product.activo === false)

    return matchesSearch && matchesFilter
  })

  const formatCurrency = value =>
    new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ'
    }).format(Number(value || 0))

  return (
    <div className="admin-products">
      <div className="admin-products-heading">
        <div>
          <h2>Gestión de productos</h2>
          <p>Administra el catálogo y las existencias de NexusCore Store.</p>
        </div>

        <button className="admin-primary-button" onClick={openNewForm}>
          + Nuevo producto
        </button>
      </div>

      {message && (
        <div className="admin-products-message">{message}</div>
      )}

      {error && (
        <div className="admin-products-error">{error}</div>
      )}

      <div className="admin-products-toolbar">
        <input
          type="search"
          placeholder="Buscar por nombre o ID..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <select value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="todos">Todos los productos</option>
          <option value="activos">Activos</option>
          <option value="inactivos">Inactivos</option>
        </select>
      </div>

      {loading ? (
        <div className="admin-products-empty">Cargando inventario...</div>
      ) : (
        <div className="admin-products-table-wrapper">
          <table className="admin-products-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Precio</th>
                <th>Stock</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map(product => (
                <tr key={product.id}>
                  <td>
                    <div className="admin-product-cell">
                      <img
                        src={product.imagen || 'https://placehold.co/60x60?text=NC'}
                        alt={product.nombre}
                      />
                      <div>
                        <strong>{product.nombre}</strong>
                        <small>ID: {product.id}</small>
                      </div>
                    </div>
                  </td>

                  <td>{product.categorias?.nombre || 'Sin categoría'}</td>
                  <td>{formatCurrency(product.precio)}</td>
                  <td>
                    <span className={Number(product.stock) <= 5 ? 'admin-product-low-stock' : ''}>
                      {product.stock}
                    </span>
                  </td>

                  <td>
                    <span className={`admin-product-status ${product.activo === false ? 'inactive' : 'active'}`}>
                      {product.activo === false ? 'Inactivo' : 'Activo'}
                    </span>
                  </td>

                  <td>
                    <div className="admin-product-actions">
                      <button
                        onClick={() => openEditForm(product)}
                        disabled={processingId === product.id}
                      >
                        Editar
                      </button>

                      {product.activo === false ? (
                        <button
                          className="activate"
                          onClick={() => handleActivate(product)}
                          disabled={processingId === product.id}
                        >
                          {processingId === product.id ? 'Procesando...' : 'Activar'}
                        </button>
                      ) : (
                        <button
                          className="deactivate"
                          onClick={() => handleDeactivate(product)}
                          disabled={processingId === product.id}
                        >
                          {processingId === product.id ? 'Procesando...' : 'Desactivar'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan="6" className="admin-products-empty">
                    No se encontraron productos.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="admin-product-modal-overlay">
          <div className="admin-product-modal">
            <div className="admin-product-modal-heading">
              <div>
                <h3>{editingProduct ? 'Editar producto' : 'Nuevo producto'}</h3>
                <p>Completa la información del inventario.</p>
              </div>

              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-product-form-grid">
                <div className="admin-form-field full">
                  <label>Nombre del producto *</label>
                  <input
                    name="nombre"
                    value={form.nombre}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="admin-form-field">
                  <label>Categoría</label>
                  <select
                    name="categoria_id"
                    value={form.categoria_id}
                    onChange={handleChange}
                  >
                    <option value="">Sin categoría</option>
                    {categories.map(category => (
                      <option key={category.id} value={category.id}>
                        {category.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-form-field">
                  <label>Precio (Q) *</label>
                  <input
                    name="precio"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.precio}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="admin-form-field">
                  <label>Existencias *</label>
                  <input
                    name="stock"
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="admin-form-field">
                  <label>URL de imagen</label>
                  <input
                    name="imagen"
                    type="url"
                    value={form.imagen}
                    onChange={handleChange}
                    placeholder="https://..."
                  />
                </div>

                <div className="admin-form-field full">
                  <label>Descripción</label>
                  <textarea
                    name="descripcion"
                    rows="3"
                    value={form.descripcion}
                    onChange={handleChange}
                  />
                </div>

                <div className="admin-form-field full">
                  <label>Especificaciones (JSON)</label>
                  <textarea
                    name="especificaciones"
                    rows="4"
                    value={form.especificaciones}
                    onChange={handleChange}
                    placeholder='{"Marca":"Ejemplo","Modelo":"ABC"}'
                  />
                  <small>
                    Usa un objeto JSON válido. Por ejemplo: {"{"}"Marca":"ASUS"{"}"}
                  </small>
                </div>
              </div>

              {message && (
                <div className="admin-products-error">{message}</div>
              )}

              <div className="admin-product-form-actions">
                <button
                  type="button"
                  className="admin-secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="admin-primary-button"
                  disabled={saving}
                >
                  {saving ? 'Guardando...' : 'Guardar producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminProducts
