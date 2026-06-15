const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const { validationResult } = require("express-validator");

// ── LOGIN ────────────────────────────────────────────────────────────────────
const login = async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({ ok: false, errores: errores.array() });
    }

    const { username, password } = req.body;

    try {
        // Buscar usuario con su rol y campos adicionales
        const resultado = await pool.query(
            `SELECT u.id, u.nombre, u.email, u.username, u.password, u.activo, u.foto_perfil, u.telefono, u.direccion,
                        r.nombre AS rol
                FROM usuarios u
                JOIN roles r ON u.rol_id = r.id
                WHERE u.username = $1`,
            [username]
        );

        if (resultado.rows.length === 0) {
            return res.status(401).json({ ok: false, mensaje: "Usuario o contraseña incorrectos" });
        }

        const usuario = resultado.rows[0];

        if (!usuario.activo) {
            return res.status(401).json({ ok: false, mensaje: "Usuario desactivado. Contacte al administrador." });
        }

        const passwordValido = await bcrypt.compare(password, usuario.password);
        if (!passwordValido) {
            return res.status(401).json({ ok: false, mensaje: "Usuario o contraseña incorrectos" });
        }

        // Generar JWT
        const token = jwt.sign(
            {
                id: usuario.id,
                username: usuario.username,
                nombre: usuario.nombre,
                rol: usuario.rol,
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || "24h" }
        );

        return res.json({
            ok: true,
            mensaje: "Login exitoso",
            token,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                email: usuario.email,
                username: usuario.username,
                rol: usuario.rol,
                foto_perfil: usuario.foto_perfil,
                telefono: usuario.telefono,
                direccion: usuario.direccion,
                activo: usuario.activo,
            },
        });
    } catch (err) {
        console.error("Error en login:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── REGISTRO ─────────────────────────────────────────────────────────────────
const registrar = async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({ ok: false, errores: errores.array() });
    }

    // Ignoramos completamente rol_id del body para registro público
    const { nombre, email, username, password } = req.body;

    try {
        // Verificar duplicados
        const existe = await pool.query(
            "SELECT id FROM usuarios WHERE email = $1 OR username = $2",
            [email, username]
        );
        if (existe.rows.length > 0) {
            return res.status(409).json({ ok: false, mensaje: "Email o username ya están en uso" });
        }

        const hash = await bcrypt.hash(password, 10);

        const nuevo = await pool.query(
            `INSERT INTO usuarios
            (nombre, email, username, password, rol_id, activo)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id, nombre, email, username, activo, creado_en`,
            [
                nombre,
                email,
                username,
                hash,
                3, // cliente
                true // activo por defecto
            ]
        );

        return res.status(201).json({
            ok: true,
            mensaje: "Usuario registrado correctamente",
            usuario: nuevo.rows[0],
        });
    } catch (err) {
        console.error("Error en registro:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── PERFIL (token) ───────────────────────────────────────────────────────────
const perfil = async (req, res) => {
    try {
        const resultado = await pool.query(
            `SELECT u.id, u.nombre, u.email, u.username, u.creado_en, u.foto_perfil, u.activo, u.telefono, u.direccion, r.nombre AS rol
                FROM usuarios u
                JOIN roles r ON u.rol_id = r.id
                WHERE u.id = $1`,
            [req.usuario.id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Usuario no encontrado" });
        }

        return res.json({ ok: true, usuario: resultado.rows[0] });
    } catch (err) {
        console.error("Error en perfil:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── ACTUALIZAR PERFIL (AUTENTICADO) ──────────────────────────────────────────
const actualizarPerfil = async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({ ok: false, errores: errores.array() });
    }

    const { nombre, telefono, direccion } = req.body;

    try {
        const resultado = await pool.query(
            `UPDATE usuarios SET
                nombre = COALESCE($1, nombre),
                telefono = COALESCE($2, telefono),
                direccion = COALESCE($3, direccion),
                actualizado_en = NOW()
             WHERE id = $4
             RETURNING id`,
            [nombre, telefono, direccion, req.usuario.id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Usuario no encontrado" });
        }

        // Obtener datos actualizados con el rol
        const usuarioActualizado = await pool.query(
            `SELECT u.id, u.nombre, u.email, u.username, u.creado_en, u.foto_perfil, u.activo, u.telefono, u.direccion, r.nombre AS rol
                FROM usuarios u
                JOIN roles r ON u.rol_id = r.id
                WHERE u.id = $1`,
            [req.usuario.id]
        );

        return res.json({
            ok: true,
            mensaje: "Perfil actualizado correctamente",
            usuario: usuarioActualizado.rows[0]
        });
    } catch (err) {
        console.error("Error al actualizar perfil:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── ACTUALIZAR FOTO DE PERFIL ────────────────────────────────────────────────
const actualizarFoto = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ ok: false, mensaje: "Debe seleccionar una imagen" });
        }

        // Guardamos la ruta relativa que servirá el frontend
        const fotoUrl = `/uploads/${req.file.filename}`;

        const resultado = await pool.query(
            `UPDATE usuarios SET
                foto_perfil = $1,
                actualizado_en = NOW()
             WHERE id = $2
             RETURNING id`,
            [fotoUrl, req.usuario.id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Usuario no encontrado" });
        }

        // Obtener datos actualizados con el rol
        const usuarioActualizado = await pool.query(
            `SELECT u.id, u.nombre, u.email, u.username, u.creado_en, u.foto_perfil, u.activo, u.telefono, u.direccion, r.nombre AS rol
                FROM usuarios u
                JOIN roles r ON u.rol_id = r.id
                WHERE u.id = $1`,
            [req.usuario.id]
        );

        return res.json({
            ok: true,
            mensaje: "Foto de perfil actualizada correctamente",
            usuario: usuarioActualizado.rows[0]
        });
    } catch (err) {
        console.error("Error al actualizar foto de perfil:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = { login, registrar, perfil, actualizarPerfil, actualizarFoto };
