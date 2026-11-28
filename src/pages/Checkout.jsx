
import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { PayPalButtons } from '@paypal/react-paypal-js';
import './Checkout.css';
import './OrderConfirmation.css';

const WHATSAPP_NUMBER = '50234818181';
const STORE_EMAIL = '2025121@uregionalregion2.edu.gt';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function Checkout({ cart, subtotal, onConfirm, onPaypalConfirm }) {
  const navigate = useNavigate();
  const formRef = useRef(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    department: '',
    municipality: '',
    address: '',
    payment: 'Transferencia bancaria'
  });

  // Validar los datos obligatorios del cliente
  const customerDataValid = () => {
    if (!formRef.current) return false;

    const requiredFields = [
      'name',
      'email',
      'phone',
      'department',
      'municipality',
      'address'
    ];

    return requiredFields.every(field => {
      const input = formRef.current.elements[field];

      return input && input.value.trim() !== '' && input.checkValidity();
    });
  };

  const isCustomerValid = customerDataValid();

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });

    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formRef.current.reportValidity()) return;

    if (cart.length === 0) {
      alert('Tu carrito está vacío.');
      navigate('/');
      return;
    }

    const orderItems = cart.map(item => ({ ...item }));

    setIsSubmitting(true);
    setError('');

    try {
      const order = await onConfirm(form);

      setConfirmation({
        order,
        customer: { ...form },
        items: orderItems,
        subtotal: order.subtotal ?? subtotal
      });
    } catch (err) {
      setError(err.message || 'Ocurrió un error al registrar tu pedido.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Crear orden de PayPal
  const createPaypalOrder = async () => {
    if (!customerDataValid()) {
      formRef.current.reportValidity();
      throw new Error('Completa correctamente todos tus datos antes de pagar.');
    }

    if (cart.length === 0) {
      throw new Error('Tu carrito está vacío.');
    }

    setIsSubmitting(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/paypal/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          items: cart.map(item => ({
            id: item.id,
            quantity: item.quantity
          }))
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'No se pudo crear la orden de PayPal.');
      }

      return data.id;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  // Capturar el pago aprobado por el comprador
  const handlePaypalApprove = async (data) => {
    const orderItems = cart.map(item => ({ ...item }));

    const paypalCustomer = {
      ...form,
      payment: 'PayPal Sandbox'
    };

    setIsSubmitting(true);
    setError('');

    try {
      const order = await onPaypalConfirm(data.orderID, paypalCustomer);

      setConfirmation({
        order,
        customer: paypalCustomer,
        items: orderItems,
        subtotal: order.subtotal ?? subtotal
      });
    } catch (err) {
      setError(err.message || 'No se pudo confirmar el pago de PayPal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatPrice = price =>
    `Q${Number(price || 0).toLocaleString('es-GT')}`;

  // Pantalla de confirmación
  if (confirmation) {
    const { order, customer, items, subtotal: orderSubtotal } = confirmation;

    const message = [
      '¡Hola, NexusCore Store!',
      '',
      'He registrado un pedido en su tienda.',
      '',
      `Pedido: #${order.order_id}`,
      `Cliente: ${customer.name}`,
      `Correo: ${customer.email}`,
      `Teléfono: ${customer.phone}`,
      '',
      'Productos:',
      ...items.map(item =>
        `- ${item.name} x${item.quantity} - ${formatPrice(item.price * item.quantity)}`
      ),
      '',
      `Subtotal: ${formatPrice(orderSubtotal)}`,
      `Total: ${formatPrice(order.total)}`,
      `Método de pago: ${customer.payment}`,
      '',
      `Dirección: ${customer.address}, ${customer.municipality}, ${customer.department}`,
      '',
      `Estado del pedido: ${order.status}`
    ].join('\n');

    const whatsappUrl =
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    const emailSubject =
      `Nuevo pedido #${order.order_id} - NexusCore Store`;

    const emailUrl =
      `mailto:${STORE_EMAIL}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(message)}`;

    return (
      <main className="order-confirmation-page">
        <section className="order-confirmation-card">
          <div className="confirmation-icon">✓</div>

          <span className="confirmation-eyebrow">
            NEXUSCORE STORE
          </span>

          <h1>¡Pedido registrado correctamente!</h1>

          <p className="confirmation-description">
            Gracias por tu compra, {customer.name}.
            Tu pedido ha sido guardado correctamente.
          </p>

          <div className="confirmation-order-number">
            <span>Número de pedido</span>
            <strong>#{order.order_id}</strong>
          </div>

          <div className="confirmation-total">
            <span>Total de tu pedido</span>
            <strong>{formatPrice(order.total)}</strong>
          </div>

          <div className="confirmation-details">
            <h2>Resumen de compra</h2>

            {items.map(item => (
              <div className="confirmation-product" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <small>Cantidad: {item.quantity}</small>
                </div>

                <span>
                  {formatPrice(item.price * item.quantity)}
                </span>
              </div>
            ))}

            <div className="confirmation-subtotal">
              <span>Subtotal</span>
              <strong>{formatPrice(orderSubtotal)}</strong>
            </div>

            <div className="confirmation-customer">
              <p><strong>Cliente:</strong> {customer.name}</p>
              <p><strong>Correo:</strong> {customer.email}</p>
              <p><strong>Teléfono:</strong> {customer.phone}</p>
              <p><strong>Pago:</strong> {customer.payment}</p>
              <p><strong>Estado:</strong> {order.status}</p>
            </div>
          </div>

          <div className="confirmation-contact">
            <h2>Notifica tu pedido</h2>

            <p>
              Puedes enviar los detalles de tu compra a NexusCore Store
              mediante cualquiera de estos canales.
            </p>

            <a
              className="confirmation-whatsapp"
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Enviar por WhatsApp
            </a>

            <a
              className="confirmation-email"
              href={emailUrl}
            >
              Enviar por correo electrónico
            </a>
          </div>

          <button
            className="confirmation-home-button"
            onClick={() => navigate('/')}
          >
            Volver a la tienda
          </button>
        </section>
      </main>
    );
  }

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

  return (
    <main className="checkout-page">
      <button
        className="back-button"
        type="button"
        onClick={() => navigate('/')}
      >
        ← Volver a la tienda
      </button>

      <h1>Finalizar compra</h1>
      <p>Completa tus datos para registrar tu pedido.</p>

      <div className="checkout-container">
        <form
          ref={formRef}
          className="checkout-form"
          onSubmit={handleSubmit}
          noValidate={false}
        >
          <h2>Datos del cliente</h2>

          <label htmlFor="checkout-name">Nombre completo</label>
          <input
            id="checkout-name"
            name="name"
            value={form.name}
            onChange={handleChange}
            required
            minLength={3}
            placeholder="Tu nombre completo"
            autoComplete="name"
          />

          <label htmlFor="checkout-email">Correo electrónico</label>
          <input
            id="checkout-email"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            required
            placeholder="correo@ejemplo.com"
            autoComplete="email"
          />

          <label htmlFor="checkout-phone">Teléfono</label>
          <input
            id="checkout-phone"
            type="tel"
            name="phone"
            value={form.phone}
            onChange={handleChange}
            required
            minLength={8}
            placeholder="Número de teléfono"
            autoComplete="tel"
          />

          <h2>Dirección de entrega</h2>

          <label htmlFor="checkout-department">Departamento</label>
          <input
            id="checkout-department"
            name="department"
            value={form.department}
            onChange={handleChange}
            required
            placeholder="Ej. Guatemala"
            autoComplete="address-level1"
          />

          <label htmlFor="checkout-municipality">Municipio</label>
          <input
            id="checkout-municipality"
            name="municipality"
            value={form.municipality}
            onChange={handleChange}
            required
            placeholder="Ej. Villa Canales"
            autoComplete="address-level2"
          />

          <label htmlFor="checkout-address">Dirección completa</label>
          <textarea
            id="checkout-address"
            name="address"
            value={form.address}
            onChange={handleChange}
            required
            minLength={5}
            placeholder="Zona, colonia, calle y referencias"
            autoComplete="street-address"
          />

          <h2>Método de pago</h2>

          <select
            name="payment"
            value={form.payment}
            onChange={handleChange}
            disabled={!isCustomerValid || isSubmitting}
            aria-describedby="payment-hint"
          >
            <option>Transferencia bancaria</option>
            <option>Pago contra entrega</option>
            <option>PayPal Sandbox</option>
          </select>

          {!isCustomerValid && (
            <p className="payment-hint" id="payment-hint">
              Completa correctamente tus datos y dirección para habilitar
              los métodos de pago.
            </p>
          )}

          {error && (
            <p className="checkout-error" role="alert">
              {error}
            </p>
          )}

          {isCustomerValid && form.payment === 'PayPal Sandbox' ? (
            <div className="paypal-checkout">
              <h2>Pago seguro con PayPal</h2>

              <p>
                Serás redirigido al entorno de pruebas de PayPal
                para autorizar tu pago en dólares.
              </p>

              <PayPalButtons
                style={{
                  layout: 'vertical',
                  color: 'gold',
                  shape: 'rect',
                  label: 'paypal'
                }}
                disabled={isSubmitting}
                createOrder={createPaypalOrder}
                onApprove={handlePaypalApprove}
                onCancel={() => {
                  setError('Has cancelado el pago. Tu pedido no fue registrado.');
                }}
                onError={(err) => {
                  console.error('Error de PayPal:', err);
                  setError('Ocurrió un problema con PayPal. Intenta nuevamente.');
                }}
              />
            </div>
          ) : isCustomerValid ? (
            <button
              className="confirm-order-button"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Registrando pedido...' : 'Confirmar pedido'}
            </button>
          ) : null}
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

          {form.payment === 'PayPal Sandbox' && (
            <p>
              El importe se procesará en USD utilizando la conversión
              de prueba configurada en el servidor.
            </p>
          )}
        </aside>
      </div>
    </main>
  );
}

export default Checkout;
