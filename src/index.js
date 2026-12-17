//DEPENDENCIAS
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const multer = require('multer');
const app = express();

//CONEXIONES Y RUTAS
const mongoose = require('mongoose');
const connectDB = require('./config/db');//conexión a la bd
const adminRouter = require('./routes/adminRoutes');
const bodyParser = require('body-parser');

app.use(morgan('combined')); //Uso de morgan

require('dotenv').config(); //Lectura de variables de entorno

app.use(express.json());

//CONFIGURACIÓN DE CORS
const defaultOrigins = [
  'http://localhost:5000',
  'http://localhost:5173',
  'https://cocochoweb.vercel.app',
  'https://www.cocochoweb.store'
];
const envOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
  : [];
const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

app.use(cors({
    origin: allowedOrigins,
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

//RUTAS
app.get('/health', (req, res) => {
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  const readyState = mongoose.connection.readyState;
  res.status(200).json({
    status: 'ok',
    dbState: readyState,
    dbStatus: dbStates[readyState] || 'unknown'
  });
});

app.use('/auth', adminRouter);
app.use('/admin', adminRouter);

// Manejar errores de multer
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ message: err.message });
    } else if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });

// CONEXIÓN A BD
connectDB(); 

// Aumentar el tiempo de espera de la solicitud
const PORT = process.env.PORT;
const server = app.listen(process.env.PORT || 5000, () => {
  console.log(`Servidor escuchando en el puerto ${PORT}`);
});

server.setTimeout(2 * 60 * 1000); //Tiempo de espera
