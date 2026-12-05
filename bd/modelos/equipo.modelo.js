// Modelo Equipo: material que se presta (proyector, laptop, microscopio...). Cada equipo se guarda en una sala.
const mongoose = require("mongoose");
const { TIPOS_EQUIPO, ESTADOS_EQUIPO } = require("../config/catalogos");

const equipoSchema = new mongoose.Schema(
  {
    noInventario: {
      type: String,
      required: [true, "El No. de inventario es obligatorio"],
      unique: true,
      trim: true,
      uppercase: true,
    },
    nombre: {
      type: String,
      required: [true, "El nombre es obligatorio"],
      trim: true,
      minlength: [2, "Mínimo 2 caracteres"],
      maxlength: [60, "Máximo 60 caracteres"],
    },
    tipo: {
      type: String,
      required: [true, "El tipo es obligatorio"],
      enum: { values: TIPOS_EQUIPO, message: "Tipo de equipo no válido" },
    },
    estado: {
      type: String,
      enum: { values: ESTADOS_EQUIPO, message: "Estado no válido" },
      default: "bueno",
    },
    // Relación con Sala: igual que "autor" en el libro de clase
    sala: {
      type: mongoose.ObjectId,
      ref: "Sala",
      required: [true, "Indica en qué sala se guarda"],
    },
    notas: {
      type: String,
      trim: true,
      maxlength: [200, "Máximo 200 caracteres"],
    },
  },
  { timestamps: true },
);

const Equipo = mongoose.model("Equipo", equipoSchema, "equipos");

module.exports = Equipo;
