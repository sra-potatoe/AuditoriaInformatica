const pool = require("../config/db");

// POST /api/pedidos - Realizar proceso de compra (Checkout)
const crear = async (req, res) => {
    const { direccion } = req.body;

    if (!direccion) {
        return res.status(400).json({ ok: false, mensaje: "La dirección de entrega es requerida" });
    }

    try {
        // Obtener ítems del carrito con stock y precio actual
        const cartRes = await pool.query(
            `SELECT c.producto_id, c.cantidad, p.precio, p.stock, p.nombre
             FROM carrito c
             JOIN productos p ON c.producto_id = p.id
             WHERE c.usuario_id = $1`,
            [req.usuario.id]
        );

        if (cartRes.rows.length === 0) {
            return res.status(400).json({ ok: false, mensaje: "El carrito está vacío" });
        }

        const items = cartRes.rows;

        // Validar stock de todos los productos antes de iniciar la transacción
        for (const item of items) {
            if (item.cantidad > item.stock) {
                return res.status(400).json({
                    ok: false,
                    mensaje: `Stock insuficiente para el producto "${item.nombre}". Stock disponible: ${item.stock}, solicitado: ${item.cantidad}`
                });
            }
        }

        // Calcular subtotal y total
        let subtotal = 0;
        items.forEach(item => {
            subtotal += parseFloat(item.precio) * item.cantidad;
        });
        const total = subtotal; // Sin descuento por el momento

        // Iniciar transacción en PostgreSQL
        await pool.query("BEGIN");

        // 1. Crear el Pedido
        const pedidoRes = await pool.query(
            `INSERT INTO pedidos (usuario_id, subtotal, descuento, total, direccion, estado)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id, usuario_id, total, direccion, estado, creado_en`,
            [req.usuario.id, subtotal, 0, total, direccion, "pendiente"]
        );
        const pedidoId = pedidoRes.rows[0].id;

        // 2. Insertar Detalles de Pedido y Actualizar Stock de Productos
        for (const item of items) {
            const itemSubtotal = parseFloat(item.precio) * item.cantidad;

            // Insertar detalle
            await pool.query(
                `INSERT INTO detalle_pedidos (pedido_id, producto_id, cantidad, precio_unitario, subtotal)
                 VALUES ($1, $2, $3, $4, $5)`,
                [pedidoId, item.producto_id, item.cantidad, item.precio, itemSubtotal]
            );

            // Reducir stock
            await pool.query(
                `UPDATE productos
                 SET stock = stock - $1, actualizado_en = NOW()
                 WHERE id = $2`,
                [item.cantidad, item.producto_id]
            );
        }

        // 3. Vaciar el Carrito del usuario
        await pool.query("DELETE FROM carrito WHERE usuario_id = $1", [req.usuario.id]);

        // Confirmar transacción
        await pool.query("COMMIT");

        return res.status(201).json({
            ok: true,
            mensaje: "Pedido realizado correctamente",
            pedido: pedidoRes.rows[0]
        });
    } catch (err) {
        // Cancelar transacción en caso de error
        await pool.query("ROLLBACK");
        console.error("Error al procesar el checkout de pedido:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor al procesar su compra" });
    }
};

