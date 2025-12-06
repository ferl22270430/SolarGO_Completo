# Solar-Go

Sistema de tienda en línea completo con carrito de compras, gestión de pedidos y panel administrativo. Desarrollado con Node.js (Express) y MySQL/MariaDB.

## 🌟 Características

### Para Clientes
- 🛍️ **Catálogo de productos** con filtros por categoría y búsqueda
- 🛒 **Carrito de compras** persistente (localStorage)
- ✅ **Proceso de checkout** con dirección de envío
- 📦 **Historial de pedidos** (próximamente)
- 🔐 **Registro y autenticación** de usuarios

### Para Administradores
- 📂 **Gestión de categorías** (crear, editar, eliminar)
- 📦 **Gestión de productos** (CRUD completo con imágenes)
- 🛒 **Gestión de pedidos/ventas** (ver detalles, cambiar estados)
- 📊 **Panel de control** con acceso rápido a todas las secciones

## Requisitos
- Node.js 18+
- MySQL 8.0 / MariaDB (XAMPP recomendado)
- (Opcional) MySQL Workbench para diagrama `.mwb`

## Instalación

1. **Instala dependencias:**
```
npm install
```

2. **Configura la base de datos:**
   - Edita `config/db.js` con tus credenciales de MySQL

3. **Importa el esquema:**
```
mysql -u root -p < db/solar_go.sql
```

4. **Aplica migraciones (si existen):**
```
mysql -u root -p < db/migrations/20251129_add_descripcion_to_producto.sql
```

## Ejecución

Inicia el servidor:
```
node index.js
```

Abre en tu navegador: `http://localhost:8080`

## 🔐 Autenticación

### Rutas de Auth
- `POST /login` - Iniciar sesión
- `POST /register` - Registro de clientes
- `GET /me` - Verificar sesión actual
- `POST /logout` - Cerrar sesión

### Roles
- **cliente** (default): Acceso a tienda, carrito y checkout
- **admin**: Acceso completo al panel administrativo

## 🎨 Vistas Públicas (Clientes)

| Ruta | Descripción |
|------|-------------|
| `/` | Login/Registro con diseño moderno |
| `/tienda` | Catálogo de productos con filtros |
| `/carrito` | Carrito de compras |
| `/checkout` | Formulario de envío y confirmación |

## 🔧 Panel Administrativo

| Ruta | Descripción |
|------|-------------|
| `/admin` | Menú principal del panel |
| `/admin/catalogo` | Gestión de categorías |
| `/admin/productos` | Gestión de productos e imágenes |
| `/admin/pedidos` | Gestión de ventas y estados de pedidos |

**Nota:** Todas las rutas `/admin/*` están protegidas por el middleware `requireAdmin`.

## 📡 API REST

### Categorías (`/api/categorias`)
- `GET /` - Listar todas
- `GET /:id` - Obtener por ID
- `POST /` - Crear (requiere: `nombre`, `descripcion`)
- `PUT /:id` - Actualizar
- `DELETE /:id` - Eliminar (falla si tiene productos relacionados)

### Productos (`/api/productos`)
- `GET /` - Listar todos (incluye categoría e imagen)
- `GET /:id` - Obtener por ID
- `POST /` - Crear (FormData con `imagen` opcional)
- `PUT /:id` - Actualizar (FormData con `imagen` opcional)
- `POST /:id/images` - Subir imagen adicional

### Pedidos (`/api/pedidos`)
- `GET /` - Listar (admin: todos, cliente: solo suyos)
- `GET /:id` - Detalles del pedido con items
- `POST /` - Crear pedido (requiere autenticación)
- `PUT /:id/estado` - Cambiar estado (solo admin)

**Estados de pedido:** `pending`, `paid`, `shipped`, `cancelled`


## 🛠️ Tecnologías

- **Backend:** Node.js, Express
- **Base de datos:** MySQL/MariaDB
- **Autenticación:** express-session, bcryptjs
- **File upload:** Multer
- **Frontend:** Vanilla JavaScript, HTML5, CSS3

## 🚀 Flujo de Compra (Cliente)

1. **Navegar tienda** (`/tienda`) y agregar productos al carrito
2. **Revisar carrito** (`/carrito`) y ajustar cantidades
3. **Iniciar checkout** (`/checkout`) - requiere login
4. **Completar dirección de envío**
5. **Confirmar pedido** - se crea el pedido y reduce stock
6. **Ver confirmación** con número de pedido

## 👨‍💼 Flujo Administrativo

1. **Login como admin** (rol='admin' en BD)
2. **Gestionar categorías** en `/admin/catalogo`
3. **Gestionar productos** en `/admin/productos` (con imágenes)
4. **Ver pedidos** en `/admin/pedidos`
5. **Cambiar estados** de pedidos (pending → paid → shipped)

## 📊 Base de Datos

### Tablas Principales
- `cliente` (id, nombre, email, pass_hash, rol)
- `categoria` (id, slug, nombre, descripcion)
- `producto` (id, cat_id, nombre, descripcion, precio, stock, estado)
- `prod_img` (id, prod_id, url)
- `direccion` (id, linea1, ciudad, estado, cp, pais)
- `pedido` (id, cliente_id, direccion_id, total, estado, creado)
- `pedido_item` (id, pedido_id, producto_id, nombre, precio, cant)

## 🔒 Seguridad

- ✅ Contraseñas hasheadas con bcrypt
- ✅ Sesiones con express-session
- ✅ Middleware de autenticación (`requireAdmin`)
- ✅ Validación de datos en backend
- ✅ Transacciones MySQL para pedidos


## 📝 Comandos Útiles (Windows)

```cmd
:: Instalar dependencias
npm install

:: Ejecutar servidor en desarrollo
node index.js

:: Aplicar migración
mysql -u root -p < db/migrations/20251129_add_descripcion_to_producto.sql

:: Verificar estructura de tabla
c:\xampp\mysql\bin\mysql.exe -u root -e "DESCRIBE solar_go.pedido;"

:: Ver logs en tiempo real (PowerShell)
Get-Content -Path "logs.txt" -Wait
```

## 🎯 Próximas Mejoras

- [ ] Vista "Mis Pedidos" para clientes
- [ ] Notificaciones por email al crear pedido
- [ ] Dashboard con métricas de ventas
- [ ] Paginación en listados
- [ ] Sistema de reviews/calificaciones
- [ ] Pasarela de pago (Stripe, PayPal)
- [ ] Multi-imagen por producto con galería

## 👨‍💻 Credenciales de Prueba

Para crear un usuario administrador, ejecuta en MySQL:

```sql
INSERT INTO cliente (nombre, email, pass_hash, rol) 
VALUES ('Admin', 'admin@solar-go.local', '$2a$10$lbGpQbTYnaipKRwzDsn6Ju4Qe.1cPgmF/fmtF52LQq137UED/Gdxe', 'admin');
-- Contraseña: admin123
```

## 📦 Dependencias Principales

```json
{
  "express": "^4.18.2",
  "express-session": "^1.17.3",
  "express-myconnection": "^1.0.4",
  "mysql": "^2.18.1",
  "bcryptjs": "^2.4.3",
  "multer": "^1.4.5-lts.1"
}
```

## 🔗 Enlaces

- **Repositorio:** https://github.com/ferl22270430/Solar_Go-VersionBackend-
- **Documentación Express:** https://expressjs.com/
- **MySQL Docs:** https://dev.mysql.com/doc/

---

© 2025 Solar-Go · Energía sostenible ☀️

