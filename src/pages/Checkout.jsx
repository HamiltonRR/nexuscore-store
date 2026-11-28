
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Checkout.css';

function Checkout({ cart, subtotal, onConfirm }) {
  const navigate = useNavigate();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    department: '',
    municipality: '',
    address: '',
    payment: 'Transferencia bancaria'
  });

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (cart.length === 0) {
      alert('Tu carrito está vacío.');
      navigate('/');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const order = await onConfirm(form);

      alert(
        `¡Gracias por tu compra, ${form.name}!\n\n` +
        `Tu pedido ha sido registrado correctamente.\n` +
        `Número de pedido: ${order.order_id}\n` +
        `Total: Q${Number(order.total).toLocaleString('es-GT')}\n\n` +
        `Estado: ${order.status}`
      );

      navigate('/');
    } catch (err) {
      setError(err.message || 'Ocurrió un error al registrar tu pedido.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="checkout-empty">
        <h2>Tu carrito está vacío</h2>
        <button onClick={() => navigate('/')}>
          Volver a la tienda
        </button>
      </div>
    );
  }

  const formatPrice = price =>
    `Q${Number(price).toLocaleString('es-GT')}`;

  return (
    <main className="checkout-page">
      <button
        className="back-button"
        onClick={() => navigate('/')}
      >
        ← Volver a la tienda
      </button>

      <h1>Finalizar compra</h1>
      <p>Completa tus datos para registrar tu pedido.</p>

      <div className="checkout-container">
        <form
          className="checkout-form"
          onSubmit={handleSubmit}
        >
          <h2>Datos del cliente</h2>

          <label>Nombre completo</label>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            required
            placeholder="Tu nombre completo"
          />

          <label>Correo electrónico</label>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            required
            placeholder="correo@ejemplo.com"
          />

          <label>Teléfono</label>
          <input
            name="phone"
            value={form.phone}
            onChange={handleChange}
            required
            placeholder="Número de teléfono"
          />

          <h2>Dirección de entrega</h2>

          <label>Departamento</label>
          <input
            name="department"
            value={form.department}
            onChange={handleChange}
            required
            placeholder="Ej. Guatemala"
          />

          <label>Municipio</label>
          <input
            name="municipality"
            value={form.municipality}
            onChange={handleChange}
            required
            placeholder="Ej. Villa Canales"
          />

          <label>Dirección completa</label>
          <textarea
            name="address"
            value={form.address}
            onChange={handleChange}
            required
            placeholder="Zona, colonia, calle y referencias"
          />

          <h2>Método de pago</h2>

          <select
            name="payment"
            value={form.payment}
            onChange={handleChange}
          >
            <option>Transferencia bancaria</option>
            <option>Pago contra entrega</option>
          </select>

          {error && (
            <p className="checkout-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="confirm-order-button"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Registrando pedido...'
              : 'Confirmar pedido'}
          </button>
        </form>

        <aside className="checkout-summary">
          <h2>Resumen de tu pedido</h2>

          {cart.map(item => (
            <div className="checkout-product" key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <small>Cantidad: {item.quantity}</small>
              </div>

              <span>
                {formatPrice(item.price * item.quantity)}
              </span>
            </div>
          ))}

          <div className="checkout-total">
            <span>Subtotal</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>

          <p>El costo de envío se calculará posteriormente.</p>
        </aside>
      </div>
    </main>
  );
}

export default Checkout;