// GET /api/pedidos - Obtener historial de pedidos (filtrado por rol)
const listarMios = async (req, res) => {
    try {
        let query = "";
        const params = [];

        if (req.usuario.rol === "admin" || req.usuario.rol === "empleado") {
            // Admins y Empleados ven todos los pedidos
            query = `
                SELECT p.id, p.total, p.direccion, p.estado, p.creado_en,
                       u.nombre AS cliente, u.email AS cliente_email
                FROM pedidos p
                JOIN usuarios u ON p.usuario_id = u.id
                ORDER BY p.creado_en DESC
            `;
        } else {
            // Clientes solo ven los suyos
            query = `
                SELECT id, total, direccion, estado, creado_en
                FROM pedidos
                WHERE usuario_id = $1
                ORDER BY creado_en DESC
            `;
            params.push(req.usuario.id);
        }

        const resultado = await pool.query(query, params);
        return res.json({ ok: true, pedidos: resultado.rows });
    } catch (err) {
        console.error("Error al obtener pedidos:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// GET /api/pedidos/:id - Obtener el detalle de un pedido específico
const obtenerDetalle = async (req, res) => {
    const { id } = req.params;

    try {
        // Obtener datos del pedido
        const pedidoRes = await pool.query(
            `SELECT p.*, u.nombre AS cliente, u.email AS cliente_email
             FROM pedidos p
             JOIN usuarios u ON p.usuario_id = u.id
             WHERE p.id = $1`,
            [id]
        );

        if (pedidoRes.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Pedido no encontrado" });
        }

        const pedido = pedidoRes.rows[0];

        // Validar seguridad: los clientes solo pueden ver sus propios pedidos
        if (req.usuario.rol === "cliente" && pedido.usuario_id !== req.usuario.id) {
            return res.status(403).json({ ok: false, mensaje: "No tienes permiso para ver este pedido" });
        }

        // Obtener los productos del pedido
        const productosRes = await pool.query(
            `SELECT dp.id, dp.producto_id, dp.cantidad, dp.precio_unitario, dp.subtotal,
                    p.nombre, p.peso, p.icono,
                    (SELECT pi.url_imagen FROM producto_imagenes pi WHERE pi.producto_id = p.id AND pi.principal = true LIMIT 1) AS foto_principal
             FROM detalle_pedidos dp
             JOIN productos p ON dp.producto_id = p.id
             WHERE dp.pedido_id = $1
             ORDER BY dp.id ASC`,
            [id]
        );

        return res.json({
            ok: true,
            pedido,
            productos: productosRes.rows
        });
    } catch (err) {
        console.error("Error al obtener detalle de pedido:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

// PUT /api/pedidos/:id/estado - Actualizar el estado de un pedido
const actualizarEstado = async (req, res) => {
    const { id } = req.params;
    const { estado } = req.body;
    const estadosValidos = ["pendiente", "preparando", "enviado", "entregado", "cancelado"];

    if (!estadosValidos.includes(estado)) {
        return res.status(400).json({ ok: false, mensaje: "Estado de pedido no válido" });
    }

    try {
        const pedidoRes = await pool.query("SELECT * FROM pedidos WHERE id = $1", [id]);
        if (pedidoRes.rows.length === 0) {
            return res.status(404).json({ ok: false, mensaje: "Pedido no encontrado" });
        }

        const pedido = pedidoRes.rows[0];

        if (pedido.estado === "cancelado") {
            return res.status(400).json({ ok: false, mensaje: "No se puede cambiar el estado de un pedido ya cancelado" });
        }
        if (pedido.estado === "entregado") {
            return res.status(400).json({ ok: false, mensaje: "No se puede cambiar el estado de un pedido ya entregado" });
        }

        // Reglas de seguridad:
        if (req.usuario.rol !== "admin" && req.usuario.rol !== "empleado") {
            // El cliente solo puede cancelar
            if (pedido.usuario_id !== req.usuario.id) {
                return res.status(403).json({ ok: false, mensaje: "No tienes permisos sobre este pedido" });
            }
            if (estado !== "cancelado") {
                return res.status(400).json({ ok: false, mensaje: "Los clientes únicamente pueden cancelar su pedido" });
            }
            if (pedido.estado !== "pendiente") {
                return res.status(400).json({ ok: false, mensaje: "No se puede cancelar un pedido que ya está en preparación o despacho" });
            }
        }

        // Si cambia a "cancelado" y antes no lo estaba, devolvemos el stock de forma transaccional
        if (estado === "cancelado" && pedido.estado !== "cancelado") {
            await pool.query("BEGIN");

            // 1. Cambiar estado
            await pool.query(
                "UPDATE pedidos SET estado = $1, creado_en = creado_en WHERE id = $2",
                [estado, id]
            );

            // 2. Obtener los detalles del pedido para saber qué productos devolver
            const detallesRes = await pool.query(
                "SELECT producto_id, cantidad FROM detalle_pedidos WHERE pedido_id = $1",
                [id]
            );

            // 3. Devolver stock de cada producto
            for (const det of detallesRes.rows) {
                await pool.query(
                    `UPDATE productos
                     SET stock = stock + $1, actualizado_en = NOW()
                     WHERE id = $2`,
                    [det.cantidad, det.producto_id]
                );
            }

            await pool.query("COMMIT");
        } else {
            // Si es otra transición, solo actualizamos el estado
            await pool.query(
                "UPDATE pedidos SET estado = $1 WHERE id = $2",
                [estado, id]
            );
        }

        return res.json({
            ok: true,
            mensaje: `El estado del pedido ha sido cambiado a: ${estado}`
        });
    } catch (err) {
        if (estado === "cancelado") await pool.query("ROLLBACK");
        console.error("Error al actualizar estado del pedido:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = { crear, listarMios, obtenerDetalle, actualizarEstado };
