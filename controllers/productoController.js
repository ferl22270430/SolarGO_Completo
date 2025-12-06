const fs = require('fs');
const path = require('path');

exports.list = (req, res) => {
  const cat = req.query.cat_id;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    let sql = `SELECT p.id, p.cat_id AS categoria_id, p.nombre, p.descripcion, p.precio, p.stock, p.estado,
      c.nombre AS categoria_nombre,
      GROUP_CONCAT(pi.url) AS imgs
      FROM producto p
      LEFT JOIN categoria c ON c.id = p.cat_id
      LEFT JOIN prod_img pi ON pi.prod_id = p.id`;
    const params = [];
    if (cat) { sql += ' WHERE p.cat_id = ?'; params.push(cat); }
    sql += ' GROUP BY p.id ORDER BY p.nombre ASC';
    conn.query(sql, params, (err, results) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al listar productos', err: err.message });
      const productos = (results || []).map(r => {
        const imagen = r.imgs ? '/uploads/' + r.imgs.split(',')[0] : null;
        return { 
          id: r.id, 
          categoria_id: r.categoria_id, 
          categoria_nombre: r.categoria_nombre,
          nombre: r.nombre, 
          descripcion: r.descripcion,
          precio: r.precio, 
          stock: r.stock, 
          estado: r.estado, 
          imagen 
        };
      });
      res.json(productos);
    });
  });
};

exports.getById = (req, res) => {
  const id = req.params.id;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    const sql = `SELECT p.id, p.cat_id AS categoria_id, p.nombre, p.descripcion, p.precio, p.stock, p.estado, 
      GROUP_CONCAT(pi.url) AS imgs
      FROM producto p LEFT JOIN prod_img pi ON pi.prod_id = p.id WHERE p.id = ? GROUP BY p.id`;
    conn.query(sql, [id], (err, results) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al obtener producto', err: err.message });
      if (results.length === 0) return res.status(404).json({ ok: false, message: 'Producto no encontrado' });
      const r = results[0];
      const imagen = r.imgs ? '/uploads/' + r.imgs.split(',')[0] : null;
      res.json({ 
        id: r.id, 
        categoria_id: r.categoria_id, 
        nombre: r.nombre, 
        descripcion: r.descripcion,
        precio: r.precio, 
        stock: r.stock, 
        estado: r.estado, 
        imagen 
      });
    });
  });
};

exports.create = (req, res) => {
  const { categoria_id, nombre, descripcion, precio, stock, estado } = req.body;
  const cat_id = categoria_id || req.body.cat_id; // aceptar ambos nombres
  if (!cat_id || !nombre) return res.status(400).json({ ok: false, message: 'categoria_id y nombre son requeridos' });
  
  // Generar slug automáticamente desde el nombre
  const slug = nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    conn.query('INSERT INTO producto (cat_id, slug, nombre, descripcion, precio, stock, estado) VALUES (?, ?, ?, ?, ?, ?, ?)', 
      [cat_id, slug, nombre, descripcion || null, Number(precio) || 0, Number(stock) || 0, estado || 'activo'], (err, result) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al crear producto', err: err.message });
      
      // Si hay una imagen, guardarla
      if (req.file) {
        const filename = req.file.filename;
        conn.query('INSERT INTO prod_img (prod_id, url) VALUES (?, ?)', [result.insertId, filename], (err2) => {
          if (err2) console.error('Error al guardar imagen:', err2);
          res.json({ ok: true, id: result.insertId, message: 'Producto creado' });
        });
      } else {
        res.json({ ok: true, id: result.insertId, message: 'Producto creado' });
      }
    });
  });
};

