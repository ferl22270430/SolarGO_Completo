exports.list = (req, res) => {
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    conn.query('SELECT id, slug, nombre, descripcion FROM categoria ORDER BY nombre ASC', (err, results) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al listar categorias' });
      res.json(results);
    });
  });
};

exports.getById = (req, res) => {
  const id = req.params.id;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    conn.query('SELECT id, slug, nombre, descripcion FROM categoria WHERE id = ?', [id], (err, results) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al obtener categoria' });
      if (results.length === 0) return res.status(404).json({ ok: false, message: 'Categoria no encontrada' });
      res.json(results[0]);
    });
  });
};

exports.create = (req, res) => {
  // Log body for debugging
  console.log('Categoria.create body:', req.body);
  let { slug, nombre, descripcion } = req.body || {};
  nombre = (nombre || '').toString().trim();
  // If slug not provided, generate from nombre
  if ((!slug || !slug.toString().trim()) && nombre) {
    slug = nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  if (!slug || !nombre) return res.status(400).json({ ok: false, message: 'slug y nombre son requeridos' });

  req.getConnection((err, conn) => {
    if (err) {
      console.error('Categoria.create DB connection error:', err);
      return res.status(500).json({ ok: false, message: 'Error de conexión' });
    }

    conn.query('INSERT INTO categoria (slug, nombre, descripcion) VALUES (?, ?, ?)', [slug, nombre, descripcion || null], (err, result) => {
      if (err) {
        console.error('Error inserting categoria:', err);
        return res.status(500).json({ ok: false, message: 'Error al crear categoria', err: err.message });
      }

      // Return the created category object for immediate UI use
      const created = { id: result.insertId, slug, nombre, descripcion: descripcion || null };
      res.json({ ok: true, category: created, message: 'Categoria creada' });
    });
  });
};

exports.update = (req, res) => {
  const id = req.params.id;
  const { slug, nombre, descripcion } = req.body;
  if (!slug || !nombre) return res.status(400).json({ ok: false, message: 'slug y nombre son requeridos' });
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    conn.query('UPDATE categoria SET slug = ?, nombre = ?, descripcion = ? WHERE id = ?', [slug, nombre, descripcion || null, id], (err, result) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error al actualizar categoria' });
      res.json({ ok: true, affectedRows: result.affectedRows, message: 'Categoria actualizada' });
    });
  });
};

exports.remove = (req, res) => {
  const id = req.params.id;
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión' });
    // Buscar productos asociados a esta categoría
    conn.query('SELECT id, nombre FROM producto WHERE cat_id = ?', [id], (errProd, products) => {
      if (errProd) {
        console.error('Error comprobando productos para categoria', id, errProd);
        return res.status(500).json({ ok: false, message: 'Error al comprobar productos de la categoría' });
      }

      const prodIds = (products || []).map(p => p.id);
      if (prodIds.length === 0) {
        // No hay productos: eliminar categoría directamente
        return conn.query('DELETE FROM categoria WHERE id = ?', [id], (errDel, result) => {
          if (errDel) {
            console.error('Error eliminando categoria id', id, errDel);
            if (errDel.code === 'ER_ROW_IS_REFERENCED_2') {
              return res.status(409).json({ ok: false, message: 'No se puede eliminar: existen referencias externas.' });
            }
            return res.status(500).json({ ok: false, message: 'Error al eliminar categoria', err: errDel.message });
          }
          if (result.affectedRows === 0) {
            return res.status(404).json({ ok: false, message: 'Categoria no encontrada' });
          }
          return res.json({ ok: true, affectedRows: result.affectedRows, message: 'Categoria eliminada' });
        });
      }

      // Verificar si alguno de los productos está presente en pedidos
      conn.query('SELECT producto_id, COUNT(*) AS cnt FROM pedido_item WHERE producto_id IN (?) GROUP BY producto_id', [prodIds], (errRefs, refs) => {
        if (errRefs) {
          console.error('Error comprobando referencias de pedido_item para productos', prodIds, errRefs);
          return res.status(500).json({ ok: false, message: 'Error al comprobar referencias de pedidos' });
        }

        if (refs && refs.length > 0) {
          // Encontró referencias: impedir borrado e indicar cuáles
          const referencedIds = refs.map(r => r.producto_id);
          const referencedNames = products.filter(p => referencedIds.includes(p.id)).map(p => p.nombre);
          return res.status(409).json({ ok: false, message: 'No se puede eliminar: algunos productos están en pedidos: ' + referencedNames.join(', ') });
        }

        // No hay referencias en pedidos: proceder a borrar imágenes físicas y productos, luego la categoría
        conn.query('SELECT url FROM prod_img WHERE prod_id IN (?)', [prodIds], (errImgs, imgs) => {
          if (errImgs) console.error('Error listando imágenes antes de eliminar productos de categoria', errImgs);

          // eliminar productos (esto cascada eliminará prod_img en BD por la FK)
          conn.query('DELETE FROM producto WHERE id IN (?)', [prodIds], (errDelProd, delRes) => {
            if (errDelProd) {
              console.error('Error eliminando productos de categoria', id, errDelProd);
              return res.status(500).json({ ok: false, message: 'Error al eliminar productos asociados' });
            }

            // Eliminar archivos en disco
            try {
              const files = Array.isArray(imgs) ? imgs.map(r => r.url).filter(Boolean) : [];
              const fs = require('fs');
              const path = require('path');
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

            // Finalmente eliminar la categoría
            conn.query('DELETE FROM categoria WHERE id = ?', [id], (errDelCat, catRes) => {
              if (errDelCat) {
                console.error('Error eliminando categoria id', id, errDelCat);
                return res.status(500).json({ ok: false, message: 'Error al eliminar categoria' });
              }
              return res.json({ ok: true, message: 'Categoría y productos asociados eliminados', deletedProducts: delRes.affectedRows });
            });
          });
        });
      });
    });
  });
};
