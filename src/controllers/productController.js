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

const cleanupUploadedAssets = async (publicIds) => {
  if (!publicIds || publicIds.length === 0) {
    return;
  }
  await Promise.all(publicIds.map((publicId) => destroyCloudinaryAsset(publicId)));
};

/**
 * Parsea y valida el plan granular de imágenes recibido en multipart/form-data.
 * @param {string|Array|undefined} rawImagePlan
 * @returns {Array<{type: 'existing', url: string}|{type: 'new', fileIndex: number}>|undefined}
 */
const parseImagePlan = (rawImagePlan) => {
  if (rawImagePlan === undefined) {
    return undefined;
  }

  let parsed;
  if (Array.isArray(rawImagePlan)) {
    parsed = rawImagePlan;
  } else if (typeof rawImagePlan === 'string') {
    const trimmed = rawImagePlan.trim();
    if (!trimmed) {
      throw new Error('imagePlan debe ser un JSON válido.');
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch (_error) {
      throw new Error('imagePlan debe ser un JSON válido.');
    }
  } else {
    throw new Error('Formato inválido para imagePlan.');
  }

  if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 2) {
    throw new Error('imagePlan debe ser un arreglo de entre 1 y 2 elementos.');
  }

  const seenUrls = new Set();
  const seenFileIndices = new Set();

  return parsed.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('Cada elemento de imagePlan debe ser un objeto válido.');
    }

    if (item.type === 'existing') {
      const url = typeof item.url === 'string' ? item.url.trim() : '';
      if (!url) {
        throw new Error('Cada imagen existente en imagePlan debe incluir una url válida.');
      }
      if (seenUrls.has(url)) {
        throw new Error('imagePlan no puede contener URLs duplicadas.');
      }
      seenUrls.add(url);
      return { type: 'existing', url };
    }

    if (item.type === 'new') {
      if (!Number.isInteger(item.fileIndex) || item.fileIndex < 0) {
        throw new Error('Cada imagen nueva en imagePlan debe incluir un fileIndex entero mayor o igual a 0.');
      }
      if (seenFileIndices.has(item.fileIndex)) {
        throw new Error('imagePlan no puede contener fileIndex duplicados.');
      }
      seenFileIndices.add(item.fileIndex);
      return { type: 'new', fileIndex: item.fileIndex };
    }

    throw new Error('Cada elemento de imagePlan debe tener type "existing" o "new".');
  });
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
    try {
      await product.save();
    } catch (dbError) {
      await cleanupUploadedAssets(imagenesPublicIds);
      throw dbError;
    }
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

    const { nombre, stock, precio, promocion, categoria, descripcion, talle, carousel, imagePlan } = req.body;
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

    const parsedImagePlan = parseImagePlan(imagePlan);
    const files = req.files || [];
    let uploadedPublicIds = [];
    let assetsToDestroy = [];

    if (parsedImagePlan !== undefined) {
      // Caso A: actualización granular según imagePlan
      const existingImages = existingProduct.imagenes || [];
      const existingPublicIds = existingProduct.imagenesPublicIds || [];
      const keptOriginalIndices = new Set();

      for (const item of parsedImagePlan) {
        if (item.type === 'existing') {
          const origIdx = existingImages.indexOf(item.url);
          if (origIdx === -1) {
            return res.status(400).json({
              message: `La imagen existente "${item.url}" no pertenece al producto.`
            });
          }
          keptOriginalIndices.add(origIdx);
        }
      }

      const newItems = parsedImagePlan.filter((item) => item.type === 'new');
      const hasInvalidFileIndex = newItems.some((item) => item.fileIndex >= files.length);
      if (newItems.length !== files.length || hasInvalidFileIndex) {
        return res.status(400).json({
          message: 'Los índices de archivos nuevos en imagePlan no coinciden con las imágenes adjuntas.'
        });
      }

      const uploaded = await uploadProductImages(files);
      uploadedPublicIds = uploaded.imagenesPublicIds;

      const nextImagenes = [];
      const nextImagenesPublicIds = [];
      for (const item of parsedImagePlan) {
        if (item.type === 'existing') {
          const origIdx = existingImages.indexOf(item.url);
          nextImagenes.push(existingImages[origIdx]);
          nextImagenesPublicIds.push(existingPublicIds[origIdx] || '');
        } else {
          nextImagenes.push(uploaded.imagenes[item.fileIndex]);
          nextImagenesPublicIds.push(uploaded.imagenesPublicIds[item.fileIndex]);
        }
      }

      updatedProductData.imagenes = nextImagenes;
      updatedProductData.imagenesPublicIds = nextImagenesPublicIds;

      assetsToDestroy = existingImages
        .map((url, idx) => (!keptOriginalIndices.has(idx) ? (existingPublicIds[idx] || url) : null))
        .filter(Boolean);
    } else {
      // Caso B: retrocompatibilidad cuando no se envía imagePlan
      const uploaded = await uploadProductImages(files);
      if (uploaded.imagenes.length > 0) {
        uploadedPublicIds = uploaded.imagenesPublicIds;
        updatedProductData.imagenes = uploaded.imagenes;
        updatedProductData.imagenesPublicIds = uploaded.imagenesPublicIds;
        assetsToDestroy = (existingProduct.imagenes || []).map(
          (url, idx) => existingProduct.imagenesPublicIds?.[idx] || url
        );
      }
    }

    let product;
    try {
      product = await Product.findByIdAndUpdate(
        req.params.id,
        updatedProductData,
        { new: true, runValidators: true }
      )
        .select('-__v')
        .lean();
    } catch (dbError) {
      await cleanupUploadedAssets(uploadedPublicIds);
      throw dbError;
    }

    if (assetsToDestroy.length > 0) {
      await Promise.all(assetsToDestroy.map((asset) => destroyCloudinaryAsset(asset)));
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

module.exports = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  parseImagePlan
};
