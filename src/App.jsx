
import { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation
} from 'react-router-dom';

import { products as localProducts } from './data/products';
import ProductDetail from './pages/ProductDetail';
import Checkout from './pages/Checkout';

import AdminLogin from './pages/AdminLogin';
import AdminLayout from './components/AdminLayout';
import AdminDashboard from './pages/AdminDashboard';
import AdminProducts from './pages/AdminProducts';
import AdminOrders from './pages/AdminOrders';

import './App.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const categories = [
  'Todos',
  'Laptops',
  'Computadoras',
  'Monitores',
  'Periféricos',
  'Accesorios'
];

function formatPrice(price) {
  return `Q${Number(price || 0).toLocaleString('es-GT')}`;
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

function AppContent() {
  const location = useLocation();
  const isAdminPath = location.pathname.startsWith('/admin');

  const [products, setProducts] = useState(localProducts);
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [adminToken, setAdminToken] = useState(
    () => sessionStorage.getItem('nexuscore_admin_token') || ''
  );

  // Obtener productos desde el backend
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch(`${API_URL}/api/products`);

        if (!response.ok) {
          throw new Error('No se pudieron cargar los productos');
        }

        const data = await response.json();
        setProducts(data);
        console.log('Productos cargados desde Supabase:', data);
      } catch (error) {
        console.error('Error al conectar con el backend:', error);
        console.log('Se utilizarán los productos locales como respaldo.');
      }
    };

    fetchProducts();
  }, []);

  const filteredProducts = products.filter(product =>
    (category === 'Todos' || product.category === category) &&
    product.name.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (product, quantity = 1) => {
    setCart(currentCart => {
      const existing = currentCart.find(
        item => item.id === product.id
      );

      if (existing) {
        return currentCart.map(item =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }

      return [...currentCart, { ...product, quantity }];
    });

    setCartOpen(true);
  };

  const changeQuantity = (id, amount) => {
    setCart(currentCart =>
      currentCart
        .map(item =>
          item.id === id
            ? { ...item, quantity: item.quantity + amount }
            : item
        )
        .filter(item => item.quantity > 0)
    );
  };

  const removeFromCart = (id) => {
    setCart(currentCart =>
      currentCart.filter(item => item.id !== id)
    );
  };

  const totalItems = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const subtotal = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  // Confirmación de pedido
  const confirmOrder = async (customerData) => {
    const orderData = {
      customer: {
        name: customerData.name,
        email: customerData.email,
        phone: customerData.phone
      },
      shipping: {
        department: customerData.department,
        municipality: customerData.municipality,
        address: customerData.address
      },
      payment: customerData.payment,
      items: cart.map(item => ({
        id: item.id,
        quantity: item.quantity
      }))
    };

    const response = await fetch(`${API_URL}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(orderData)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'No se pudo registrar el pedido');
    }

    setCart([]);
    setCartOpen(false);

    return data.order;
  };


  // Confirmar pago de PayPal y registrar el pedido
  const confirmPaypalOrder = async (orderID, customerData) => {
    const response = await fetch(`${API_URL}/api/paypal/capture-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        orderID,
        customer: {
          name: customerData.name,
          email: customerData.email,
          phone: customerData.phone
        },
        shipping: {
          department: customerData.department,
          municipality: customerData.municipality,
          address: customerData.address
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'No se pudo confirmar el pago de PayPal');
    }

    setCart([]);
    setCartOpen(false);

    return data.order;
  };


  // Guardar sesión administrativa
  const handleAdminLogin = (token) => {
    sessionStorage.setItem('nexuscore_admin_token', token);
    setAdminToken(token);
  };

  // Cerrar sesión administrativa
  const handleAdminLogout = async () => {
    try {
      if (adminToken) {
        await fetch(`${API_URL}/api/admin/logout`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${adminToken}`
          }
        });
      }
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    } finally {
      sessionStorage.removeItem('nexuscore_admin_token');
      setAdminToken('');
    }
  };

  return (
    <div className="store">

      {/* INTERFAZ PÚBLICA */}
      {!isAdminPath && (
        <>
          <div className="topbar">
            Envíos a toda Guatemala · Tecnología al mejor precio
          </div>

          <header className="header">
            <Link className="logo" to="/">
              <span className="logo-icon">N</span>
              <span>
                NEXUS<span>CORE</span>
                <small>STORE</small>
              </span>
            </Link>

            <div className="search">
              <input
                type="text"
                placeholder="¿Qué tecnología estás buscando?"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <button aria-label="Buscar">⌕</button>
            </div>

            <button
              className="cart cart-trigger"
              onClick={() => setCartOpen(true)}
            >
              <span>🛒</span>
              <div>
                <small>Mi carrito</small>
                <strong>{totalItems} productos</strong>
              </div>
              <span className="cart-total">
                {formatPrice(subtotal)}
              </span>
            </button>
          </header>

          <nav className="navigation">
            {categories.map(item => (
              <button
                key={item}
                className={category === item ? 'active' : ''}
                onClick={() => {
                  setCategory(item);

                  if (window.location.pathname !== '/') {
                    window.location.href = '/';
                  }
                }}
              >
                {item}
              </button>
            ))}
          </nav>
        </>
      )}

      <Routes>

        {/* TIENDA PÚBLICA */}

        <Route
          path="/"
          element={
            <>
              <section className="hero">
                <div className="hero-content">
                  <span className="eyebrow">
                    NUEVA GENERACIÓN TECNOLÓGICA
                  </span>

                  <h1>
                    La tecnología que impulsa tu mundo.
                  </h1>

                  <p>
                    Descubre computadoras, componentes y accesorios
                    diseñados para llevar tu experiencia al siguiente nivel.
                  </p>

                  <button
                    className="hero-button"
                    onClick={() =>
                      document.getElementById('catalogo')?.scrollIntoView({
                        behavior: 'smooth'
                      })
                    }
                  >
                    Explorar productos →
                  </button>
                </div>

                <div className="hero-decoration">
                  <div className="chip">N</div>
                  <span>POWER YOUR DIGITAL WORLD</span>
                </div>
              </section>

              <section className="catalog" id="catalogo">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">NUESTRO CATÁLOGO</span>
                    <h2>Productos destacados</h2>
                    <p>Encuentra la tecnología que necesitas.</p>
                  </div>

                  <span className="product-count">
                    {filteredProducts.length} productos
                  </span>
                </div>

                <div className="products">
                  {filteredProducts.map(product => (
                    <article className="product-card" key={product.id}>
                      <div className="product-image">
                        <img src={product.image} alt={product.name} />
                        <span className="product-tag">DESTACADO</span>
                      </div>

                      <div className="product-info">
                        <small>{product.category}</small>
                        <h3>{product.name}</h3>
                        <strong>{formatPrice(product.price)}</strong>

                        <button onClick={() => addToCart(product)}>
                          + Agregar al carrito
                        </button>

                        <Link
                          to={`/producto/${product.id}`}
                          className="product-details-link"
                        >
                          Ver detalles del producto →
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>

                {filteredProducts.length === 0 && (
                  <p className="empty">
                    No encontramos productos con esa búsqueda.
                  </p>
                )}
              </section>
            </>
          }
        />

        {/* DETALLE DE PRODUCTO */}
        <Route
          path="/producto/:id"
          element={
            <ProductDetail
              products={products}
              addToCart={addToCart}
            />
          }
        />

        {/* FINALIZACIÓN DE COMPRA */}
   <Route
          path="/checkout"
          element={
            <Checkout
              cart={cart}
              subtotal={subtotal}
              onConfirm={confirmOrder}
              onPaypalConfirm={confirmPaypalOrder}
            />
          }
        />

        {/* ACCESO ADMINISTRATIVO */}
        <Route
          path="/admin/login"
          element={
            adminToken
              ? <Navigate to="/admin" replace />
              : <AdminLogin onLogin={handleAdminLogin} />
          }
        />

        {/* RUTAS PROTEGIDAS DEL PANEL ADMINISTRATIVO */}
        <Route
          path="/admin"
          element={
            adminToken
              ? <AdminLayout onLogout={handleAdminLogout} />
              : <Navigate to="/admin/login" replace />
          }
        >
          <Route
            index
            element={<AdminDashboard token={adminToken} />}
          />

          <Route
            path="productos"
            element={<AdminProducts token={adminToken} />}
          />

          <Route
            path="pedidos"
            element={<AdminOrders token={adminToken} />}
          />
        </Route>

      </Routes>

      {/* PIE DE PÁGINA PÚBLICO */}
      {!isAdminPath && (
        <footer>
  <div className="logo footer-logo">
    <span className="logo-icon">N</span>
    NEXUS<span>CORE</span>
  </div>

  <p>
    © 2026 NexusCore Store · Tecnología para todos.
  </p>

  <Link to="/admin/login" className="admin-access-link">
    Acceso administrativo
  </Link>
</footer>
      )}

      {/* CARRITO LATERAL */}
      {!isAdminPath && cartOpen && (
        <div
          className="cart-overlay"
          onClick={() => setCartOpen(false)}
        >
          <aside
            className="cart-drawer"
            onClick={event => event.stopPropagation()}
          >
            <div className="cart-header">
              <div>
                <h2>Mi carrito</h2>
                <small>
                  {totalItems} artículos seleccionados
                </small>
              </div>

              <button
                className="close-cart"
                onClick={() => setCartOpen(false)}
                aria-label="Cerrar carrito"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="cart-empty">
                <span>🛒</span>
                <h3>Tu carrito está vacío</h3>
                <p>
                  ¡Explora nuestros productos y encuentra lo que necesitas!
                </p>

                <button onClick={() => setCartOpen(false)}>
                  Seguir comprando
                </button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map(item => (
                    <div className="cart-item" key={item.id}>
                      <img src={item.image} alt={item.name} />

                      <div className="cart-item-info">
                        <h3>{item.name}</h3>

                        <strong>
                          {formatPrice(item.price * item.quantity)}
                        </strong>

                        <div className="quantity-controls">
                          <button
                            onClick={() => changeQuantity(item.id, -1)}
                            aria-label="Disminuir cantidad"
                          >
                            −
                          </button>

                          <span>{item.quantity}</span>

                          <button
                            onClick={() => changeQuantity(item.id, 1)}
                            aria-label="Aumentar cantidad"
                          >
                            +
                          </button>

                          <button
                            className="remove-item"
                            onClick={() => removeFromCart(item.id)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cart-summary">
                  <div className="summary-row">
                    <span>Subtotal</span>
                    <strong>{formatPrice(subtotal)}</strong>
                  </div>

                  <div className="summary-row">
                    <span>Envío</span>
                    <span>Por calcular</span>
                  </div>

                  <div className="summary-total">
                    <span>Total parcial</span>
                    <strong>{formatPrice(subtotal)}</strong>
                  </div>

                  <Link
                    to="/checkout"
                    className="checkout-button"
                    onClick={() => setCartOpen(false)}
                  >
                    Continuar con la compra →
                  </Link>

                  <button
                    className="continue-button"
                    onClick={() => setCartOpen(false)}
                  >
                    Seguir comprando
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

    </div>
  );
}

export default App;
