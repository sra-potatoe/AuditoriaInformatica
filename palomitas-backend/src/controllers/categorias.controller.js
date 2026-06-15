const pool = require("../config/db");

// GET /api/categorias
const listar = async (req, res) => {
    try {
        const resultado = await pool.query(
            "SELECT * FROM categorias WHERE activo = true ORDER BY nombre ASC"
        );
        return res.json({ ok: true, categorias: resultado.rows });
    } catch (err) {
        console.error("Error al listar categorías:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = { listar };
