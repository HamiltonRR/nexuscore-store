
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import crypto from 'crypto';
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

// =====================================================
// AUTENTICACIÓN ADMINISTRATIVA
// =====================================================

const adminSessions = new Map();
const SESSION_DURATION = 8 * 60 * 60 * 1000;

function safeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }

  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);

  if (bufferA.length !== bufferB.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufferA, bufferB);
}

function requireAdmin(req, res, next) {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ')
    ? authorization.slice(7)
    : '';

  const session = adminSessions.get(token);

  if (!session || session.expiresAt < Date.now()) {
    adminSessions.delete(token);

    return res.status(401).json({
      error: 'Sesión administrativa inválida o expirada'
    });
  }

  next();
}

// Iniciar sesión administrativa
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;

  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) {
    return res.status(503).json({
      error: 'La autenticación administrativa no está configurada'
    });
  }

  const validUsername = safeCompare(
    username,
    process.env.ADMIN_USERNAME
  );

  const validPassword = safeCompare(
    password,
    process.env.ADMIN_PASSWORD
  );

  if (!validUsername || !validPassword) {
    return res.status(401).json({
      error: 'Usuario o contraseña incorrectos'
    });
  }

  // Limpiar sesiones vencidas
  for (const [token, session] of adminSessions.entries()) {
    if (session.expiresAt < Date.now()) {
      adminSessions.delete(token);
    }
  }

  const token = crypto.randomBytes(32).toString('hex');

  adminSessions.set(token, {
    expiresAt: Date.now() + SESSION_DURATION
  });

  res.json({
    message: 'Inicio de sesión correcto',
    token,
    expiresIn: SESSION_DURATION
  });
});

// Cerrar sesión
app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const token = req.headers.authorization.slice(7);

  adminSessions.delete(token);

  res.json({
    message: 'Sesión cerrada correctamente'
  });
});

// =====================================================
// RUTAS GENERALES
// =====================================================

app.get('/', (req, res) => {
  res.json({
    message: 'NexusCore Store API funcionando correctamente'
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Backend conectado y funcionando'
  });
});

// =====================================================
// PRODUCTOS PÚBLICOS
// =====================================================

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

// =====================================================
// ADMINISTRACIÓN DE PRODUCTOS
// =====================================================

// Consultar todos los productos, incluidos inactivos
app.get('/api/admin/products', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('productos')
      .select('*, categorias(nombre)')
      .order('id');

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Error al consultar productos:', error.message);

    res.status(500).json({
      error: 'No se pudieron consultar los productos'
    });
  }
});

// Consultar categorías
app.get('/api/admin/categories', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('categorias')
      .select('id, nombre')
      .order('nombre');

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Error al consultar categorías:', error.message);

    res.status(500).json({
      error: 'No se pudieron consultar las categorías'
    });
  }
});

// Crear producto
app.post('/api/admin/products', requireAdmin, async (req, res) => {
  try {
    const {
      nombre,
      descripcion,
      precio,
      imagen,
      especificaciones,
      stock,
      categoria_id
    } = req.body;

    if (
      !nombre?.trim() ||
      !Number.isFinite(Number(precio)) ||
      Number(precio) < 0 ||
      !Number.isInteger(Number(stock)) ||
      Number(stock) < 0
    ) {
      return res.status(400).json({
        error: 'Nombre, precio o stock no válidos'
      });
    }

    const newProduct = {
      nombre: nombre.trim(),
      descripcion: descripcion || '',
      precio: Number(precio),
      imagen: imagen || '',
      especificaciones: especificaciones || {},
      stock: Number(stock),
      categoria_id: categoria_id ? Number(categoria_id) : null,
      activo: true
    };

    const { data, error } = await supabase
      .from('productos')
      .insert(newProduct)
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({
      message: 'Producto creado correctamente',
      product: data
    });
  } catch (error) {
    console.error('Error al crear producto:', error.message);

    res.status(500).json({
      error: 'No se pudo crear el producto'
    });
  }
});

