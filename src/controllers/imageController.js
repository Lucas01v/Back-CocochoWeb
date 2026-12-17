const Image = require('../models/Image');
const {
  extractPublicIdFromUrl,
  uploadBufferToCloudinary,
  destroyCloudinaryAsset
} = require('../utils/cloudinaryHelper');

const CAROUSEL_FOLDER = 'cococho/carousel';

const getImages = async (req, res) => {
  try {
    const images = await Image.find().select('-__v').lean();
    res.status(200).json(images);
  } catch (error) {
    console.error('Error al obtener imágenes del carrusel:', error.message);
    res.status(500).json({ message: error.message });
  }
};

const createImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No se ha cargado ningún archivo' });
    }

    const result = await uploadBufferToCloudinary(req.file.buffer, CAROUSEL_FOLDER);
    const image = new Image({
      url: result.secure_url,
      public_id: result.public_id
    });
    await image.save();

    res.status(201).json({ message: 'Imagen creada con éxito', image });
  } catch (error) {
    console.error('Error al crear imagen del carrusel:', error.message);
    res.status(500).json({ message: error.message });
  }
};

const updateImage = async (req, res) => {
  try {
    const { id } = req.params;
    const image = await Image.findById(id);
    if (!image) {
      return res.status(404).json({ message: 'Imagen no encontrada' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No se ha cargado ningún archivo' });
    }

    const previousAsset = image.public_id || extractPublicIdFromUrl(image.url);
    const result = await uploadBufferToCloudinary(req.file.buffer, CAROUSEL_FOLDER);

    image.url = result.secure_url;
    image.public_id = result.public_id;
    await image.save();

    await destroyCloudinaryAsset(previousAsset);

    res.status(200).json({ message: 'Imagen actualizada con éxito', image });
  } catch (error) {
    console.error('Error al actualizar imagen del carrusel:', error.message);
    res.status(500).json({ message: error.message });
  }
};

const deleteImage = async (req, res) => {
  try {
    const image = await Image.findByIdAndDelete(req.params.id);
    if (!image) {
      return res.status(404).json({ message: 'Imagen no encontrada' });
    }

    const assetToDelete = image.public_id || extractPublicIdFromUrl(image.url);
    await destroyCloudinaryAsset(assetToDelete);

    res.status(200).json({ message: 'Imagen eliminada con éxito' });
  } catch (error) {
    console.error('Error al eliminar imagen del carrusel:', error.message);
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getImages, createImage, updateImage, deleteImage };
