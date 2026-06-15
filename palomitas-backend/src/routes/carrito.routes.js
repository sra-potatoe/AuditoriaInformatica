const router = require("express").Router();
const { listar, agregar, actualizarCantidad, eliminar, vaciar } = require("../controllers/carrito.controller");
const { verificarToken } = require("../middlewares/auth.middleware");

// Todas las rutas de carrito requieren token de autenticación
router.use(verificarToken);

// GET /api/carrito (Ver carrito)
router.get("/", listar);

// POST /api/carrito (Añadir o sumar producto)
router.post("/", agregar);

// PUT /api/carrito/:id (Actualizar cantidad de un ítem)
router.put("/:id", actualizarCantidad);

// DELETE /api/carrito/:id (Remover un producto)
router.delete("/:id", eliminar);

// DELETE /api/carrito (Vaciar carrito por completo)
router.delete("/", vaciar);

module.exports = router;
