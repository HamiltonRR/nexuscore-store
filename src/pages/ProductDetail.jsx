
import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { products } from '../data/products';
import './ProductDetail.css';

function ProductDetail({ addToCart }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const product = products.find(item => item.id === Number(id));
  const [quantity, setQuantity] = useState(1);

  if (!product) {
    return (
      <div className="not-found">
        <h2>Producto no encontrado</h2>
        <button onClick={() => navigate('/')}>
          Volver al inicio
        </button>
      </div>
    );
  }

  const formatPrice = price =>
    `Q${price.toLocaleString('es-GT')}`;

  const handleAdd = () => {
    addToCart(product, quantity);
  };

  return (
    <main className="detail-page">
      <button className="back-button" onClick={() => navigate('/')}>
        ← Volver al catálogo
      </button>

      <div className="detail-container">
        <div className="detail-image">
          <img src={product.image} alt={product.name} />
          <span className="detail-tag">NEXUSCORE STORE</span>
        </div>

        <div className="detail-info">
          <span className="detail-category">{product.category}</span>

          <h1>{product.name}</h1>

          <p className="detail-description">
            {product.description}
          </p>

          <div className="detail-price">
            {formatPrice(product.price)}
          </div>

          <div className="detail-stock">
            <span className="stock-dot"></span>
            {product.stock > 0
              ? `${product.stock} unidades disponibles`
              : 'Agotado'}
          </div>

          <div className="detail-purchase">
            <div className="detail-quantity">
              <button
                onClick={() => setQuantity(q => Math.max(1, q - 1))}
                disabled={quantity <= 1}
              >
                −
              </button>

              <span>{quantity}</span>

              <button
                onClick={() =>
                  setQuantity(q => Math.min(product.stock, q + 1))
                }
                disabled={quantity >= product.stock}
              >
                +
              </button>
            </div>

            <button
              className="detail-add-button"
              disabled={product.stock <= 0}
              onClick={handleAdd}
            >
              Agregar al carrito
            </button>
          </div>

          <div className="detail-benefits">
            <p>✓ Productos seleccionados de tecnología</p>
            <p>✓ Atención al cliente en Guatemala</p>
            <p>✓ Opciones de entrega por confirmar</p>
          </div>
        </div>
      </div>

      <section className="specifications">
        <span className="eyebrow">INFORMACIÓN TÉCNICA</span>
        <h2>Especificaciones del producto</h2>

        <div className="spec-list">
          {Object.entries(product.specifications).map(
            ([key, value]) => (
              <div className="spec-row" key={key}>
                <strong>{key}</strong>
                <span>{value}</span>
              </div>
            )
          )}
        </div>
      </section>
    </main>
  );
}

export default ProductDetail;
