const router = require("express").Router();
const { obtenerEstadisticas } = require("../controllers/dashboard.controller");
const { verificarToken, verificarRol } = require("../middlewares/auth.middleware");

// GET /api/dashboard/stats - Solo administradores y empleados
router.get("/stats", verificarToken, verificarRol("admin", "empleado"), obtenerEstadisticas);

module.exports = router;
