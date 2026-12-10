const { Router } = require('express');
const Sala = require('../modelos/sala.modelo');
const Equipo = require('../modelos/equipo.modelo');

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const filtro = {};

    // Búsqueda por nombre o clave
    if (req.query.buscar) {
      filtro.$or = [
        { nombre: { $regex: req.query.buscar, $options: 'i' } },
        { clave: { $regex: req.query.buscar, $options: 'i' } },
      ];
    }
    if (req.query.tipo) filtro.tipo = req.query.tipo;
    if (req.query.edificio) filtro.edificio = req.query.edificio.toUpperCase();
    if (req.query.capacidadMin) filtro.capacidad = { $gte: Number(req.query.capacidadMin) };
    if (req.query.disponible === 'true') filtro.disponible = true;
    if (req.query.disponible === 'false') filtro.disponible = false;

    // Ordenamiento (1 = de menor a mayor, -1 = de mayor a menor)
    let orden = { clave: 1 };
    if (req.query.orden === 'nombre') orden = { nombre: 1 };
    if (req.query.orden === 'capacidad') orden = { capacidad: 1 };
    if (req.query.orden === '-capacidad') orden = { capacidad: -1 };

    const salas = await Sala.find(filtro)
      .select('-createdAt -updatedAt')
      .sort(orden);
    res.status(200).json(salas);
  } catch (e) {
    next(e);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const sala = await Sala.findById(req.params.id);
    if (!sala) {
      return res.status(404).json({ mensaje: 'Sala no encontrada' });
    }
    res.status(200).json(sala);
  } catch (e) {
    next(e);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const nuevaSala = new Sala(req.body);
    const salaGuardada = await nuevaSala.save();
    res.status(201).json(salaGuardada);
  } catch (e) {
    next(e);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const salaActualizada = await Sala.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: 'after', runValidators: true }
    );
    if (!salaActualizada) {
      return res.status(404).json({ mensaje: 'Sala no encontrada' });
    }
    res.status(200).json(salaActualizada);
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    // No se puede borrar una sala que todavía tiene equipos guardados
    const equipos = await Equipo.countDocuments({ sala: req.params.id });
    if (equipos > 0) {
      return res.status(409).json({ mensaje: `La sala tiene ${equipos} equipo(s). Muévelos a otra sala primero.` });
    }

    const salaEliminada = await Sala.findByIdAndDelete(req.params.id);
    if (!salaEliminada) {
      return res.status(404).json({ mensaje: 'Sala no encontrada' });
    }
    res.status(200).json({ mensaje: 'Sala eliminada', sala: salaEliminada });
  } catch (e) {
    next(e);
  }
});

module.exports = router;


