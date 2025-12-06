const bcrypt = require('bcryptjs');

exports.register = (req, res) => {
  const { nombre, email, pass } = req.body;
  if (!nombre || !email || !pass) return res.status(400).json({ ok: false, message: 'Todos los campos son obligatorios.' });
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión.' });
    conn.query('SELECT id FROM cliente WHERE email = ?', [email], (err, results) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error en la consulta.' });
      if (results.length > 0) return res.status(409).json({ ok: false, message: 'El correo ya está registrado.' });
      const pass_hash = bcrypt.hashSync(pass, 10);
      conn.query('INSERT INTO cliente (nombre, email, pass_hash) VALUES (?, ?, ?)', [nombre, email, pass_hash], (err, result) => {
        if (err) return res.status(500).json({ ok: false, message: 'Error al registrar cliente.' });
        res.json({ ok: true, message: 'Registro exitoso. Ahora puedes iniciar sesión.' });
      });
    });
  });
};

exports.login = (req, res) => {
  const { email, pass } = req.body;
  if (!email || !pass) return res.status(400).json({ ok: false, message: 'Correo y contraseña requeridos.' });
  req.getConnection((err, conn) => {
    if (err) return res.status(500).json({ ok: false, message: 'Error de conexión.' });
    conn.query('SELECT id, nombre, email, pass_hash, rol FROM cliente WHERE email = ?', [email], (err, results) => {
      if (err) return res.status(500).json({ ok: false, message: 'Error en la consulta.' });
      if (results.length === 0) return res.status(401).json({ ok: false, message: 'Credenciales incorrectas.' });
      const user = results[0];
      if (!bcrypt.compareSync(pass, user.pass_hash)) return res.status(401).json({ ok: false, message: 'Credenciales incorrectas.' });
      req.session.user = { id: user.id, nombre: user.nombre, email: user.email, rol: user.rol || 'cliente' };
      res.json({ ok: true, message: `Bienvenido, ${user.nombre}!`, user: req.session.user });
    });
  });
};

exports.me = (req, res) => {
  if (req.session && req.session.user) return res.json({ ok: true, user: req.session.user });
  res.json({ ok: false, user: null });
};

exports.logout = (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ ok: false, message: 'Error al cerrar sesión.' });
    res.json({ ok: true, message: 'Sesión cerrada.' });
  });
};
