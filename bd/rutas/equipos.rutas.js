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

// GET /api/equipos/:id → un equipo
router.get("/:id", async (req, res, next) => {
  try {
    const equipo = await Equipo.findById(req.params.id).populate(
      "sala",
      "clave nombre edificio",
    );
    if (!equipo) {
      return res.status(404).json({ mensaje: "Equipo no encontrado" });
    }
    res.status(200).json(equipo);
  } catch (e) {
    next(e);
  }
});

// POST /api/equipos → crear un equipo
router.post("/", async (req, res, next) => {
  try {
    const nuevoEquipo = new Equipo(req.body);
    const equipoGuardado = await nuevoEquipo.save();
    res.status(201).json(equipoGuardado);
  } catch (e) {
    next(e);
  }
});

// PUT /api/equipos/:id → actualizar un equipo
router.put("/:id", async (req, res, next) => {
  try {
    const equipoActualizado = await Equipo.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: "after", runValidators: true },
    ).populate("sala", "clave nombre edificio");
    if (!equipoActualizado) {
      return res.status(404).json({ mensaje: "Equipo no encontrado" });
    }
    res.status(200).json(equipoActualizado);
  } catch (e) {
    next(e);
  }
});

// DELETE /api/equipos/:id → eliminar un equipo
router.delete("/:id", async (req, res, next) => {
  try {
    const equipoEliminado = await Equipo.findByIdAndDelete(req.params.id);
    if (!equipoEliminado) {
      return res.status(404).json({ mensaje: "Equipo no encontrado" });
    }
    res
      .status(200)
      .json({ mensaje: "Equipo eliminado", equipo: equipoEliminado });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
