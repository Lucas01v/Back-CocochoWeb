const mongoose = require('mongoose');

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
  carousel: [{type: String, enum: ['featured', 'seasonal', 'offer', 'null'], default: null}]
}, {timestamps: true});

productSchema.index({ categoria: 1 });
productSchema.index({ carousel: 1 });

module.exports = mongoose.model('Product', productSchema);
