const express = require("express");
const controller = require("../controllers/addressController");
const authorize = require("../middlewares/authorize");
const admin = require("../middlewares/admin");

const router = express.Router();

router.post("/create", authorize, controller.createAddress);
router.put("/update/:addressId", authorize, controller.updateAddress);
router.put("/setDefault/:addressId", authorize, controller.setDefaultAddress);
router.delete("/remove/:addressId", authorize, controller.removeAddress);
router.get("/", authorize, controller.getUserAddresses);
router.get("/getAllAddresses", authorize, admin, controller.getAllAddresses);
router.get("/address/:addressId" ,authorize ,  controller.getAddressById)

module.exports = router;
