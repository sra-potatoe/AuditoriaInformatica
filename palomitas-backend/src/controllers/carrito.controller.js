const pool = require("../config/db");

// GET /api/carrito - Listar ítems del carrito
const listar = async (req, res) => {
    try {
        const resultado = await pool.query(
            `SELECT c.id, c.producto_id, c.cantidad, c.agregado_en,
                    p.nombre, p.precio, p.icono, p.stock, p.peso,
                    (SELECT pi.url_imagen FROM producto_imagenes pi WHERE pi.producto_id = p.id AND pi.principal = true LIMIT 1) AS foto_principal
             FROM carrito c
             JOIN productos p ON c.producto_id = p.id
             WHERE c.usuario_id = $1
             ORDER BY c.agregado_en ASC`,
            [req.usuario.id]
        );
        return res.json({ ok: true, carrito: resultado.rows });
    } catch (err) {
        console.error("Error al listar carrito:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// POST /api/carrito - Añadir producto al carrito
const agregar = async (req, res) => {
    const { producto_id, cantidad } = req.body;
    const qty = parseInt(cantidad) || 1;

    if (!producto_id) {
        return res.status(400).json({ ok: false, mensaje: "producto_id es requerido" });
    }

    try {
        // Verificar existencia y stock del producto
        const productoRes = await pool.query(
            "SELECT stock, nombre, activo FROM productos WHERE id = $1",
            [producto_id]
        );

        if (productoRes.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Producto no encontrado" });
        }

        const producto = productoRes.rows[0];
        if (!producto.activo) {
            return res.status(400).json({ ok: false, mensaje: "El producto no está activo para la venta" });
        }

        if (producto.stock <= 0) {
            return res.status(400).json({ ok: false, mensaje: "Producto sin stock disponible" });
        }

        // Verificar si ya existe en el carrito
        const existeRes = await pool.query(
            "SELECT id, cantidad FROM carrito WHERE usuario_id = $1 AND producto_id = $2",
            [req.usuario.id, producto_id]
        );

        if (existeRes.rows.length > 0) {
            const cartItem = existeRes.rows[0];
            const nuevaCantidad = cartItem.cantidad + qty;

            if (nuevaCantidad > producto.stock) {
                return res.status(400).json({
                    ok: false,
                    mensaje: `No puedes agregar más de ${producto.stock} unidades de este producto (ya tienes ${cartItem.cantidad} en tu carrito)`
                });
            }

            await pool.query(
                "UPDATE carrito SET cantidad = $1 WHERE id = $2",
                [nuevaCantidad, cartItem.id]
            );

            return res.json({
                ok: true,
                mensaje: "Cantidad de producto actualizada en el carrito",
                item: { id: cartItem.id, producto_id, cantidad: nuevaCantidad }
            });
        } else {
            if (qty > producto.stock) {
                return res.status(400).json({
                    ok: false,
                    mensaje: `Stock insuficiente. Solo quedan ${producto.stock} unidades de este producto`
                });
            }

            const nuevoItem = await pool.query(
                `INSERT INTO carrito (usuario_id, producto_id, cantidad)
                 VALUES ($1, $2, $3)
                 RETURNING id, producto_id, cantidad, agregado_en`,
                [req.usuario.id, producto_id, qty]
            );

            return res.status(201).json({
                ok: true,
                mensaje: "Producto añadido al carrito",
                item: nuevoItem.rows[0]
            });
        }
    } catch (err) {
        console.error("Error al agregar al carrito:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// PUT /api/carrito/:id - Actualizar cantidad
const actualizarCantidad = async (req, res) => {
    const { id } = req.params;
    const { cantidad } = req.body;
    const qty = parseInt(cantidad);

    if (isNaN(qty) || qty <= 0) {
        return res.status(400).json({ ok: false, mensaje: "La cantidad debe ser un número positivo mayor que 0" });
    }

    try {
        // Verificar pertenencia del ítem del carrito
        const itemRes = await pool.query(
            "SELECT usuario_id, producto_id FROM carrito WHERE id = $1",
            [id]
        );

        if (itemRes.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Ítem del carrito no encontrado" });
        }

        const item = itemRes.rows[0];
        if (item.usuario_id !== req.usuario.id) {
            return res.status(403).json({ ok: false, mensaje: "No tienes permiso para modificar este ítem" });
        }

        // Verificar stock del producto
        const productoRes = await pool.query(
            "SELECT stock FROM productos WHERE id = $1",
            [item.producto_id]
        );
        const stockDisponible = productoRes.rows[0].stock;

        if (qty > stockDisponible) {
            return res.status(400).json({
                ok: false,
                mensaje: `Stock insuficiente. Solo quedan ${stockDisponible} unidades disponibles`
            });
        }

        const actualizado = await pool.query(
            "UPDATE carrito SET cantidad = $1 WHERE id = $2 RETURNING id, producto_id, cantidad",
            [qty, id]
        );

        return res.json({
            ok: true,
            mensaje: "Cantidad modificada correctamente",
            item: actualizado.rows[0]
        });
    } catch (err) {
        console.error("Error al actualizar cantidad del carrito:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// DELETE /api/carrito/:id - Eliminar un producto del carrito
const eliminar = async (req, res) => {
    const { id } = req.params;

    try {
        const itemRes = await pool.query(
            "SELECT usuario_id FROM carrito WHERE id = $1",
            [id]
        );

        if (itemRes.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Ítem del carrito no encontrado" });
        }

        if (itemRes.rows[0].usuario_id !== req.usuario.id) {
            return res.status(403).json({ ok: false, mensaje: "No tienes permiso para eliminar este ítem" });
        }

        await pool.query("DELETE FROM carrito WHERE id = $1", [id]);

        return res.json({ ok: true, mensaje: "Producto removido del carrito" });
    } catch (err) {
        console.error("Error al eliminar del carrito:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// DELETE /api/carrito - Vaciar carrito completo
const vaciar = async (req, res) => {
    try {
        await pool.query("DELETE FROM carrito WHERE usuario_id = $1", [req.usuario.id]);
        return res.json({ ok: true, mensaje: "Carrito vaciado correctamente" });
    } catch (err) {
        console.error("Error al vaciar carrito:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = { listar, agregar, actualizarCantidad, eliminar, vaciar };
