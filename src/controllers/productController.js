const Product = require('../models/Product');
const {
  uploadBufferToCloudinary,
  destroyCloudinaryAsset
} = require('../utils/cloudinaryHelper');
const {
  MAX_CAROUSEL_ITEMS,
  parseAndValidateCarousel
} = require('../utils/carouselHelper');
const { buildAccentInsensitiveRegex } = require('../utils/searchHelper');

const PRODUCT_FOLDER = 'cococho/products';

/**
 * Normaliza el campo talle aceptando array, JSON stringificado o texto separado por comas.
 * @param {string|string[]|undefined|null} rawTalle
 * @returns {string[]|undefined}
 */
const normalizeTalle = (rawTalle) => {
  if (rawTalle === undefined || rawTalle === null) {
    return undefined;
  }

  if (Array.isArray(rawTalle)) {
    return rawTalle.map((item) => String(item).trim()).filter(Boolean);
  }

  if (typeof rawTalle === 'string') {
    const trimmed = rawTalle.trim();
    if (!trimmed) {
      return [];
    }

    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
      } catch (_error) {
        // Fallback a separación por comas si no es JSON válido
      }
    }

    return trimmed.split(',').map((item) => item.trim()).filter(Boolean);
  }

  return [];
};

const uploadProductImages = async (files) => {
  if (!files || files.length === 0) {
    return { imagenes: [], imagenesPublicIds: [] };
  }

  const results = await Promise.all(
    files.map((file) => uploadBufferToCloudinary(file.buffer, PRODUCT_FOLDER))
  );

  return {
    imagenes: results.map((result) => result.secure_url),
    imagenesPublicIds: results.map((result) => result.public_id)
  };
};

const validateCarouselLimits = async (carousels, excludeProductId = null) => {
  for (const type of carousels) {
    const query = excludeProductId
      ? { carousel: type, _id: { $ne: excludeProductId } }
      : { carousel: type };

    const count = await Product.countDocuments(query);
    if (count >= MAX_CAROUSEL_ITEMS) {
      return `El carrusel "${type}" ya alcanzó el máximo de ${MAX_CAROUSEL_ITEMS} productos.`;
    }
  }
  return null;
};

// Crear un nuevo producto
const createProduct = async (req, res) => {
  try {
    const { nombre, stock, precio, promocion, categoria, descripcion, talle, carousel } = req.body;
    const normalizedCarousel = parseAndValidateCarousel(carousel) ?? [];

    const limitError = await validateCarouselLimits(normalizedCarousel);
    if (limitError) {
      return res.status(400).json({ message: limitError });
    }

    const { imagenes, imagenesPublicIds } = await uploadProductImages(req.files);

    const productData = {
      nombre,
      stock,
      precio,
      promocion,
      categoria,
      descripcion,
      talle: normalizeTalle(talle) ?? [],
      carousel: normalizedCarousel,
      imagenes,
      imagenesPublicIds
    };

    const product = new Product(productData);
    await product.save();
    res.status(201).json({ message: 'Producto creado exitosamente', producto: product });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Obtener todos los productos
const getAllProducts = async (req, res) => {
  try {
    const { search, limit, inStock } = req.query;
    const filter = {};

    if (typeof search === 'string' && search.trim()) {
      const regex = buildAccentInsensitiveRegex(search);
      filter.$or = [
        { nombre: regex },
        { categoria: regex },
        { descripcion: regex }
      ];
    }

    if (inStock === true) {
      filter.stock = { $gt: 0 };
    }

    const projection = limit !== undefined
      ? 'nombre precio promocion imagenes categoria stock'
      : '-__v';

    const query = Product.find(filter).select(projection);

    if (limit !== undefined) {
      query.limit(limit);
    }

    const products = await query.lean();
    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Obtener un producto por ID
const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).select('-__v').lean();
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }
    res.status(200).json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Actualizar un producto por ID
const updateProduct = async (req, res) => {
  try {
    const existingProduct = await Product.findById(req.params.id);
    if (!existingProduct) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    const { nombre, stock, precio, promocion, categoria, descripcion, talle, carousel } = req.body;
    const updatedProductData = {};

    if (nombre !== undefined) updatedProductData.nombre = nombre;
    if (stock !== undefined) updatedProductData.stock = stock;
    if (precio !== undefined) updatedProductData.precio = precio;
    if (promocion !== undefined) updatedProductData.promocion = promocion;
    if (categoria !== undefined) updatedProductData.categoria = categoria;
    if (descripcion !== undefined) updatedProductData.descripcion = descripcion;

    const normalizedCarousel = parseAndValidateCarousel(carousel);
    if (normalizedCarousel !== undefined) {
      const limitError = await validateCarouselLimits(normalizedCarousel, req.params.id);
      if (limitError) {
        return res.status(400).json({ message: limitError });
      }
      updatedProductData.carousel = normalizedCarousel;
    }

    const normalizedTalle = normalizeTalle(talle);
    if (normalizedTalle !== undefined) {
      updatedProductData.talle = normalizedTalle;
    }

    const { imagenes, imagenesPublicIds } = await uploadProductImages(req.files);
    if (imagenes.length > 0) {
      updatedProductData.imagenes = imagenes;
      updatedProductData.imagenesPublicIds = imagenesPublicIds;
    }

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      updatedProductData,
      { new: true, runValidators: true }
    )
      .select('-__v')
      .lean();

    if (imagenes.length > 0) {
      const previousAssets = (existingProduct.imagenes || []).map(
        (url, idx) => existingProduct.imagenesPublicIds?.[idx] || url
      );
      await Promise.all(previousAssets.map((asset) => destroyCloudinaryAsset(asset)));
    }

    res.status(200).json({ message: 'Producto actualizado exitosamente', producto: product });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Eliminar un producto por ID
const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }

    const assetsToDelete = (product.imagenes || []).map(
      (url, idx) => product.imagenesPublicIds?.[idx] || url
    );
    await Promise.all(assetsToDelete.map((asset) => destroyCloudinaryAsset(asset)));

    res.status(200).json({ message: 'Producto eliminado' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { createProduct, getAllProducts, getProductById, updateProduct, deleteProduct };
