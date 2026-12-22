const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
  url: { type: String, required: true },
  public_id: { type: String },
  uploadedAt: { type: Date, default: Date.now }
},{ collection: 'images' });

const Image = mongoose.model('Image', imageSchema);

module.exports = Image;
