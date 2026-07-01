const express = require("express");
const router = express.Router();
const { getRecommendations, getTrendingProducts } = require("../controllers/analyticsController");
const { protect } = require("../middleware/authMiddleware");

router.get("/recommendations", protect, getRecommendations);
router.get("/trending", getTrendingProducts);

module.exports = router;