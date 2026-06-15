const router = require("express").Router();
const { body } = require("express-validator");
const { listar, obtener, crear, actualizar, eliminar, listarRoles } = require("../controllers/usuarios.controller");
const { verificarToken, verificarRol } = require("../middlewares/auth.middleware");

// Todas las rutas requieren admin
router.use(verificarToken, verificarRol("admin"));

// GET /api/usuarios (Listar todos)
router.get("/", listar);

// GET /api/usuarios/roles (Listar roles disponibles)
router.get("/roles", listarRoles);

// GET /api/usuarios/:id (Obtener uno por ID)
router.get("/:id", obtener);

// POST /api/usuarios (Crear usuario con rol por admin)
router.post("/", [
    body("nombre").notEmpty().withMessage("El nombre es requerido"),
    body("email").isEmail().withMessage("Email inválido"),
    body("username").isLength({ min: 4 }).withMessage("Username mínimo 4 caracteres"),
    body("password").isLength({ min: 6 }).withMessage("Password mínimo 6 caracteres"),
    body("rol_id").isInt({ min: 1, max: 3 }).withMessage("rol_id inválido (debe ser 1, 2 o 3)"),
], crear);

// PUT /api/usuarios/:id (Actualizar usuario por admin)
router.put("/:id", [
    body("email").optional().isEmail().withMessage("Email inválido"),
    body("password").optional().isLength({ min: 6 }).withMessage("Password mínimo 6 caracteres"),
    body("rol_id").optional().isInt({ min: 1, max: 3 }).withMessage("rol_id inválido (debe ser 1, 2 o 3)"),
], actualizar);

// DELETE /api/usuarios/:id (Eliminar usuario por admin)
router.delete("/:id", eliminar);

module.exports = router;
