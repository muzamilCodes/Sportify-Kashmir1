const express = require("express");
const controller = require("../controllers/categoryController");
const authorize = require("../middlewares/authorize");
const admin = require("../middlewares/admin");
const { handleOptionalImageUpload } = require("../utilities/mediaUpload");

const router = express.Router();
const categoryUpload = handleOptionalImageUpload([{ name: "image", maxCount: 1 }]);

router.post("/add", authorize, admin, categoryUpload, controller.addCategory);
router.put("/edit/:categoryId", authorize, admin, categoryUpload, controller.editCategory);
router.delete("/delete/:categoryId", authorize, admin, controller.deleteCategory);
router.get("/all", controller.getAllCategories);
router.get("/:categoryId", controller.getCategoryById);

module.exports = router;
