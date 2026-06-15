const router = require("express").Router();
const { listar } = require("../controllers/categorias.controller");

// GET /api/categorias
router.get("/", listar);

module.exports = router;
