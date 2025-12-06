// Listar todos los pedidos (admin) o del usuario actual (cliente)
exports.list = (req, res) => {
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión.' });
    
    let query = `
      SELECT p.id, p.cliente_id, p.direccion_id, p.creado as fecha_pedido, p.total, p.estado,
             c.nombre as cliente_nombre, c.email as cliente_email,
             d.linea1, d.ciudad, d.estado as direccion_estado, d.cp
      FROM pedido p
      LEFT JOIN cliente c ON p.cliente_id = c.id
      LEFT JOIN direccion d ON p.direccion_id = d.id
    `;
    const params = [];
    
    // Si no es admin, filtrar por cliente_id de la sesión
    if (!req.session.user || req.session.user.rol !== 'admin') {
      if (!req.session.user) return res.status(401).json({ ok: false, message: 'No autenticado.' });
      query += ' WHERE p.cliente_id = ?';
      params.push(req.session.user.id);
    }
    
    query += ' ORDER BY p.creado DESC';
    
    conn.query(query, params, (err, pedidos) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al obtener pedidos.' });
      res.json(pedidos);
    });
  });
};

// Obtener detalles de un pedido con sus items
exports.getById = (req, res) => {
  const { id } = req.params;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión.' });
    
    // Verificar que el pedido existe y pertenece al usuario (si no es admin)
    let queryPedido = `
      SELECT p.id, p.cliente_id, p.direccion_id, p.creado as fecha_pedido, p.total, p.estado,
             c.nombre as cliente_nombre, c.email as cliente_email,
             d.linea1, d.ciudad, d.estado as direccion_estado, d.cp, d.pais
      FROM pedido p
      LEFT JOIN cliente c ON p.cliente_id = c.id
      LEFT JOIN direccion d ON p.direccion_id = d.id
      WHERE p.id = ?
    `;
    const params = [id];
    
    if (!req.session.user || req.session.user.rol !== 'admin') {
      if (!req.session.user) return res.status(401).json({ ok: false, message: 'No autenticado.' });
      queryPedido += ' AND p.cliente_id = ?';
      params.push(req.session.user.id);
    }
    
    conn.query(queryPedido, params, (err, pedidos) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al obtener pedido.' });
      if (pedidos.length === 0) return res.status(404).json({ ok: false, message: 'Pedido no encontrado.' });
      
      const pedido = pedidos[0];
      
      // Obtener items del pedido
      const queryItems = `
        SELECT pi.id, pi.producto_id, pi.nombre, pi.precio, pi.cant,
               (pi.precio * pi.cant) as subtotal,
               prod.slug as producto_slug
        FROM pedido_item pi
        LEFT JOIN producto prod ON pi.producto_id = prod.id
        WHERE pi.pedido_id = ?
      `;
      
      conn.query(queryItems, [id], (err, items) => {
        if (err) return res.status(500).json({ ok: false, message: 'Error al obtener items.' });
        pedido.items = items;
        res.json(pedido);
      });
    });
  });
};

