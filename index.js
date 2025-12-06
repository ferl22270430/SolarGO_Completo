const express = require('express');
const myConnection = require('express-myconnection');
const mysql = require('mysql');
const path = require('path');
const session = require('express-session');
const multer = require('multer');
const fs = require('fs');
const config = require('./config/db');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// DB connection middleware
app.use(myConnection(mysql, config.dbConfig));

// Session
// Session (improved security cookie flags; secure should be true in HTTPS)
app.use(session({
  secret: process.env.SOLAR_GO_SESSION_SECRET || 'solar_go_secret_2025',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24,
    httpOnly: true,
    sameSite: 'lax',
    secure: false // set to true when serving over HTTPS / reverse proxy
  }
}));

// Public static
app.use(express.static(path.join(__dirname, 'public')));

// Ensure uploads folder exists and serve it
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Multer config (same as previous)
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, uploadsDir); },
  filename: function (req, file, cb) {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-\_]/g, '_');
    cb(null, `${unique}-${safe}`);
  }
});
const upload = multer({ storage });

// Routes
const authRoutes = require('./routes/authRoutes');
const categoriaRoutes = require('./routes/categoriaRoutes');
const productoRoutes = require('./routes/productoRoutes');
const pedidoRoutes = require('./routes/pedidoRoutes');

app.use('/', authRoutes);
app.use('/api/categorias', categoriaRoutes);
// For producto upload route we need multer to run before controller; attach upload middleware here
app.use('/api/productos/:id/images', upload.single('image'));
app.post('/api/productos', upload.single('imagen'), (req, res, next) => next());
app.put('/api/productos/:id', upload.single('imagen'), (req, res, next) => next());
app.use('/api/productos', productoRoutes);
app.use('/api/pedidos', pedidoRoutes);

// Middleware admin auth
function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user || req.session.user.rol !== 'admin') {
    return res.status(403).send('<h1>Acceso Denegado</h1><p>Solo administradores pueden acceder al catálogo.</p><a href="/">Volver al login</a>');
  }
  next();
}

// Admin catalog route (protected)
app.get('/admin', requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'views', 'admin_menu.html'));
});
app.get('/admin/catalogo', requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'views', 'catalogo.html'));
});
app.get('/admin/productos', requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'views', 'productos.html'));
});
app.get('/admin/pedidos', requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'views', 'pedidos_admin.html'));
});

// Public routes for customers
app.get('/tienda', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'views', 'tienda.html'));
});
app.get('/carrito', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'views', 'carrito.html'));
});
app.get('/checkout', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'views', 'checkout.html'));
});

// Página pública para que el cliente vea sus pedidos
app.get('/mis-pedidos', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'views', 'pedidos.html'));
});

// Serve root to public index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Servidor iniciado en http://localhost:${PORT}`));
