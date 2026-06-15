const router = require("express").Router();
const { body } = require("express-validator");
const path = require("path");
const multer = require("multer");

const { login, registrar, perfil, actualizarPerfil, actualizarFoto } = require("../controllers/auth.controller");
const { verificarToken } = require("../middlewares/auth.middleware");

// ── CONFIGURACIÓN DE MULTER PARA SUBIDA DE IMÁGENES ────────────────────────────
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, "../uploads"));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, "avatar-" + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB de límite
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png|webp|gif/;
        const mimetype = filetypes.test(file.mimetype);
        const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
        if (mimetype && extname) {
            return cb(null, true);
        }
        cb(new Error("Solo se permiten imágenes (.jpeg, .jpg, .png, .webp, .gif)"));
    }
});

// ── RUTAS PÚBLICAS ────────────────────────────────────────────────────────────

// POST /api/auth/login
router.post("/login", [
    body("username").notEmpty().withMessage("El username es requerido"),
    body("password").notEmpty().withMessage("La contraseña es requerida"),
], login);

// POST /api/auth/register (Público, rol_id es ignorado y forzado a cliente)
router.post("/register", [
    body("nombre").notEmpty().withMessage("El nombre es requerido"),
    body("email").isEmail().withMessage("Email inválido"),
    body("username").isLength({ min: 4 }).withMessage("Username mínimo 4 caracteres"),
    body("password").isLength({ min: 6 }).withMessage("Password mínimo 6 caracteres"),
], registrar);

// ── RUTAS PROTEGIDAS ─────────────────────────────────────────────────────────

// GET /api/auth/perfil (Obtener datos del usuario autenticado)
router.get("/perfil", verificarToken, perfil);

// PUT /api/auth/perfil (Actualizar datos propios: nombre, teléfono, dirección)
router.put("/perfil", [
    verificarToken,
    body("nombre").optional().notEmpty().withMessage("El nombre no puede estar vacío"),
    body("telefono").optional().isString().withMessage("El teléfono debe ser un texto"),
    body("direccion").optional().isString().withMessage("La dirección debe ser un texto"),
], actualizarPerfil);

// POST /api/auth/foto (Actualizar foto de perfil del usuario autenticado)
router.post("/foto", verificarToken, upload.single("foto"), actualizarFoto);

module.exports = router;
