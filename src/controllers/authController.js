const jwt = require('jsonwebtoken');

// Login administrador
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const emailAdmin = process.env.EMAIL_ADMIN;
    const passAdmin = process.env.PASS_ADMIN;

    if (!emailAdmin || !passAdmin || !process.env.JWT_SECRET_ADMIN) {
      return res.status(500).json({ error: 'Configuración de autenticación incompleta' });
    }

    if (email === emailAdmin && password === passAdmin) {
      const token = jwt.sign({ email }, process.env.JWT_SECRET_ADMIN, { expiresIn: '1h' });
      return res.status(200).send({ message: 'Logueo correcto como Usuario Admin', token });
    }

    return res.status(401).send({ error: 'Credenciales inválidas' });
  } catch (err) {
    console.error('Error en el login:', err);
    return res.status(500).send({ error: 'An unexpected error occurred' });
  }
};

module.exports = { login };