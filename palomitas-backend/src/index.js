require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

// ── Middlewares globales ──────────────────────────────────────────────────────
app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir archivos estáticos de uploads
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ── Rutas ─────────────────────────────────────────────────────────────────────
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/productos", require("./routes/productos.routes"));
app.use("/api/usuarios", require("./routes/usuarios.routes"));
app.use("/api/contacto", require("./routes/contacto.routes"));
app.use("/api/categorias", require("./routes/categorias.routes"));
app.use("/api/dashboard", require("./routes/dashboard.routes"));
app.use("/api/carrito", require("./routes/carrito.routes"));
app.use("/api/pedidos", require("./routes/pedidos.routes"));

// ── Health check ─────────────────────────────────────────────────────────────
app.get("/api/health", (req, res) => {
    res.json({ ok: true, mensaje: "API Palomitas SRL funcionando 🍿", fecha: new Date() });
});

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({ ok: false, mensaje: "Ruta no encontrada" });
});

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
    console.error("Error:", err.message);
    res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
});

// ── Iniciar servidor ──────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
    console.log(`📋 Entorno: ${process.env.NODE_ENV || "development"}`);
});
