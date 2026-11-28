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

app.listen(PORT, () => {
  console.log(`NexusCore API ejecutándose en el puerto ${PORT}`);
});