const pool = require("../config/db");
const { validationResult } = require("express-validator");

// ── LISTAR TODOS ─────────────────────────────────────────────────────────────
const listar = async (req, res) => {
    try {
        const { activo } = req.query;
        let query = `
            SELECT p.*, c.nombre AS categoria,
                   COALESCE(
                       (SELECT json_agg(pi.url_imagen) FROM producto_imagenes pi WHERE pi.producto_id = p.id),
                       '[]'::json
                   ) AS imagenes
            FROM productos p
            LEFT JOIN categorias c ON p.categoria_id = c.id
        `;
        const params = [];

        // Filtrar por activo si se especifica
        if (activo !== undefined) {
            query += " WHERE p.activo = $1";
            params.push(activo === "true");
        }

        query += " ORDER BY p.id ASC";

        const resultado = await pool.query(query, params);
        return res.json({ ok: true, productos: resultado.rows, total: resultado.rowCount });
    } catch (err) {
        console.error("Error al listar productos:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── OBTENER UNO ──────────────────────────────────────────────────────────────
const obtener = async (req, res) => {
    const { id } = req.params;
    try {
        const resultado = await pool.query(
            `SELECT p.*, c.nombre AS categoria,
                    COALESCE(
                        (SELECT json_agg(pi.url_imagen) FROM producto_imagenes pi WHERE pi.producto_id = p.id),
                        '[]'::json
                    ) AS imagenes
             FROM productos p
             LEFT JOIN categorias c ON p.categoria_id = c.id
             WHERE p.id = $1`,
            [id]
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Producto no encontrado" });
        }

        return res.json({ ok: true, producto: resultado.rows[0] });
    } catch (err) {
        console.error("Error al obtener producto:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── CREAR PRODUCTO (CON CATEGORÍA E IMÁGENES) ──────────────────────────────────
const crear = async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({ ok: false, errores: errores.array() });
    }

    const { nombre, descripcion, peso, precio, stock, icono, categoria_id } = req.body;

    try {
        // Iniciar transacción para crear producto e imágenes de forma segura
        await pool.query("BEGIN");

        const nuevo = await pool.query(
            `INSERT INTO productos (nombre, descripcion, peso, precio, stock, icono, categoria_id, creado_por)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [
                nombre,
                descripcion,
                peso,
                precio,
                parseInt(stock) || 0,
                icono,
                categoria_id ? parseInt(categoria_id) : null,
                req.usuario.id
            ]
        );
        const producto = nuevo.rows[0];

        // Procesar imágenes subidas si existen
        if (req.files && req.files.length > 0) {
            for (let i = 0; i < req.files.length; i++) {
                const file = req.files[i];
                const urlImagen = `/uploads/${file.filename}`;
                const principal = (i === 0); // la primera imagen es la principal

                await pool.query(
                    `INSERT INTO producto_imagenes (producto_id, url_imagen, principal)
                     VALUES ($1, $2, $3)`,
                    [producto.id, urlImagen, principal]
                );
            }
        }

        await pool.query("COMMIT");

        // Retornar el producto completo con su categoría e imágenes agregadas
        const completo = await pool.query(
            `SELECT p.*, c.nombre AS categoria,
                    COALESCE(
                        (SELECT json_agg(pi.url_imagen) FROM producto_imagenes pi WHERE pi.producto_id = p.id),
                        '[]'::json
                    ) AS imagenes
             FROM productos p
             LEFT JOIN categorias c ON p.categoria_id = c.id
             WHERE p.id = $1`,
            [producto.id]
        );

        return res.status(201).json({
            ok: true,
            mensaje: "Producto creado correctamente",
            producto: completo.rows[0],
        });
    } catch (err) {
        await pool.query("ROLLBACK");
        console.error("Error al crear producto:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── ACTUALIZAR PRODUCTO (CON CATEGORÍA E IMÁGENES) ─────────────────────────────
const actualizar = async (req, res) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({ ok: false, errores: errores.array() });
    }

    const { id } = req.params;
    const { nombre, descripcion, peso, precio, stock, icono, categoria_id, activo } = req.body;

    try {
        const existe = await pool.query("SELECT id FROM productos WHERE id = $1", [id]);
        if (existe.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Producto no encontrado" });
        }

        await pool.query("BEGIN");

        const actualizado = await pool.query(
            `UPDATE productos SET
                nombre         = COALESCE($1, nombre),
                descripcion    = COALESCE($2, descripcion),
                peso           = COALESCE($3, peso),
                precio         = COALESCE($4, precio),
                stock          = COALESCE($5, stock),
                icono          = COALESCE($6, icono),
                categoria_id   = COALESCE($7, categoria_id),
                activo         = COALESCE($8, activo),
                actualizado_en = NOW()
             WHERE id = $9
             RETURNING *`,
            [
                nombre,
                descripcion,
                peso,
                precio,
                stock !== undefined ? parseInt(stock) : undefined,
                icono,
                categoria_id !== undefined ? (categoria_id ? parseInt(categoria_id) : null) : undefined,
                activo !== undefined ? (activo === "true" || activo === true) : undefined,
                id
            ]
        );

        // Si se suben nuevas imágenes, reemplazamos la galería de imágenes del producto
        if (req.files && req.files.length > 0) {
            // Eliminar imágenes anteriores
            await pool.query("DELETE FROM producto_imagenes WHERE producto_id = $1", [id]);

            // Insertar nuevas
            for (let i = 0; i < req.files.length; i++) {
                const file = req.files[i];
                const urlImagen = `/uploads/${file.filename}`;
                const principal = (i === 0);

                await pool.query(
                    `INSERT INTO producto_imagenes (producto_id, url_imagen, principal)
                     VALUES ($1, $2, $3)`,
                    [id, urlImagen, principal]
                );
            }
        }

        await pool.query("COMMIT");

        // Retornar el producto completo actualizado
        const completo = await pool.query(
            `SELECT p.*, c.nombre AS categoria,
                    COALESCE(
                        (SELECT json_agg(pi.url_imagen) FROM producto_imagenes pi WHERE pi.producto_id = p.id),
                        '[]'::json
                    ) AS imagenes
             FROM productos p
             LEFT JOIN categorias c ON p.categoria_id = c.id
             WHERE p.id = $1`,
            [id]
        );

        return res.json({
            ok: true,
            mensaje: "Producto actualizado correctamente",
            producto: completo.rows[0],
        });
    } catch (err) {
        await pool.query("ROLLBACK");
        console.error("Error al actualizar producto:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// ── ELIMINAR PRODUCTO ────────────────────────────────────────────────────────
const eliminar = async (req, res) => {
    const { id } = req.params;
    try {
        const existe = await pool.query("SELECT id FROM productos WHERE id = $1", [id]);
        if (existe.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Producto no encontrado" });
        }

        await pool.query("DELETE FROM productos WHERE id = $1", [id]);

        return res.json({ ok: true, mensaje: "Producto eliminado correctamente" });
    } catch (err) {
        console.error("Error al eliminar producto:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = { listar, obtener, crear, actualizar, eliminar };
