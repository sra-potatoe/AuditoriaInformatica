const router = require("express").Router();
const { body } = require("express-validator");
const { enviar, listar, marcarLeido } = require("../controllers/contacto.controller");
const { verificarToken, verificarRol } = require("../middlewares/auth.middleware");

// POST /api/contacto          → público (cualquiera puede enviar)
router.post("/", [
    body("nombre").notEmpty().withMessage("El nombre es requerido"),
    body("email").isEmail().withMessage("Email inválido"),
    body("mensaje").notEmpty().withMessage("El mensaje es requerido"),
], enviar);

// GET /api/contacto           → admin, empleado
router.get("/", verificarToken, verificarRol("admin", "empleado"), listar);

// PATCH /api/contacto/:id/leer → admin, empleado
router.patch("/:id/leer", verificarToken, verificarRol("admin", "empleado"), marcarLeido);

module.exports = router;
