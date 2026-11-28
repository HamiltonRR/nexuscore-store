
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Ruta principal
app.get('/', (req, res) => {
  res.json({
    message: 'NexusCore Store API funcionando correctamente'
  });
});

// Comprobar estado del servidor
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Backend conectado y funcionando'
  });
});

// Obtener productos desde Supabase
app.get('/api/products', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('productos')
      .select(`
        id,
        nombre,
        descripcion,
        precio,
        imagen,
        especificaciones,
        stock,
        categorias(nombre)
      `)
      .eq('activo', true)
      .order('id');

    if (error) throw error;

    const products = data.map(product => ({
      id: product.id,
      name: product.nombre,
      category: product.categorias?.nombre || 'Otros',
      price: Number(product.precio),
      image: product.imagen,
      description: product.descripcion,
      specifications: product.especificaciones,
      stock: product.stock
    }));

    res.json(products);
  } catch (error) {
    console.error('Error al obtener productos:', error.message);

    res.status(500).json({
      error: 'No se pudieron obtener los productos'
    });
  }
});

// Registrar un pedido
app.post('/api/orders', async (req, res) => {
  try {
    const { customer, shipping, payment, items } = req.body;

    // Validar datos recibidos
    if (!customer || !shipping || !payment || !Array.isArray(items)) {
      return res.status(400).json({
        error: 'Los datos del pedido están incompletos'
      });
    }

    if (items.length === 0) {
      return res.status(400).json({
        error: 'El pedido no contiene productos'
      });
    }

    // Validar cantidades e identificadores
    const validItems = items.every(item =>
      Number.isInteger(Number(item.id)) &&
      Number.isInteger(Number(item.quantity)) &&
      Number(item.id) > 0 &&
      Number(item.quantity) > 0
    );

    if (!validItems) {
      return res.status(400).json({
        error: 'Los productos o cantidades no son válidos'
      });
    }

    // Normalizar productos
    const orderItems = items.map(item => ({
      id: Number(item.id),
      quantity: Number(item.quantity)
    }));

    // Registrar mediante la función de Supabase
    const { data, error } = await supabase.rpc('crear_pedido', {
      p_customer: {
        name: customer.name,
        email: customer.email,
        phone: customer.phone
      },
      p_shipping: {
        department: shipping.department,
        municipality: shipping.municipality,
        address: shipping.address
      },
      p_payment: payment,
      p_items: orderItems
    });

    if (error) throw error;

    console.log('Pedido registrado correctamente:', data.order_id);

    return res.status(201).json({
      message: 'Pedido registrado correctamente',
      order: data
    });

  } catch (error) {
    console.error('Error al registrar pedido:', error.message);

    return res.status(400).json({
      error: error.message.includes('Stock insuficiente')
        ? error.message
        : 'No fue posible registrar el pedido. Verifica los datos e intenta nuevamente.'
    });
  }
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`NexusCore API ejecutándose en el puerto ${PORT}`);
});