exports.update = (req, res) => {
  const id = req.params.id;
  const { categoria_id, nombre, descripcion, precio, stock, estado } = req.body;
  const cat_id = categoria_id || req.body.cat_id;
  if (!cat_id || !nombre) return res.status(400).json({ ok: false, message: 'categoria_id y nombre son requeridos' });
  
  // Generar slug automáticamente desde el nombre
  const slug = nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    conn.query('UPDATE producto SET cat_id = ?, slug = ?, nombre = ?, descripcion = ?, precio = ?, stock = ?, estado = ? WHERE id = ?', 
      [cat_id, slug, nombre, descripcion || null, Number(precio) || 0, Number(stock) || 0, estado || 'activo', id], (err, result) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al actualizar producto' });
      
      // Si hay una imagen nueva, agregarla
      if (req.file) {
        const filename = req.file.filename;
        conn.query('INSERT INTO prod_img (prod_id, url) VALUES (?, ?)', [id, filename], (err2) => {
          if (err2) console.error('Error al guardar imagen:', err2);
          res.json({ ok: true, affectedRows: result.affectedRows, message: 'Producto actualizado' });
        });
      } else {
        res.json({ ok: true, affectedRows: result.affectedRows, message: 'Producto actualizado' });
      }
    });
  });
};

exports.remove = (req, res) => {
  const id = req.params.id;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    // Verificar si el producto está presente en items de pedidos -> impedir borrado
    conn.query('SELECT COUNT(*) AS cnt FROM pedido_item WHERE producto_id = ?', [id], (errCount, rowsCount) => {
      if (errCount) {
        console.error('Error comprobando referencias en pedido_item para producto', id, errCount);
        // seguir adelante y dejar que el intento de borrado falle con el error DB original
      }

      if (rowsCount && rowsCount[0] && rowsCount[0].cnt > 0) {
        return res.status(409).json({ ok: false, message: 'No se puede eliminar: el producto está presente en pedidos.' });
      }

      // Obtener imágenes asociadas (para eliminar archivos en disco después)
      conn.query('SELECT url FROM prod_img WHERE prod_id = ?', [id], (errImgs, imgs) => {
        if (errImgs) console.error('Error listando imágenes antes de eliminar producto', errImgs);

        conn.query('DELETE FROM producto WHERE id = ?', [id], (err, result) => {
          if (err) {
            console.error('Error eliminando producto id', id, err);
            if (err.code === 'ER_ROW_IS_REFERENCED_2') {
              return res.status(409).json({ ok: false, message: 'No se puede eliminar: existen registros que referencian este producto (p.ej. pedidos).' });
            }
            return res.status(500).json({ ok: false, message: 'Error al eliminar producto', err: err.message });
          }

          if (result.affectedRows === 0) {
            return res.status(404).json({ ok: false, message: 'Producto no encontrado' });
          }

          // Intentar eliminar archivos físicos de las imágenes (si existían)
          try {
            const files = Array.isArray(imgs) ? imgs.map(r => r.url).filter(Boolean) : [];
            files.forEach(filename => {
              const fp = path.join(process.cwd(), 'uploads', filename);
              fs.unlink(fp, (uErr) => {
                if (uErr) console.error('No se pudo eliminar archivo de imagen:', fp, uErr.message);
                else console.log('Imagen eliminada del disco:', fp);
              });
            });
          } catch (e) {
            console.error('Error al eliminar archivos de imagen en disco', e);
          }

          res.json({ ok: true, affectedRows: result.affectedRows, message: 'Producto eliminado' });
        });
      });
    });
  });
};

exports.uploadImage = (req, res) => {
  const prodId = req.params.id;
  if (!req.file) return res.status(400).json({ ok: false, message: 'Archivo no recibido' });
  const filename = req.file.filename;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    conn.query('INSERT INTO prod_img (prod_id, url) VALUES (?, ?)', [prodId, filename], (err, result) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al guardar imagen', err: err.message });
      res.json({ ok: true, id: result.insertId, url: '/uploads/' + filename });
    });
  });
};

exports.listImages = (req, res) => {
  const prodId = req.params.id;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    conn.query('SELECT id, url FROM prod_img WHERE prod_id = ?', [prodId], (err, results) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al listar imágenes' });
      const imgs = (results || []).map(r => ({ id: r.id, url: '/uploads/' + r.url }));
      res.json({ ok: true, images: imgs });
    });
  });
};
