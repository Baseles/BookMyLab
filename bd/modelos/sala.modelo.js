const mongoose = require('mongoose');
const { TIPOS_SALA } = require('../config/catalogos'); // la lista de tipos permitidos

const salaSchema = new mongoose.Schema(
  {
    clave: {
      type: String,
      required: [true, 'La clave es obligatoria'],
      unique: true,      
      trim: true,        
      uppercase: true,
    },
    nombre: {
      type: String,
      required: [true, 'El nombre es obligatorio'],
      trim: true,
      minlength: [3, 'Mínimo 3 caracteres'],
      maxlength: [60, 'Máximo 60 caracteres'],
    },
    tipo: {
      type: String,
      required: [true, 'El tipo es obligatorio'],
      enum: { values: TIPOS_SALA, message: 'Tipo de sala no válido' }, // solo acepta valores de la lista
    },
    edificio: {
      type: String,
      required: [true, 'El edificio es obligatorio'],
      trim: true,
      uppercase: true,
    },
    capacidad: {
      type: Number,
      required: [true, 'La capacidad es obligatoria'],
      min: [1, 'Debe ser al menos 1 persona'],
      max: [500, 'Máximo 500 personas'],
    },
    horaApertura: {
      type: String,
      default: '07:00',
      match: [/^\d{2}:\d{2}$/, 'Hora inválida (HH:MM)'],
    },
    horaCierre: {
      type: String,
      default: '21:00',
      match: [/^\d{2}:\d{2}$/, 'Hora inválida (HH:MM)'],
    },
    disponible: { type: Boolean, default: true },
    descripcion: { type: String, trim: true, maxlength: [200, 'Máximo 200 caracteres'] },
  },
  { timestamps: true } 
);

const Sala = mongoose.model('Sala', salaSchema, 'salas');

module.exports = Sala;