// Editar producto
app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'Identificador de producto no válido'
      });
    }

    const {
      nombre,
      descripcion,
      precio,
      imagen,
      especificaciones,
      stock,
      categoria_id
    } = req.body;

    if (
      !nombre?.trim() ||
      !Number.isFinite(Number(precio)) ||
      Number(precio) < 0 ||
      !Number.isInteger(Number(stock)) ||
      Number(stock) < 0
    ) {
      return res.status(400).json({
        error: 'Nombre, precio o stock no válidos'
      });
    }

    const updatedProduct = {
      nombre: nombre.trim(),
      descripcion: descripcion || '',
      precio: Number(precio),
      imagen: imagen || '',
      especificaciones: especificaciones || {},
      stock: Number(stock),
      categoria_id: categoria_id ? Number(categoria_id) : null,
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('productos')
      .update(updatedProduct)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json({
      message: 'Producto actualizado correctamente',
      product: data
    });
  } catch (error) {
    console.error('Error al actualizar producto:', error.message);

    res.status(500).json({
      error: 'No se pudo actualizar el producto'
    });
  }
});

// Desactivar producto sin borrar su historial
app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'Identificador de producto no válido'
      });
    }

    const { error } = await supabase
      .from('productos')
      .update({
        activo: false,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (error) throw error;

    res.json({
      message: 'Producto desactivado correctamente'
    });
  } catch (error) {
    console.error('Error al desactivar producto:', error.message);

    res.status(500).json({
      error: 'No se pudo desactivar el producto'
    });
  }
});


// Reactivar producto sin alterar sus demás datos
app.patch('/api/admin/products/:id/status', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'Identificador de producto no válido'
      });
    }

    const { data, error } = await supabase
      .from('productos')
      .update({
        activo: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json({
      message: 'Producto reactivado correctamente',
      product: data
    });
  } catch (error) {
    console.error('Error al reactivar producto:', error.message);

    res.status(500).json({
      error: 'No se pudo reactivar el producto'
    });
  }
});


// =====================================================
// ADMINISTRACIÓN DE PEDIDOS
// =====================================================

// Consultar pedidos y sus detalles
app.get('/api/admin/orders', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('pedidos')
      .select('*, detalle_pedido(*)')
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json(data);
  } catch (error) {
    console.error('Error al consultar pedidos:', error.message);

    res.status(500).json({
      error: 'No se pudieron consultar los pedidos'
    });
  }
});

// Actualizar estado de un pedido
app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { estado } = req.body;

    const allowedStatuses = [
      'pendiente',
      'confirmado',
      'enviado',
      'entregado',
      'cancelado'
    ];

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !allowedStatuses.includes(estado)
    ) {
      return res.status(400).json({
        error: 'Identificador o estado no válido'
      });
    }

    const { data, error } = await supabase
      .from('pedidos')
      .update({ estado })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json({
      message: 'Estado del pedido actualizado correctamente',
      order: data
    });
  } catch (error) {
    console.error('Error al actualizar pedido:', error.message);

    res.status(500).json({
      error: 'No se pudo actualizar el estado del pedido'
    });
  }
});


// =====================================================
// INTEGRACIÓN PAYPAL SANDBOX
// =====================================================

// Órdenes de PayPal pendientes de captura.
// Se conserva el carrito original en el servidor para evitar
// modificaciones de productos o cantidades desde el navegador.
const pendingPaypalOrders = new Map();

const PAYPAL_API_BASE =
  process.env.PAYPAL_API_BASE || 'https://api-m.sandbox.paypal.com';

const PAYPAL_GTQ_PER_USD =
  Number(process.env.PAYPAL_GTQ_PER_USD || 7.70);

// Obtener token OAuth de PayPal
async function getPayPalAccessToken() {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('Las credenciales de PayPal no están configuradas');
  }

  const credentials = Buffer
    .from(`${clientId}:${clientSecret}`)
    .toString('base64');

  const response = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });

  const data = await response.json();

  if (!response.ok) {
    console.error('Error OAuth PayPal:', data);
    throw new Error('No se pudo autenticar con PayPal');
  }

  return data.access_token;
}

