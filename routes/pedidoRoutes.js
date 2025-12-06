const express = require('express');
const router = express.Router();
const pedido = require('../controllers/pedidoController');

// Listar pedidos (admin ve todos, cliente solo los suyos)
router.get('/', pedido.list);

// Obtener detalles de un pedido
router.get('/:id', pedido.getById);

// Crear nuevo pedido (cliente autenticado)
router.post('/', pedido.create);

// Actualizar estado (solo admin)
router.put('/:id/estado', pedido.updateEstado);
// Eliminar pedido (solo admin)
router.delete('/:id', pedido.remove);

module.exports = router;
