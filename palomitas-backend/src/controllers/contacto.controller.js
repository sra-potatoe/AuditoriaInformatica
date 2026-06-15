const pool = require("../config/db");
const { validationResult } = require("express-validator");

// ── ENVIAR MENSAJE ───────────────────────────────────────────────────────────
const enviar = async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({ ok: false, errores: errores.array() });
    }

    const { nombre, email, asunto, mensaje } = req.body;

    try {
        const nuevo = await pool.query(
            `INSERT INTO mensajes_contacto (nombre, email, asunto, mensaje)
             VALUES ($1, $2, $3, $4) RETURNING id, creado_en`,
            [nombre, email, asunto, mensaje]
        );

        return res.status(201).json({
            ok: true,
            mensaje: "Mensaje enviado correctamente. Te responderemos pronto.",
            id: nuevo.rows[0].id,
        });
    } catch (err) {
        console.error("Error al enviar mensaje:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── LISTAR MENSAJES (admin/empleado) ────────────────────────────────────────
const listar = async (req, res) => {
    try {
        const { leido } = req.query;
        let query = "SELECT * FROM mensajes_contacto";
        const params = [];

        if (leido !== undefined) {
            query += " WHERE leido = $1";
            params.push(leido === "true");
        }

        query += " ORDER BY creado_en DESC";

        const resultado = await pool.query(query, params);
        return res.json({ ok: true, mensajes: resultado.rows, total: resultado.rowCount });
    } catch (err) {
        console.error("Error al listar mensajes:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── MARCAR COMO LEÍDO ────────────────────────────────────────────────────────
const marcarLeido = async (req, res) => {
    const { id } = req.params;
    try {
        const resultado = await pool.query(
            "UPDATE mensajes_contacto SET leido = TRUE WHERE id = $1 RETURNING id",
            [id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Mensaje no encontrado" });
        }

        return res.json({ ok: true, mensaje: "Marcado como leído" });
    } catch (err) {
        console.error("Error al marcar mensaje:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = { enviar, listar, marcarLeido };
