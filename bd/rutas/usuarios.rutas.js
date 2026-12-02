// CRUD de usuarios: todas las rutas de este archivo empiezan con /api/usuarios
// (se conecta en rutas/index.js).
const { Router } = require('express');

const router = Router();

module.exports = router;

// Quitar los vacios asi que vere que hago con eso con el delete de datos
function quitarVacios(datos) {
    for (const campo in datos) {
        if (datos[campo] === '') delete datos[campo];
    }
    return datos;
}


