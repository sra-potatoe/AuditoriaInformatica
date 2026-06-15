const pool = require("../config/db");

// GET /api/dashboard/stats
const obtenerEstadisticas = async (req, res) => {
    try {
        // 1. Total Ventas (acumulado total, excluyendo pedidos cancelados)
        const ventasRes = await pool.query(
            "SELECT COALESCE(SUM(total), 0) AS total_ventas FROM pedidos WHERE estado != 'cancelado'"
        );
        const totalVentas = parseFloat(ventasRes.rows[0].total_ventas);

        // 2. Total Pedidos (todos los pedidos)
        const pedidosCountRes = await pool.query(
            "SELECT COUNT(*) AS total_pedidos FROM pedidos"
        );
        const totalPedidos = parseInt(pedidosCountRes.rows[0].total_pedidos);

        // 3. Cantidad de Clientes (rol_id = 3)
        const clientesRes = await pool.query(
            "SELECT COUNT(*) AS total_clientes FROM usuarios WHERE rol_id = 3"
        );
        const totalClientes = parseInt(clientesRes.rows[0].total_clientes);

        // 4. Total de Productos en catálogo
        const productosRes = await pool.query(
            "SELECT COUNT(*) AS total_productos FROM productos WHERE activo = true"
        );
        const totalProductos = parseInt(productosRes.rows[0].total_productos);

        // 5. Últimos 5 Pedidos
        const ultimosPedidosRes = await pool.query(
            `SELECT p.id, p.fecha, p.total, p.estado, u.nombre AS cliente
             FROM pedidos p
             JOIN usuarios u ON p.usuario_id = u.id
             ORDER BY p.fecha DESC
             LIMIT 5`
        );

        // 6. Productos con bajo stock (menor a 20 unidades)
        const bajoStockRes = await pool.query(
            `SELECT p.id, p.nombre, p.stock, p.precio, p.icono, c.nombre AS categoria
             FROM productos p
             LEFT JOIN categorias c ON p.categoria_id = c.id
             WHERE p.stock < 20 AND p.activo = true
             ORDER BY p.stock ASC
             LIMIT 5`
        );

        // 7. Productos más vendidos
        const masVendidosRes = await pool.query(
            `SELECT p.id, p.nombre, p.icono, COALESCE(SUM(dp.cantidad), 0) AS total_vendido
             FROM detalle_pedidos dp
             JOIN productos p ON dp.producto_id = p.id
             GROUP BY p.id, p.nombre, p.icono
             ORDER BY total_vendido DESC
             LIMIT 5`
        );

        // 8. Ingresos por mes (últimos 6 meses, excluyendo cancelados)
        const ingresosMesRes = await pool.query(
            `SELECT TO_CHAR(creado_en, 'YYYY-MM') AS mes, COALESCE(SUM(total), 0) AS total_mes
             FROM pedidos
             WHERE estado != 'cancelado'
             GROUP BY mes
             ORDER BY mes DESC
             LIMIT 6`
        );

        return res.json({
            ok: true,
            stats: {
                totalVentas,
                totalPedidos,
                totalClientes,
                totalProductos,
                ultimosPedidos: ultimosPedidosRes.rows,
                bajoStock: bajoStockRes.rows,
                masVendidos: masVendidosRes.rows,
                ingresosMes: ingresosMesRes.rows
            }
        });
    } catch (err) {
        console.error("Error al obtener estadísticas del dashboard:", err);
        return res.status(500).json({ ok: false, mensaje: "Error interno del servidor" });
    }
};

module.exports = { obtenerEstadisticas };
