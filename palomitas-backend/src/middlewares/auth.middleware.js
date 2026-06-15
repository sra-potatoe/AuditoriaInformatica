const jwt = require("jsonwebtoken");

// ── Verificar token JWT ──────────────────────────────────────────────────────
const verificarToken = (req, res, next) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1]; // Bearer <token>

    if (!token) {
        return res.status(401).json({ ok: false, mensaje: "Token requerido" });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.usuario = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ ok: false, mensaje: "Token inválido o expirado" });
    }
};

// ── Verificar rol ────────────────────────────────────────────────────────────
const verificarRol = (...rolesPermitidos) => {
    return (req, res, next) => {
        if (!req.usuario) {
            return res.status(401).json({ ok: false, mensaje: "No autenticado" });
        }

        if (!rolesPermitidos.includes(req.usuario.rol)) {
            return res.status(403).json({
                ok: false,
                mensaje: `Acceso denegado. Se requiere rol: ${rolesPermitidos.join(" o ")}`,
            });
        }

        next();
    };
};

module.exports = { verificarToken, verificarRol };
