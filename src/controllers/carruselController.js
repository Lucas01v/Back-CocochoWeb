const Product = require('../models/Product');
const { VALID_CAROUSELS, MAX_CAROUSEL_ITEMS } = require('../utils/carouselHelper');

// Obtener productos para un carrusel específico (público: solo con stock y tope de 8)
const getProductsByCarousel = async (req, res) => {
  const { type } = req.params;

  if (!VALID_CAROUSELS.includes(type)) {
    return res.status(400).json({
      message: `Tipo de carrusel inválido. Valores permitidos: ${VALID_CAROUSELS.join(', ')}`
    });
  }

  try {
    const products = await Product.find({
      carousel: type,
      stock: { $gt: 0 }
    })
      .select('-__v')
      .limit(MAX_CAROUSEL_ITEMS)
      .lean();

    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({ message: 'Error obteniendo los productos' });
  }
};

// Obtener cantidad actual de productos asignados a cada carrusel (admin)
const getCarouselCounts = async (req, res) => {
  try {
    const entries = await Promise.all(
      VALID_CAROUSELS.map(async (type) => [
        type,
        await Product.countDocuments({ carousel: type })
      ])
    );

    res.status(200).json({
      counts: Object.fromEntries(entries),
      max: MAX_CAROUSEL_ITEMS
    });
  } catch (error) {
    res.status(500).json({ message: 'Error obteniendo los contadores de carruseles' });
  }
};

module.exports = { getProductsByCarousel, getCarouselCounts };
