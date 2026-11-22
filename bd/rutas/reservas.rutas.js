// CRUD de reservas: todas las rutas de este archivo empiezan con /api/reservas
// (se conecta en rutas/index.js). El código se agrega paso a paso: ver Help/tareas/.
const { Router } = require('express');
const Reserva = require('../modelos/reserva.modelo');
const Usuario = require('../modelos/usuario.modelo');

const router = Router();

// Qué datos traer de cada relación (populate)
const DATOS_USUARIO = 'noControl nombreCompleto rol carrera';
const DATOS_SALA = 'clave nombre edificio capacidad';
const DATOS_EQUIPOS = 'noInventario nombre tipo';

// El formulario manda la fecha y las horas por separado ("2026-11-20", "10:00").
// En la base se guardan como Date: esta función las junta.
function juntarFechaHora(fecha, hora) {
  return new Date(`${fecha}T${hora}:00`);
}

// GET /api/reservas → lista de reservas, con filtros
// Ejemplo: /api/reservas?periodo=proximas&estado=pendiente
router.get('/', async (req, res, next) => {
  try {
    const filtro = {};

    if (req.query.estado) filtro.estado = req.query.estado;
    if (req.query.sala) filtro.sala = req.query.sala;
    if (req.query.periodo === 'proximas') filtro.fin = { $gt: new Date() };
    if (req.query.periodo === 'pasadas') filtro.fin = { $lte: new Date() };

    // Reservas de un día: desde las 00:00 de ese día hasta las 00:00 del siguiente
    if (req.query.fecha) {
      const inicioDia = juntarFechaHora(req.query.fecha, '00:00');
      const finDia = new Date(inicioDia);
      finDia.setDate(finDia.getDate() + 1);
      filtro.inicio = { $gte: inicioDia, $lt: finDia };
    }

    // Búsqueda por No. de control: primero se buscan los usuarios y luego sus reservas
    if (req.query.noControl) {
      const usuarios = await Usuario.find({ noControl: { $regex: '^' + req.query.noControl, $options: 'i' } });
      filtro.usuario = { $in: usuarios.map((u) => u._id) };
    }

    // Un alumno o docente solo ve sus propias reservas
    if (!req.esAdmin) filtro.usuario = req.usuario._id;

    const reservas = await Reserva.find(filtro)
      .populate('usuario', DATOS_USUARIO)
      .populate('sala', DATOS_SALA)
      .populate('equipos', DATOS_EQUIPOS)
      .sort({ inicio: 1 });
    res.status(200).json(reservas);
  } catch (e) {
    next(e);
  }
});

// GET /api/reservas/:id → una reserva
router.get('/:id', async (req, res, next) => {
  try {
    const reserva = await Reserva.findById(req.params.id)
      .populate('usuario', DATOS_USUARIO)
      .populate('sala', DATOS_SALA)
      .populate('equipos', DATOS_EQUIPOS);
    // Si no existe, o no es suya (y no es admin), se responde igual: no encontrada
    if (!reserva || (!req.esAdmin && String(reserva.usuario?._id) !== String(req.usuario._id))) {
      return res.status(404).json({ mensaje: 'Reserva no encontrada' });
    }
    res.status(200).json(reserva);
  } catch (e) {
    next(e);
  }
});

module.exports = router;