// Consultar productos y calcular el total usando los precios de Supabase
async function calculatePaypalOrder(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('El carrito está vacío');
  }

  const aggregatedItems = new Map();

  for (const item of items) {
    const id = Number(item.id);
    const quantity = Number(item.quantity);

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      throw new Error('Los productos o cantidades no son válidos');
    }

    aggregatedItems.set(
      id,
      (aggregatedItems.get(id) || 0) + quantity
    );
  }

  const productIds = [...aggregatedItems.keys()];

  const { data: products, error } = await supabase
    .from('productos')
    .select('id, nombre, precio, stock')
    .eq('activo', true)
    .in('id', productIds);

  if (error) throw error;

  if (!products || products.length !== productIds.length) {
    throw new Error('Uno o más productos ya no están disponibles');
  }

  let totalGtq = 0;

  const orderItems = products.map(product => {
    const quantity = aggregatedItems.get(product.id);

    if (Number(product.stock) < quantity) {
      throw new Error(
        `Stock insuficiente para el producto: ${product.nombre}`
      );
    }

    const price = Number(product.precio);

    if (!Number.isFinite(price) || price < 0) {
      throw new Error('Se encontró un precio de producto no válido');
    }

    totalGtq += price * quantity;

    return {
      id: product.id,
      quantity
    };
  });

  totalGtq = Number(totalGtq.toFixed(2));

  if (!Number.isFinite(PAYPAL_GTQ_PER_USD) || PAYPAL_GTQ_PER_USD <= 0) {
    throw new Error('La tasa de conversión de PayPal no es válida');
  }

  const totalUsd = (totalGtq / PAYPAL_GTQ_PER_USD).toFixed(2);

  if (Number(totalUsd) <= 0) {
    throw new Error('El total del pedido no es válido');
  }

  return {
    items: orderItems,
    totalGtq,
    totalUsd
  };
}

// Crear orden de pago en PayPal
app.post('/api/paypal/create-order', async (req, res) => {
  try {
    const calculation = await calculatePaypalOrder(req.body.items);

    const accessToken = await getPayPalAccessToken();

    const response = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': crypto.randomUUID()
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            description: 'Compra en NexusCore Store',
            amount: {
              currency_code: 'USD',
              value: calculation.totalUsd
            }
          }
        ]
      })
    });

    const paypalOrder = await response.json();

    if (!response.ok) {
      console.error('Error creando orden PayPal:', paypalOrder);
      throw new Error('PayPal no pudo crear la orden de pago');
    }

    // Limpiar órdenes pendientes vencidas
    for (const [id, pending] of pendingPaypalOrders.entries()) {
      if (pending.expiresAt < Date.now()) {
        pendingPaypalOrders.delete(id);
      }
    }

    // Guardar los datos originales en el backend durante 30 minutos
    pendingPaypalOrders.set(paypalOrder.id, {
      items: calculation.items,
      totalGtq: calculation.totalGtq,
      totalUsd: calculation.totalUsd,
      expiresAt: Date.now() + 30 * 60 * 1000,
      processing: false
    });

    res.status(201).json({
      id: paypalOrder.id,
      amountGtq: calculation.totalGtq,
      amountUsd: calculation.totalUsd,
      currency: 'USD'
    });

  } catch (error) {
    console.error('Error creando pago PayPal:', error.message);

    res.status(400).json({
      error: error.message || 'No se pudo crear el pago'
    });
  }
});

