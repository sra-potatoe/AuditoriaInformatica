const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const { validationResult } = require("express-validator");

// ── LISTAR USUARIOS ──────────────────────────────────────────────────────────
const listar = async (req, res) => {
    try {
        const resultado = await pool.query(
            `SELECT u.id, u.nombre, u.email, u.username, u.activo, u.creado_en,
                    r.nombre AS rol
             FROM usuarios u
             JOIN roles r ON u.rol_id = r.id
             ORDER BY u.id ASC`
        );
        return res.json({ ok: true, usuarios: resultado.rows, total: resultado.rowCount });
    } catch (err) {
        console.error("Error al listar usuarios:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── OBTENER UNO ──────────────────────────────────────────────────────────────
const obtener = async (req, res) => {
    const { id } = req.params;
    try {
        const resultado = await pool.query(
            `SELECT u.id, u.nombre, u.email, u.username, u.activo, u.creado_en,
                    r.id AS rol_id, r.nombre AS rol
             FROM usuarios u
             JOIN roles r ON u.rol_id = r.id
             WHERE u.id = $1`,
            [id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Usuario no encontrado" });
        }

        return res.json({ ok: true, usuario: resultado.rows[0] });
    } catch (err) {
        console.error("Error al obtener usuario:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── ACTUALIZAR USUARIO ───────────────────────────────────────────────────────
const actualizar = async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({ ok: false, errores: errores.array() });
    }

    const { id } = req.params;
    const { nombre, email, password, rol_id, activo } = req.body;

    try {
        const existe = await pool.query("SELECT id FROM usuarios WHERE id = $1", [id]);
        if (existe.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Usuario no encontrado" });
        }

        let nuevoHash = null;
        if (password) {
            nuevoHash = await bcrypt.hash(password, 10);
        }

        const actualizado = await pool.query(
            `UPDATE usuarios SET
                nombre         = COALESCE($1, nombre),
                email          = COALESCE($2, email),
                password       = COALESCE($3, password),
                rol_id         = COALESCE($4, rol_id),
                activo         = COALESCE($5, activo),
                actualizado_en = NOW()
             WHERE id = $6
             RETURNING id, nombre, email, username, activo`,
            [nombre, email, nuevoHash, rol_id, activo, id]
        );

        return res.json({
            ok: true,
            mensaje: "Usuario actualizado correctamente",
            usuario: actualizado.rows[0],
        });
    } catch (err) {
        console.error("Error al actualizar usuario:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── ELIMINAR USUARIO ─────────────────────────────────────────────────────────
const eliminar = async (req, res) => {
    const { id } = req.params;

    // No permitir eliminarse a sí mismo
    if (parseInt(id) === req.usuario.id) {
        return res.status(400).json({ ok: false, mensaje: "No puedes eliminarte a ti mismo" });
    }

    try {
        const existe = await pool.query("SELECT id FROM usuarios WHERE id = $1", [id]);
        if (existe.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Usuario no encontrado" });
        }

        await pool.query("DELETE FROM usuarios WHERE id = $1", [id]);

        return res.json({ ok: true, mensaje: "Usuario eliminado correctamente" });
    } catch (err) {
        console.error("Error al eliminar usuario:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── LISTAR ROLES ─────────────────────────────────────────────────────────────
const listarRoles = async (req, res) => {
    try {
        const resultado = await pool.query("SELECT * FROM roles ORDER BY id ASC");
        return res.json({ ok: true, roles: resultado.rows });
    } catch (err) {
        console.error("Error al listar roles:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── CREAR USUARIO (ADMIN) ────────────────────────────────────────────────────
const crear = async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({ ok: false, errores: errores.array() });
    }

    const { nombre, email, username, password, rol_id, telefono, direccion } = req.body;

    try {
        // Verificar duplicados
        const existe = await pool.query(
            "SELECT id FROM usuarios WHERE email = $1 OR username = $2",
            [email, username]
        );
        if (existe.rows.length > 0) {
            return res.status(409).json({ ok: false, mensaje: "Email o username ya están en uso" });
        }

        // Cifrar contraseña con bcrypt
        const hash = await bcrypt.hash(password, 10);

        // Insertar usuario
        const nuevo = await pool.query(
            `INSERT INTO usuarios
            (nombre, email, username, password, rol_id, telefono, direccion, activo)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING id, nombre, email, username, rol_id, telefono, direccion, activo, creado_en`,
            [
                nombre,
                email,
                username,
                hash,
                rol_id || 3, // por defecto cliente si no se envía
                telefono || null,
                direccion || null,
                true // activo por defecto
            ]
        );

        // Obtener con nombre de rol
        const conRol = await pool.query(
            `SELECT u.id, u.nombre, u.email, u.username, u.activo, u.telefono, u.direccion, u.creado_en,
                    r.nombre AS rol, r.id AS rol_id
             FROM usuarios u
             JOIN roles r ON u.rol_id = r.id
             WHERE u.id = $1`,
            [nuevo.rows[0].id]
        );

        return res.status(201).json({
            ok: true,
            mensaje: "Usuario creado correctamente por el administrador",
            usuario: conRol.rows[0],
        });
    } catch (err) {
        console.error("Error al crear usuario por admin:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = { listar, obtener, crear, actualizar, eliminar, listarRoles };
