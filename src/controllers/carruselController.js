const Product = require('../models/Product');

// Obtener productos para un carrusel específico
const getProductsByCarousel = async (req, res) => {
  const { type } = req.params;

  try {
    // Filtra los productos que contengan el valor 'type' en el array 'carousel'
    const products = await Product.find({ carousel: type }).select('-__v').lean();
    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({ message: 'Error obteniendo los productos' });
  }
};

module.exports = getProductsByCarousel;
