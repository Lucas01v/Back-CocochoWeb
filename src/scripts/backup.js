const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const Product = require('../models/Product');
const Image = require('../models/Image');

/**
 * Exports products and images collections to a timestamped JSON file in backups/.
 */
const runBackup = async () => {
  const mongoUrl = process.env.MONGO_URL;
  if (!mongoUrl) {
    console.error('Error: MONGO_URL no está definida en las variables de entorno.');
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUrl);

    const [products, images] = await Promise.all([
      Product.find().select('-__v').lean(),
      Image.find().select('-__v').lean()
    ]);

    const backupsDir = path.resolve(__dirname, '../../backups');
    fs.mkdirSync(backupsDir, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup-${timestamp}.json`;
    const filePath = path.join(backupsDir, filename);

    const payload = {
      createdAt: new Date().toISOString(),
      counts: {
        products: products.length,
        images: images.length
      },
      collections: {
        products,
        images
      }
    };

    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
    console.log(`Backup generado exitosamente: ${filePath}`);
    console.log(`Productos: ${products.length}, Imágenes: ${images.length}`);
  } catch (error) {
    console.error('Error al generar el backup:', error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }
};

runBackup();
