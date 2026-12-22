const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const { getAllProducts, getProductById, createProduct, updateProduct, deleteProduct } = require('../controllers/productController');
const { getImages, createImage, updateImage, deleteImage } = require('../controllers/imageController');
const { login } = require('../controllers/authController');
const { verifyAdminToken } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/multer');
const { getProductsByCarousel, getCarouselCounts } = require('../controllers/carruselController');
const { VALID_CAROUSELS, parseAndValidateCarousel } = require('../utils/carouselHelper');
const adminRouter = express.Router();

const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: 'Datos inválidos', errors: errors.array() });
  }
  return next();
};

const loginValidation = [
  body('email').trim().isEmail().withMessage('Email inválido'),
  body('password').isString().notEmpty().withMessage('La contraseña es requerida'),
  validateRequest
];

const carouselBodyValidation = body('carousel')
  .optional()
  .custom((value) => {
    parseAndValidateCarousel(value);
    return true;
  });

const imagePlanBodyValidation = body('imagePlan')
  .optional()
  .custom((value) => {
    parseImagePlan(value);
    return true;
  });

const carouselTypeValidation = [
  param('type')
    .isIn(VALID_CAROUSELS)
    .withMessage(`Tipo de carrusel inválido. Valores permitidos: ${VALID_CAROUSELS.join(', ')}`),
  validateRequest
];

const createProductValidation = [
  body('nombre').trim().notEmpty().withMessage('El nombre es requerido'),
  body('stock').isInt({ min: 0 }).withMessage('El stock debe ser un entero mayor o igual a 0'),
  body('precio').isFloat({ min: 0 }).withMessage('El precio debe ser un número mayor o igual a 0'),
  body('promocion').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('La promoción debe ser un número mayor o igual a 0'),
  body('categoria').trim().notEmpty().withMessage('La categoría es requerida'),
  body('descripcion').trim().notEmpty().withMessage('La descripción es requerida'),
  carouselBodyValidation,
  validateRequest
];

const updateProductValidation = [
  param('id').isMongoId().withMessage('ID de producto inválido'),
  body('nombre').optional().trim().notEmpty().withMessage('El nombre no puede estar vacío'),
  body('stock').optional().isInt({ min: 0 }).withMessage('El stock debe ser un entero mayor o igual a 0'),
  body('precio').optional().isFloat({ min: 0 }).withMessage('El precio debe ser un número mayor o igual a 0'),
  body('promocion').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('La promoción debe ser un número mayor o igual a 0'),
  body('categoria').optional().trim().notEmpty().withMessage('La categoría no puede estar vacía'),
  body('descripcion').optional().trim().notEmpty().withMessage('La descripción no puede estar vacía'),
  carouselBodyValidation,
  imagePlanBodyValidation,
  validateRequest
];

const mongoIdParamValidation = [
  param('id').isMongoId().withMessage('ID inválido'),
  validateRequest
];

const getProductsQueryValidation = [
  query('search')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 80 })
    .withMessage('La búsqueda no puede superar los 80 caracteres'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('El límite debe ser un entero entre 1 y 50')
    .toInt(),
  query('inStock')
    .optional()
    .isBoolean()
    .withMessage('inStock debe ser un booleano')
    .toBoolean(),
  validateRequest
];

// Login
adminRouter.post('/login', loginValidation, login);

// PRODUCTOS
adminRouter.get('/products', getProductsQueryValidation, getAllProducts); // Obtener todos los productos
adminRouter.get('/products/carousel/counts', verifyAdminToken, getCarouselCounts); // Obtener cupos de carruseles (admin)
adminRouter.get('/products/carousel/:type', carouselTypeValidation, getProductsByCarousel); // Obtener productos del carrusel
adminRouter.get('/products/:id', getProductById); // Obtener un producto por ID
adminRouter.post('/products/create', verifyAdminToken, upload.array('imagenes', 2), createProductValidation, createProduct); // Crear un nuevo producto
adminRouter.patch('/products/update/:id', verifyAdminToken, upload.array('imagenes', 2), updateProductValidation, updateProduct); // Actualizar un producto por ID
adminRouter.delete('/products/delete/:id', verifyAdminToken, mongoIdParamValidation, deleteProduct); // Eliminar un producto por ID

// CARRUSEL DE IMÁGENES
adminRouter.get('/images', getImages); // Listar imágenes
adminRouter.post('/images', verifyAdminToken, upload.single('image'), createImage); // Crear imagen
adminRouter.put('/images/:id', verifyAdminToken, mongoIdParamValidation, upload.single('image'), updateImage); // Actualizar imagen
adminRouter.delete('/images/:id', verifyAdminToken, mongoIdParamValidation, deleteImage); // Eliminar imagen

module.exports = adminRouter;
