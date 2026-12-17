const cloudinary = require('../config/cloudinary');

/**
 * Extrae el public_id completo (incluyendo subcarpetas) desde una URL de Cloudinary.
 * @param {string} url
 * @returns {string|null}
 */
const extractPublicIdFromUrl = (url) => {
  if (!url || typeof url !== 'string') {
    return null;
  }

  const uploadMarker = '/upload/';
  const uploadIndex = url.indexOf(uploadMarker);
  if (uploadIndex === -1) {
    return null;
  }

  const afterUpload = url.slice(uploadIndex + uploadMarker.length).split(/[?#]/)[0];
  const segments = afterUpload.split('/').filter(Boolean);
  if (segments.length === 0) {
    return null;
  }

  const versionIndex = segments.findIndex((segment) => /^v\d+$/.test(segment));
  let assetSegments;

  if (versionIndex !== -1) {
    assetSegments = segments.slice(versionIndex + 1);
  } else {
    const transformPattern = /^(?:[a-z]{1,3}_[^/]+)(?:,[a-z]{1,3}_[^/]+)*$/;
    let startIndex = 0;
    while (
      startIndex < segments.length - 1 &&
      (segments[startIndex].includes(',') || transformPattern.test(segments[startIndex]))
    ) {
      startIndex += 1;
    }
    assetSegments = segments.slice(startIndex);
  }

  if (assetSegments.length === 0) {
    return null;
  }

  const joined = assetSegments.join('/');
  return joined.replace(/\.[^/.]+$/, '');
};

/**
 * Sube un buffer de imagen a Cloudinary dentro de la carpeta indicada.
 * @param {Buffer} buffer
 * @param {string} folder
 * @returns {Promise<object>}
 */
const uploadBufferToCloudinary = (buffer, folder) => {
  if (!buffer) {
    return Promise.reject(new Error('Buffer de imagen inválido'));
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        return resolve(result);
      }
    );

    uploadStream.end(buffer);
  });
};

/**
 * Elimina un asset de Cloudinary a partir de su public_id o URL.
 * @param {string} publicIdOrUrl
 * @returns {Promise<object|null>}
 */
const destroyCloudinaryAsset = async (publicIdOrUrl) => {
  if (!publicIdOrUrl || typeof publicIdOrUrl !== 'string') {
    return null;
  }

  const publicId = /^https?:\/\//i.test(publicIdOrUrl)
    ? extractPublicIdFromUrl(publicIdOrUrl)
    : publicIdOrUrl.trim();

  if (!publicId) {
    return null;
  }

  try {
    return await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (error) {
    console.error('Error al eliminar imagen de Cloudinary:', error.message);
    return null;
  }
};

module.exports = {
  extractPublicIdFromUrl,
  uploadBufferToCloudinary,
  destroyCloudinaryAsset
};
