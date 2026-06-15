const router = require("express").Router();
const { crear, listarMios, obtenerDetalle, actualizarEstado } = require("../controllers/pedidos.controller");
const { verificarToken } = require("../middlewares/auth.middleware");

// Todas las rutas de pedidos requieren token de autenticación
router.use(verificarToken);

// GET /api/pedidos (Historial de pedidos - retorna todos si es admin/empleado, o propios si es cliente)
router.get("/", listarMios);

// POST /api/pedidos (Realizar una compra)
router.post("/", crear);

// GET /api/pedidos/:id (Obtener el detalle completo de un pedido específico)
router.get("/:id", obtenerDetalle);

// PUT /api/pedidos/:id/estado (Actualizar el estado del pedido - con seguridad y lógica de stock al cancelar)
router.put("/:id/estado", actualizarEstado);

module.exports = router;
