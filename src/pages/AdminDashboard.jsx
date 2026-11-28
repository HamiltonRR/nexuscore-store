
import { useEffect, useState } from 'react'
import './AdminDashboard.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

function AdminDashboard({ token }) {
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const headers = {
          Authorization: `Bearer ${token}`
        }

        const [productsResponse, ordersResponse] = await Promise.all([
          fetch(`${API_URL}/api/admin/products`, { headers }),
          fetch(`${API_URL}/api/admin/orders`, { headers })
        ])

        const productsData = await productsResponse.json()
        const ordersData = await ordersResponse.json()

        if (!productsResponse.ok) {
          throw new Error(productsData.error || 'No se pudieron cargar los productos')
        }

        if (!ordersResponse.ok) {
          throw new Error(ordersData.error || 'No se pudieron cargar los pedidos')
        }

        setProducts(Array.isArray(productsData) ? productsData : productsData.products || [])
        setOrders(Array.isArray(ordersData) ? ordersData : ordersData.orders || [])
      } catch (err) {
        setError(err.message || 'Error al conectar con el servidor')
      } finally {
        setLoading(false)
      }
    }

    loadDashboard()
  }, [token])

  const activeProducts = products.filter(product => product.activo !== false)
  const lowStock = activeProducts.filter(product => Number(product.stock) <= 5)
  const totalSales = orders
    .filter(order => order.estado !== 'cancelado')
    .reduce((total, order) => total + Number(order.total || 0), 0)

  const formatCurrency = value =>
    new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ'
    }).format(value)

  if (loading) {
    return <div className="admin-loading">Cargando información del negocio...</div>
  }

  if (error) {
    return <div className="admin-dashboard-error">{error}</div>
  }

  return (
    <div className="admin-dashboard">
      <div className="admin-page-heading">
        <div>
          <h2>Resumen general</h2>
          <p>Bienvenido al centro de control de NexusCore Store.</p>
        </div>
        <span className="admin-date">
          {new Date().toLocaleDateString('es-GT', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })}
        </span>
      </div>

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-icon teal">▣</div>
          <span>Productos activos</span>
          <strong>{activeProducts.length}</strong>
          <small>En el catálogo</small>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-icon orange">⚠</div>
          <span>Inventario bajo</span>
          <strong>{lowStock.length}</strong>
          <small>Productos con 5 unidades o menos</small>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-icon blue">▤</div>
          <span>Pedidos recibidos</span>
          <strong>{orders.length}</strong>
          <small>Todos los registros</small>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-icon purple">Q</div>
          <span>Ventas registradas</span>
          <strong>{formatCurrency(totalSales)}</strong>
          <small>Excluye pedidos cancelados</small>
        </div>
      </div>

      <div className="admin-dashboard-section">
        <div className="admin-section-heading">
          <div>
            <h3>Pedidos recientes</h3>
            <p>Últimas órdenes registradas en la tienda.</p>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="admin-empty-state">
            Todavía no hay pedidos registrados.
          </div>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Cliente</th>
                  <th>Fecha</th>
                  <th>Total</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 5).map(order => (
                  <tr key={order.id}>
                    <td>#{order.id}</td>
                    <td>{order.nombre_cliente || 'Cliente'}</td>
                    <td>
                      {order.created_at
                        ? new Date(order.created_at).toLocaleDateString('es-GT')
                        : '—'}
                    </td>
                    <td>{formatCurrency(Number(order.total || 0))}</td>
                    <td>
                      <span className={`admin-order-status ${order.estado}`}>
                        {order.estado || 'pendiente'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="admin-dashboard-section">
        <div className="admin-section-heading">
          <div>
            <h3>Inventario por revisar</h3>
            <p>Productos que requieren atención por su bajo stock.</p>
          </div>
        </div>

        {lowStock.length === 0 ? (
          <div className="admin-empty-state">
            No hay productos con inventario bajo.
          </div>
        ) : (
          <div className="admin-low-stock-list">
            {lowStock.map(product => (
              <div className="admin-low-stock-item" key={product.id}>
                <div>
                  <strong>{product.nombre}</strong>
                  <span>Producto #{product.id}</span>
                </div>
                <span className="admin-stock-warning">
                  {product.stock} unidades
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default AdminDashboard
