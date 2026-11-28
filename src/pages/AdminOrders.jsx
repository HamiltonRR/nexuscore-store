
import { useCallback, useEffect, useState } from 'react'
import './AdminOrders.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const formatCurrency = (value) =>
  new Intl.NumberFormat('es-GT', {
    style: 'currency',
    currency: 'GTQ',
  }).format(Number(value || 0))

const formatDate = (value) => {
  if (!value) return 'Fecha no disponible'

  return new Date(value).toLocaleString('es-GT', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

const statusLabels = {
  pendiente: 'Pendiente',
  confirmado: 'Confirmado',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
}

const statusOptions = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'confirmado', label: 'Confirmado' },
  { value: 'enviado', label: 'Enviado' },
  { value: 'entregado', label: 'Entregado' },
  { value: 'cancelado', label: 'Cancelado' },
]

function AdminOrders({ token }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [expandedOrder, setExpandedOrder] = useState(null)
  const [updatingOrderId, setUpdatingOrderId] = useState(null)
  const [updateMessage, setUpdateMessage] = useState('')

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const response = await fetch(`${API_URL}/api/admin/orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'No se pudieron cargar los pedidos')
      }

      setOrders(
        Array.isArray(data)
          ? data
          : data.orders || data.pedidos || []
      )
    } catch (err) {
      setError(err.message || 'Error al cargar los pedidos')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const handleStatusChange = async (order, newStatus) => {
    if (newStatus === order.estado) return

    const currentLabel = statusLabels[order.estado] || order.estado
    const newLabel = statusLabels[newStatus] || newStatus

    const confirmed = window.confirm(
      `¿Deseas cambiar el pedido #${order.id} de "${currentLabel}" a "${newLabel}"?`
    )

    if (!confirmed) return

    try {
      setUpdatingOrderId(order.id)
      setUpdateMessage('')
      setError('')

      const response = await fetch(
        `${API_URL}/api/admin/orders/${order.id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            estado: newStatus,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'No se pudo actualizar el estado')
      }

      setOrders((previousOrders) =>
        previousOrders.map((item) =>
          item.id === order.id
            ? { ...item, estado: newStatus }
            : item
        )
      )

      setUpdateMessage(
        `El pedido #${order.id} ahora está "${newLabel}".`
      )
    } catch (err) {
      setError(err.message || 'Error al actualizar el pedido')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  const filteredOrders = orders.filter((order) => {
    const searchText = search.toLowerCase()

    const matchesSearch =
      String(order.id).includes(searchText) ||
      (order.nombre_cliente || '').toLowerCase().includes(searchText) ||
      (order.correo || '').toLowerCase().includes(searchText)

    const matchesStatus =
      statusFilter === 'todos' ||
      order.estado === statusFilter

    return matchesSearch && matchesStatus
  })

  const getStatusClass = (status) => {
    return `order-status status-${status || 'pendiente'}`
  }

  return (
    <section className="admin-orders">
      <div className="admin-orders-header">
        <div>
          <h1>Gestión de pedidos</h1>
          <p>Consulta y administra los pedidos registrados en NexusCore Store.</p>
        </div>

        <button
          className="orders-refresh-button"
          onClick={loadOrders}
          disabled={loading || updatingOrderId !== null}
        >
          {loading ? 'Actualizando...' : 'Actualizar pedidos'}
        </button>
      </div>

      <div className="orders-summary">
        <div className="orders-summary-card">
          <span>Total de pedidos</span>
          <strong>{orders.length}</strong>
        </div>

        <div className="orders-summary-card">
          <span>Pendientes</span>
          <strong>
            {orders.filter((order) => order.estado === 'pendiente').length}
          </strong>
        </div>

        <div className="orders-summary-card">
          <span>Entregados</span>
          <strong>
            {orders.filter((order) => order.estado === 'entregado').length}
          </strong>
        </div>

        <div className="orders-summary-card">
          <span>Cancelados</span>
          <strong>
            {orders.filter((order) => order.estado === 'cancelado').length}
          </strong>
        </div>
      </div>

      <div className="orders-filters">
        <input
          type="text"
          placeholder="Buscar por pedido, cliente o correo..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="todos">Todos los estados</option>
          <option value="pendiente">Pendientes</option>
          <option value="confirmado">Confirmados</option>
          <option value="enviado">Enviados</option>
          <option value="entregado">Entregados</option>
          <option value="cancelado">Cancelados</option>
        </select>
      </div>

      {error && (
        <div className="orders-error">
          {error}
          <button onClick={loadOrders}>Reintentar</button>
        </div>
      )}

      {updateMessage && (
        <div className="orders-success">
          {updateMessage}
        </div>
      )}

      {loading ? (
        <div className="orders-message">Cargando pedidos...</div>
      ) : filteredOrders.length === 0 ? (
        <div className="orders-message">
          No se encontraron pedidos.
        </div>
      ) : (
        <div className="orders-list">
          {filteredOrders.map((order) => {
            const details = Array.isArray(order.detalle_pedido)
              ? order.detalle_pedido
              : []

            const isExpanded = expandedOrder === order.id
            const isUpdating = updatingOrderId === order.id

            return (
              <article className="order-card" key={order.id}>
                <div className="order-card-main">
                  <div className="order-main-info">
                    <span className="order-number">
                      Pedido #{order.id}
                    </span>

                    <span className={getStatusClass(order.estado)}>
                      {statusLabels[order.estado] || order.estado}
                    </span>

                    <span className="order-date">
                      {formatDate(order.created_at)}
                    </span>
                  </div>

                  <div className="order-customer">
                    <strong>{order.nombre_cliente || 'Cliente sin nombre'}</strong>
                    <span>{order.correo || 'Sin correo'}</span>
                    <span>{order.telefono || 'Sin teléfono'}</span>
                  </div>

                  <div className="order-total">
                    <span>Total del pedido</span>
                    <strong>{formatCurrency(order.total)}</strong>
                  </div>

                  <button
                    className="order-details-button"
                    onClick={() =>
                      setExpandedOrder(isExpanded ? null : order.id)
                    }
                  >
                    {isExpanded ? 'Ocultar detalles' : 'Ver detalles'}
                  </button>
                </div>

                {isExpanded && (
                  <div className="order-expanded">
                    <div className="order-detail-section">
                      <h3>Información del cliente</h3>
                      <p><strong>Nombre:</strong> {order.nombre_cliente || 'No disponible'}</p>
                      <p><strong>Correo:</strong> {order.correo || 'No disponible'}</p>
                      <p><strong>Teléfono:</strong> {order.telefono || 'No disponible'}</p>
                      <p><strong>Departamento:</strong> {order.departamento || 'No disponible'}</p>
                      <p><strong>Municipio:</strong> {order.municipio || 'No disponible'}</p>
                      <p><strong>Dirección:</strong> {order.direccion || 'No disponible'}</p>
                    </div>

                    <div className="order-detail-section">
                      <h3>Información del pedido</h3>
                      <p><strong>Método de pago:</strong> {order.metodo_pago || 'No especificado'}</p>
                      <p><strong>Estado actual:</strong> {statusLabels[order.estado] || order.estado}</p>
                      <p><strong>Subtotal:</strong> {formatCurrency(order.subtotal)}</p>
                      <p><strong>Total:</strong> {formatCurrency(order.total)}</p>

                      <div className="order-status-editor">
                        <label htmlFor={`order-status-${order.id}`}>
                          Cambiar estado del pedido
                        </label>

                        <select
                          id={`order-status-${order.id}`}
                          value={order.estado || 'pendiente'}
                          disabled={isUpdating || updatingOrderId !== null}
                          onChange={(e) =>
                            handleStatusChange(order, e.target.value)
                          }
                        >
                          {statusOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>

                        {isUpdating && (
                          <span className="order-updating-message">
                            Actualizando estado...
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="order-detail-section order-products-section">
                      <h3>Productos del pedido</h3>

                      {details.length === 0 ? (
                        <p>No hay detalles de productos disponibles.</p>
                      ) : (
                        <div className="order-products-table-wrapper">
                          <table className="order-products-table">
                            <thead>
                              <tr>
                                <th>Producto</th>
                                <th>Precio</th>
                                <th>Cantidad</th>
                                <th>Subtotal</th>
                              </tr>
                            </thead>

                            <tbody>
                              {details.map((item) => (
                                <tr key={item.id}>
                                  <td>{item.nombre_producto}</td>
                                  <td>{formatCurrency(item.precio_unitario)}</td>
                                  <td>{item.cantidad}</td>
                                  <td>{formatCurrency(item.subtotal)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <p className="orders-status-notice">
                      Los cambios de estado se guardan en la base de datos.
                      La actualización del estado no modifica nuevamente el inventario.
                    </p>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default AdminOrders