// Crear un nuevo pedido (cliente autenticado)
exports.create = (req, res) => {
  console.log('=== CREAR PEDIDO ===');
  console.log('Body recibido:', JSON.stringify(req.body, null, 2));
  console.log('Usuario sesión:', req.session?.user);
  
  if (!req.session || !req.session.user) {
    return res.status(401).json({ ok: false, message: 'Debes iniciar sesión para crear un pedido.' });
  }
  
  const { direccion, items } = req.body; // direccion: { linea1, ciudad, estado, cp, pais }, items: [{ producto_id, nombre, precio, cant }]
  
  if (!direccion || !direccion.linea1 || !direccion.ciudad || !items || items.length === 0) {
    return res.status(400).json({ ok: false, message: 'Dirección (linea1 y ciudad) e items son requeridos.' });
  }
  
  // Validar que linea1 y ciudad no estén vacíos
  if (!direccion.linea1.trim() || !direccion.ciudad.trim()) {
    return res.status(400).json({ ok: false, message: 'Dirección y ciudad no pueden estar vacías.' });
  }
  
  const cliente_id = req.session.user.id;
  
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión.' });
    
    conn.beginTransaction(err => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al iniciar transacción.' });
      
      // 1. Insertar dirección
      const { linea1, ciudad, estado, cp, pais } = direccion;
      conn.query(
        'INSERT INTO direccion (linea1, ciudad, estado, cp, pais) VALUES (?, ?, ?, ?, ?)',
        [linea1, ciudad || '', estado || '', cp || '', pais || 'MX'],
        (err, resultDir) => {
          if (err) {
            console.error('Error al insertar dirección:', err);
            return conn.rollback(() => {
              res.status(500).json({ ok: false, message: 'Error al guardar dirección: ' + err.message });
            });
          }
          
          const direccion_id = resultDir.insertId;
          
          // 2. Calcular total
          let total = 0;
          for (const item of items) {
            total += parseFloat(item.precio) * parseInt(item.cant, 10);
          }
          total = parseFloat(total.toFixed(2));
          
          // 3. Insertar pedido
          conn.query(
            'INSERT INTO pedido (cliente_id, direccion_id, total, estado) VALUES (?, ?, ?, ?)',
            [cliente_id, direccion_id, total, 'pending'],
            (err, resultPedido) => {
              if (err) {
                console.error('Error al crear pedido:', err);
                return conn.rollback(() => {
                  res.status(500).json({ ok: false, message: 'Error al crear pedido: ' + err.message });
                });
              }
              
              const pedido_id = resultPedido.insertId;
              
              // 4. Insertar items
              const insertPromises = items.map(item => {
                return new Promise((resolve, reject) => {
                  conn.query(
                    'INSERT INTO pedido_item (pedido_id, producto_id, nombre, precio, cant) VALUES (?, ?, ?, ?, ?)',
                    [pedido_id, item.producto_id, item.nombre, item.precio, item.cant],
                    (err) => {
                      if (err) return reject(err);
                      
                      // 5. Reducir stock del producto
                      conn.query(
                        'UPDATE producto SET stock = stock - ? WHERE id = ?',
                        [item.cant, item.producto_id],
                        (err) => {
                          if (err) return reject(err);
                          resolve();
                        }
                      );
                    }
                  );
                });
              });
              
              Promise.all(insertPromises)
                .then(() => {
                  conn.commit(err => {
                    if (err) {
                      console.error('Error al confirmar transacción:', err);
                      return conn.rollback(() => {
                        res.status(500).json({ ok: false, message: 'Error al confirmar pedido: ' + err.message });
                      });
                    }
                    res.json({ ok: true, message: 'Pedido creado exitosamente.', pedido_id });
                  });
                })
                .catch(err => {
                  console.error('Error al insertar items o actualizar stock:', err);
                  conn.rollback(() => {
                    res.status(500).json({ ok: false, message: 'Error al guardar items del pedido: ' + err.message });
                  });
                });
            }
          );
        }
      );
    });
  });
};

// Actualizar estado de un pedido (solo admin)
exports.updateEstado = (req, res) => {
  if (!req.session || !req.session.user || req.session.user.rol !== 'admin') {
    return res.status(403).json({ ok: false, message: 'Solo administradores pueden actualizar el estado.' });
  }
  
  const { id } = req.params;
  const { estado } = req.body;
  
  if (!estado) return res.status(400).json({ ok: false, message: 'Estado requerido.' });
  
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión.' });
    
    conn.query('UPDATE pedido SET estado = ? WHERE id = ?', [estado, id], (err, result) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al actualizar estado.' });
      if (result.affectedRows === 0) return res.status(404).json({ ok: false, message: 'Pedido no encontrado.' });
      res.json({ ok: true, message: 'Estado actualizado.' });
    });
  });
};

// Eliminar un pedido (solo admin). Esto restaurará el stock de los productos y borrará el pedido.
exports.remove = (req, res) => {
  if (!req.session || !req.session.user || req.session.user.rol !== 'admin') {
    return res.status(403).json({ ok: false, message: 'Solo administradores pueden eliminar pedidos.' });
  }

  const { id } = req.params;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión.' });

    conn.beginTransaction(err => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al iniciar transacción.' });

      // Obtener items del pedido para restaurar stock
      conn.query('SELECT producto_id, cant FROM pedido_item WHERE pedido_id = ?', [id], (err, items) => {
        if (err) {
          console.error('Error al leer items del pedido antes de eliminar:', err);
          return conn.rollback(() => res.status(500).json({ ok: false, message: 'Error al leer items del pedido.' }));
        }

        // Restaurar stock para cada producto
        const restorePromises = (items || []).map(it => {
          return new Promise((resolve, reject) => {
            conn.query('UPDATE producto SET stock = stock + ? WHERE id = ?', [it.cant, it.producto_id], (err) => {
              if (err) return reject(err);
              resolve();
            });
          });
        });

        Promise.all(restorePromises)
          .then(() => {
            // Borrar el pedido; pedido_item se eliminará por ON DELETE CASCADE
            conn.query('DELETE FROM pedido WHERE id = ?', [id], (err, result) => {
              if (err) {
                console.error('Error al eliminar pedido:', err);
                return conn.rollback(() => res.status(500).json({ ok: false, message: 'Error al eliminar pedido.' }));
              }
              conn.commit(commitErr => {
                if (commitErr) {
                  console.error('Error al confirmar eliminación de pedido:', commitErr);
                  return conn.rollback(() => res.status(500).json({ ok: false, message: 'Error al confirmar eliminación.' }));
                }
                return res.json({ ok: true, message: 'Pedido eliminado y stock restaurado.' });
              });
            });
          })
          .catch(err => {
            console.error('Error restaurando stock antes de eliminar pedido:', err);
            conn.rollback(() => res.status(500).json({ ok: false, message: 'Error al restaurar stock.' }));
          });
      });
    });
  });
};
