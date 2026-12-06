// CRUD de equipos: todas las rutas de este archivo empiezan con /api/equipos
// (se conecta en rutas/index.js).
const { Router } = require("express");

const Equipo = require("../modelos/equipo.modelo");

const router = Router();

// GET /api/equipos → lista de equipos, con filtros y orden
// Ejemplo: /api/equipos?tipo=proyector&estado=bueno&orden=nombre
router.get("/", async (req, res, next) => {
  try {
    const filtro = {};

    // Búsqueda por nombre o No. de inventario
    if (req.query.buscar) {
      filtro.$or = [
        { nombre: { $regex: req.query.buscar, $options: "i" } },
        { noInventario: { $regex: req.query.buscar, $options: "i" } },
      ];
    }
    if (req.query.tipo) filtro.tipo = req.query.tipo;
    if (req.query.estado) filtro.estado = req.query.estado;
    if (req.query.sala) filtro.sala = req.query.sala;

    let orden = { nombre: 1 };
    if (req.query.orden === "noInventario") orden = { noInventario: 1 };
    if (req.query.orden === "estado") orden = { estado: 1, nombre: 1 };

    const equipos = await Equipo.find(filtro)
      .populate("sala", "clave nombre edificio") // trae los datos de la sala donde está
      .select("-createdAt -updatedAt")
      .sort(orden);
    res.status(200).json(equipos);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
