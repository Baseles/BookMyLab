// CRUD de reservas: todas las rutas de este archivo empiezan con /api/reservas
// (se conecta en rutas/index.js). El código se agrega paso a paso: ver Help/tareas/.
const { Router } = require('express');
const Reserva = require('../modelos/reserva.modelo');
const Usuario = require('../modelos/usuario.modelo');

//nuevo omg
const Sala = require('../modelos/sala.modelo');
const { REGLAS } = require('../config/catalogos');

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

//nuevo lol
// Valida el horario de una reserva. Devuelve un mensaje de error o null si está bien.
async function validarHorario(salaId, inicio, fin) {
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) {
    return { campo: 'horaInicio', mensaje: 'Fecha u hora no válida' };
  }
  if (inicio.getMinutes() % 15 !== 0 || fin.getMinutes() % 15 !== 0) {
    return { campo: 'horaInicio', mensaje: 'Solo se permiten los minutos 00, 15, 30 o 45' };
  }
  if (fin <= inicio) {
    return { campo: 'horaFin', mensaje: 'La hora de fin debe ser después del inicio' };
  }
  if (inicio < new Date()) {
    return { campo: 'horaInicio', mensaje: 'No puedes reservar en el pasado' };
  }

  const minutos = (fin - inicio) / 60000;
  if (minutos < REGLAS.duracionMinimaMin) {
    return { campo: 'horaFin', mensaje: `La reserva debe durar al menos ${REGLAS.duracionMinimaMin} minutos` };
  }
  if (minutos > REGLAS.duracionMaximaMin) {
    return { campo: 'horaFin', mensaje: `La reserva puede durar máximo ${REGLAS.duracionMaximaMin / 60} horas` };
  }

  // Dentro del horario de la sala
  const sala = await Sala.findById(salaId);
  if (!sala) return { campo: 'sala', mensaje: 'La sala no existe' };

  const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (hhmm(inicio) < sala.horaApertura || hhmm(fin) > sala.horaCierre) {
    return { campo: 'horaInicio', mensaje: `La sala abre de ${sala.horaApertura} a ${sala.horaCierre}` };
  }
  return null;
}

// Busca otra reserva activa de la misma sala que se cruce con ese horario.
// Dos horarios se cruzan si uno empieza antes de que el otro termine, y viceversa.
async function buscarChoque(sala, inicio, fin, idQueNoCuenta) {
  const filtro = {
    sala: sala,
    estado: { $in: ['pendiente', 'aprobada'] },
    inicio: { $lt: fin },
    fin: { $gt: inicio },
  };
  if (idQueNoCuenta) filtro._id = { $ne: idQueNoCuenta }; // al editar, no compararla consigo misma
  return Reserva.findOne(filtro);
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

// POST /api/reservas → crear una reserva (siempre empieza como "pendiente")
router.post('/', async (req, res, next) => {
  try {
    const datos = {
      usuario: req.esAdmin ? req.body.usuario : req.usuario._id, // un alumno reserva a su nombre
      sala: req.body.sala,
      equipos: req.body.equipos || [],
      inicio: juntarFechaHora(req.body.fecha, req.body.horaInicio),
      fin: juntarFechaHora(req.body.fecha, req.body.horaFin),
      asistentes: req.body.asistentes,
      motivo: req.body.motivo,
    };
    //nuevo omg
    const errorHorario = await validarHorario(datos.sala, datos.inicio, datos.fin);
    if (errorHorario) {
      return res.status(400).json({
        mensaje: errorHorario.mensaje,
        campos: { [errorHorario.campo]: errorHorario.mensaje },
      });
    }
    //
    const choque = await buscarChoque(datos.sala, datos.inicio, datos.fin);
    if (choque) {
      return res.status(409).json({
        mensaje: 'La sala ya está reservada en ese horario',
        campos: { horaInicio: 'Se cruza con otra reserva' },
      });
    }

    const nuevaReserva = new Reserva(datos);
    const reservaGuardada = await nuevaReserva.save();
    res.status(201).json(reservaGuardada);
  } catch (e) {
    next(e);
  }
});

// PUT /api/reservas/:id → actualizar una reserva
// Llega de dos formas:
//  1) Solo { estado }: los botones Aprobar, Rechazar o Cancelar.
//  2) El formulario completo: cuando se le da a Editar.
router.put('/:id', async (req, res, next) => {
  try {
    const reserva = await Reserva.findById(req.params.id);
    if (!reserva || (!req.esAdmin && String(reserva.usuario) !== String(req.usuario._id))) {
      return res.status(404).json({ mensaje: 'Reserva no encontrada' });
    }

    if (req.body.fecha === undefined) {
      // 1) Solo cambia el estado. Un alumno solo puede cancelar.
      if (!req.esAdmin && req.body.estado !== 'cancelada') {
        return res.status(403).json({ mensaje: 'Solo el administrador puede aprobar o rechazar reservas' });
      }
      //we esto es nuevo, es para el motivo de rechazo animo
      reserva.estado = req.body.estado;
      if (req.body.estado === 'rechazada') {
        if (!req.body.motivoRechazo || !req.body.motivoRechazo.trim()) {
          return res.status(400).json({ mensaje: 'Indica el motivo del rechazo' });
        }
        reserva.motivoRechazo = req.body.motivoRechazo.trim();
      } else {
        reserva.motivoRechazo = undefined;
      }
      //
    } else {
      // 2) Se editó el formulario: se vuelve a revisar que la sala esté libre
      const inicio = juntarFechaHora(req.body.fecha, req.body.horaInicio);
      const fin = juntarFechaHora(req.body.fecha, req.body.horaFin);
      //este pues nuevo w
      const errorHorario = await validarHorario(req.body.sala, inicio, fin);
      if (errorHorario) {
        return res.status(400).json({
          mensaje: errorHorario.mensaje,
          campos: { [errorHorario.campo]: errorHorario.mensaje },
        });
      }
      //
      const choque = await buscarChoque(req.body.sala, inicio, fin, reserva._id);
      if (choque) {
        return res.status(409).json({
          mensaje: 'La sala ya está reservada en ese horario',
          campos: { horaInicio: 'Se cruza con otra reserva' },
        });
      }

      reserva.sala = req.body.sala;
      reserva.equipos = req.body.equipos || [];
      reserva.inicio = inicio;
      reserva.fin = fin;
      reserva.asistentes = req.body.asistentes;
      reserva.motivo = req.body.motivo;
      if (req.esAdmin) {
        reserva.usuario = req.body.usuario;
        if (req.body.estado) reserva.estado = req.body.estado;
      }
    }

    const reservaActualizada = await reserva.save(); // save() vuelve a correr las validaciones del modelo
    res.status(200).json(reservaActualizada);
  } catch (e) {
    next(e);
  }
});

// DELETE /api/reservas/:id → eliminar una reserva (solo admin)
router.delete('/:id', async (req, res, next) => {
  try {
    if (!req.esAdmin) {
      return res.status(403).json({ mensaje: 'Solo el administrador puede eliminar reservas' });
    }
    const reserva = await Reserva.findById(req.params.id);
    if (reserva?.estado === 'rechazada') {
      return res.status(409).json({ mensaje: 'Las reservas rechazadas se conservan como historial' });
    }
    const reservaEliminada = await Reserva.findByIdAndDelete(req.params.id);
    if (!reservaEliminada) {
      return res.status(404).json({ mensaje: 'Reserva no encontrada' });
    }
    res.status(200).json({ mensaje: 'Reserva eliminada', reserva: reservaEliminada });
  } catch (e) {
    next(e);
  }
});

module.exports = router;