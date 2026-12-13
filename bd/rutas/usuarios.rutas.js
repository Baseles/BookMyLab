// CRUD de usuarios: todas las rutas de este archivo empiezan con /api/usuarios
// (se conecta en rutas/index.js).
const { Router } = require('express');

const Usuario = require('../modelos/usuario.modelo');
const Reserva = require('../modelos/reserva.modelo');

const router = Router();

// Quitar los vacios asi que vere que hago con eso con el delete de datos
function quitarVacios(datos) {
    for (const campo in datos) {
        if (datos[campo] === '') delete datos[campo];
    }
    return datos;
}

// GET /api/usuarios → lista de usuarios, con filtros y orden

router.get('/', async (req, res, next) => {
  try {
    const filtro = {};

    // Búsqueda por nombre o No. de control
    if (req.query.buscar) {
      filtro.$or = [
        { nombreCompleto: { $regex: req.query.buscar, $options: 'i' } },
        { noControl: { $regex: req.query.buscar, $options: 'i' } },
      ];
    }
    if (req.query.carrera) filtro.carrera = req.query.carrera;
    if (req.query.rol) filtro.rol = req.query.rol;
    if (req.query.activo === 'true') filtro.activo = true;
    if (req.query.activo === 'false') filtro.activo = false;

    let orden = { nombreCompleto: 1 };
    if (req.query.orden === 'noControl') orden = { noControl: 1 };
    if (req.query.orden === 'recientes') orden = { createdAt: -1 };

    const usuarios = await Usuario.find(filtro)
      .select('noControl nombreCompleto rol carrera semestre email activo') // proyección
      .sort(orden);
    res.status(200).json(usuarios);
  } catch (e) {
    next(e);
  }
});

// GET /api/usuarios/:id → un usuario
router.get('/:id', async (req, res, next) => {
  try {
    const usuario = await Usuario.findById(req.params.id);
    if (!usuario) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }
    res.status(200).json(usuario);
  } catch (e) {
    next(e);
  }
});

// POST /api/usuarios → crear un usuario
// La contraseña se guarda cifrada sola: 
// el modelo lo hace antes de guardar (usuarioSchema.pre('save')).

router.post('/', async ( req, res, next) => {
  try{
    const nuevoUsuario = new Usuario(quitarVacios(req.body));
    const usuarioGuardado = await nuevoUsuario.save();

    res.status(201).json(usuarioGuardado);
  } catch(e) {
    next(e);
  }
})

router.put('/:id', async (req,res, next) => {
  try{
    const usuario = await Usuario.findById(req.params.id);
    if( !usuario) {
      return res.status(404).json({
        mensaje: 'Usuario no encontrado' 
      });
    }

    usuario.set(quitarVacios(req.body));
    const usuarioActualizado = await usuario.save();
    res.status(200).json(usuarioActualizado);

  }catch(e) {
    next(e);
  }
})

// DELETE /api/usuarios/:id 
// eliminar un usuario y su historial de reservas

router.delete('/:id', async (req, res, next) => {
  try {
    // req.usuario es quien tiene la sesión iniciada (lo pone el middleware de autenticación)
    if (req.params.id === String(req.usuario._id)) {
      return res.status(409).json({ mensaje: 'No puedes eliminar tu propia cuenta' });
    }

    const usuarioEliminado = await Usuario.findByIdAndDelete(req.params.id);
    if (!usuarioEliminado) {
      return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    }
    await Reserva.deleteMany({ usuario: req.params.id }); // sus reservas ya no tienen dueño
    res.status(200).json({ mensaje: 'Usuario eliminado', usuario: usuarioEliminado });
  } catch (e) {
    next(e);
  }
});

module.exports = router;