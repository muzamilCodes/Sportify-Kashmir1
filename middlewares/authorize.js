const jwt = require("jsonwebtoken");
const { User } = require("../models/userModel");
require("dotenv").config();

const authorize = async (req, res, next) => {
  try {
    let token;
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized - No token provided",
      });
    }

    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    const userId = decoded.userId || decoded.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Invalid token payload" });
    }

    const user = await User.findById(userId).select("isActive").lean();
    if (!user) {
      return res.status(401).json({ success: false, message: "Account no longer exists" });
    }
    if (user.isActive === false) {
      return res.status(403).json({ success: false, message: "Account is deactivated. Please contact support." });
    }

    req.userId = userId;
    next();
  } catch (error) {
    if (error.name !== "TokenExpiredError") {
      console.error("Auth error:", error.message);
    }
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

module.exports = authorize;
