const express = require("express");
const router = express.Router();
const {
  getAllUsers,
  getUserProfile,
  updateUserProfile,
  deleteUser,
  getUserById,
} = require("../controllers/userProfile");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

router.get("/", protect, authorizeRoles("admin"), getAllUsers);
router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, updateUserProfile);
router.get("/:id", protect, authorizeRoles("admin"), getUserById);
router.delete("/:id", protect, authorizeRoles("admin"), deleteUser);

module.exports = router;