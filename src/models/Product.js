const mongoose = require('mongoose');
const { VALID_CAROUSELS } = require('../utils/carouselHelper');

const productSchema = new mongoose.Schema({
  nombre: {type: String, required: true, trim: true},
  stock: {type: Number, required: true},
  precio: {type: Number, required: true},
  promocion: {type: Number, default: 0},
  categoria: {type: String, required: true},
  descripcion: {type: String, required: true},
  talle: [{type: String}],
  imagenes: [{type: String, required: true}],
  imagenesPublicIds: [{type: String}],
  carousel: {
    type: [{ type: String, enum: VALID_CAROUSELS }],
    default: []
  }
}, {timestamps: true});

productSchema.index({ nombre: 1 });
productSchema.index({ categoria: 1 });
productSchema.index({ carousel: 1 });

module.exports = mongoose.model('Product', productSchema);
