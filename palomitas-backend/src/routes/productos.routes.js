const router = require("express").Router();
const { body } = require("express-validator");
const path = require("path");
const multer = require("multer");

const { listar, obtener, crear, actualizar, eliminar } = require("../controllers/productos.controller");
const { verificarToken, verificarRol } = require("../middlewares/auth.middleware");

// ── CONFIGURACIÓN DE MULTER PARA IMÁGENES DE PRODUCTOS ────────────────────────
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, "../uploads"));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, "prod-" + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB por imagen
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

// GET /api/productos          → público
router.get("/", listar);

// GET /api/productos/:id      → público
router.get("/:id", obtener);

// POST /api/productos         → admin, empleado (admite carga de hasta 5 imágenes)
router.post("/", [
    verificarToken,
    verificarRol("admin", "empleado"),
    upload.array("imagenes", 5),
    body("nombre").notEmpty().withMessage("El nombre es requerido"),
    body("precio").isFloat({ min: 0 }).withMessage("El precio debe ser un número positivo"),
    body("categoria_id").optional().isInt().withMessage("El id de la categoría debe ser entero"),
], crear);

// PUT /api/productos/:id      → admin, empleado
router.put("/:id", [
    verificarToken,
    verificarRol("admin", "empleado"),
    upload.array("imagenes", 5),
], actualizar);

// DELETE /api/productos/:id   → solo admin
router.delete("/:id", [
    verificarToken,
    verificarRol("admin"),
], eliminar);

module.exports = router;