// Capturar pago aprobado y registrar pedido en Supabase
app.post('/api/paypal/capture-order', async (req, res) => {
  let pendingOrder;
  let paypalOrderId;

  try {
    const { orderID, customer, shipping } = req.body;

    paypalOrderId = orderID;

    if (
      typeof orderID !== 'string' ||
      !customer ||
      !shipping ||
      !customer.name?.trim() ||
      !customer.email?.trim() ||
      !customer.phone?.trim() ||
      !shipping.department?.trim() ||
      !shipping.municipality?.trim() ||
      !shipping.address?.trim()
    ) {
      return res.status(400).json({
        error: 'Los datos del pago o del cliente están incompletos'
      });
    }

    pendingOrder = pendingPaypalOrders.get(orderID);

    if (!pendingOrder || pendingOrder.expiresAt < Date.now()) {
      pendingPaypalOrders.delete(orderID);

      return res.status(400).json({
        error: 'La orden de PayPal no existe o ha expirado. Intenta nuevamente.'
      });
    }

    if (pendingOrder.processing) {
      return res.status(409).json({
        error: 'Este pago ya se está procesando'
      });
    }

    pendingOrder.processing = true;

    const accessToken = await getPayPalAccessToken();

    // Consultar la orden antes de capturarla
    const orderResponse = await fetch(
      `${PAYPAL_API_BASE}/v2/checkout/orders/${orderID}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    const paypalOrder = await orderResponse.json();

    if (!orderResponse.ok) {
      console.error('Error consultando orden PayPal:', paypalOrder);
      throw new Error('No se pudo verificar la orden de PayPal');
    }

    const purchaseUnit = paypalOrder.purchase_units?.[0];

    if (
      paypalOrder.status !== 'APPROVED' ||
      purchaseUnit?.amount?.currency_code !== 'USD' ||
      purchaseUnit?.amount?.value !== pendingOrder.totalUsd
    ) {
      throw new Error('La orden de PayPal no coincide con el pedido');
    }

    // Verificar nuevamente productos, precios y existencias
    const currentCalculation = await calculatePaypalOrder(
      pendingOrder.items
    );

    if (
      currentCalculation.totalUsd !== pendingOrder.totalUsd ||
      currentCalculation.totalGtq !== pendingOrder.totalGtq
    ) {
      throw new Error(
        'El precio o las existencias cambiaron. Crea una nueva orden.'
      );
    }

    // Capturar el pago aprobado
    const captureResponse = await fetch(
      `${PAYPAL_API_BASE}/v2/checkout/orders/${orderID}/capture`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'PayPal-Request-Id': crypto.randomUUID()
        }
      }
    );

    const captureData = await captureResponse.json();

    if (!captureResponse.ok) {
      console.error('Error capturando pago:', captureData);
      throw new Error('PayPal no pudo completar el pago');
    }

    const capture = captureData.purchase_units?.[0]?.payments?.captures?.[0];

    if (
      captureData.status !== 'COMPLETED' ||
      capture?.status !== 'COMPLETED' ||
      capture?.amount?.currency_code !== 'USD' ||
      capture?.amount?.value !== pendingOrder.totalUsd ||
      !capture?.id
    ) {
      throw new Error('PayPal no confirmó el pago por el importe esperado');
    }

    // Registrar el pedido SOLO después de confirmar el pago
    const { data: orderData, error: orderError } = await supabase.rpc(
      'crear_pedido',
      {
        p_customer: {
          name: customer.name.trim(),
          email: customer.email.trim(),
          phone: customer.phone.trim()
        },
        p_shipping: {
          department: shipping.department.trim(),
          municipality: shipping.municipality.trim(),
          address: shipping.address.trim()
        },
        p_payment: 'PayPal Sandbox (USD)',
        p_items: pendingOrder.items
      }
    );

    if (orderError) {
      console.error(
        'Pago capturado, pero falló el registro del pedido:',
        orderError.message
      );

      // Intentar devolver el dinero si la base de datos falla
      const refundResponse = await fetch(
        `${PAYPAL_API_BASE}/v2/payments/captures/${capture.id}/refund`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            'PayPal-Request-Id': crypto.randomUUID()
          },
          body: JSON.stringify({})
        }
      );

      const refundData = await refundResponse.json();

      if (!refundResponse.ok) {
        console.error(
          'ATENCIÓN: No se pudo devolver el pago automáticamente:',
          refundData
        );
      } else {
        console.log('Reembolso PayPal solicitado:', refundData.id);
      }

      pendingPaypalOrders.delete(orderID);

      return res.status(500).json({
        error: refundResponse.ok
          ? 'El pago fue devuelto porque no se pudo registrar el pedido.'
          : 'El pago se capturó, pero falló el registro y el reembolso automático. Se requiere revisión administrativa.'
      });
    }

    pendingPaypalOrders.delete(orderID);

    console.log(
      'Pedido PayPal registrado correctamente:',
      orderData.order_id
    );

    return res.status(200).json({
      message: 'Pago confirmado y pedido registrado correctamente',
      order: orderData,
      paypal: {
        captureId: capture.id,
        status: capture.status,
        amount: capture.amount.value,
        currency: capture.amount.currency_code
      }
    });

  } catch (error) {
    console.error('Error procesando pago PayPal:', error.message);

    if (pendingOrder) {
      pendingOrder.processing = false;
    }

    return res.status(400).json({
      error: error.message || 'No se pudo procesar el pago'
    });
  }
});


// =====================================================
// REGISTRO DE PEDIDOS PÚBLICOS
// =====================================================

app.post('/api/orders', async (req, res) => {
  try {
    const { customer, shipping, payment, items } = req.body;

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

    const orderItems = items.map(item => ({
      id: Number(item.id),
      quantity: Number(item.quantity)
    }));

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

// =====================================================
// INICIAR SERVIDOR
// =====================================================

app.listen(PORT, () => {
  console.log(`NexusCore API ejecutándose en el puerto ${PORT}`);
});
