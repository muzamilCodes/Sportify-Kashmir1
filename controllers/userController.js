const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { User } = require("../models/userModel");

function generateSecureOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cloudinary = require("../utilities/cloudinary");
const sendEmail = require("../utilities/emailService");
const { sendAdminNewUserNotification, sendUserWelcomeNotification } = require("../utilities/notificationService");
const { validateStrongPassword } = require("../utilities/passwordPolicy");
require("dotenv").config();

function getUploadedProfileFile(req) {
  if (req.file) return req.file;
  if (Array.isArray(req.files)) {
    return req.files.find((file) => ["profilePic", "profilePicture"].includes(file.fieldname)) || req.files[0];
  }
  if (req.files && typeof req.files === "object") {
    const files = Object.values(req.files).flat();
    return files.find((file) => ["profilePic", "profilePicture"].includes(file.fieldname)) || files[0];
  }
  return null;
}

async function uploadProfileImage(file) {
  if (!file) return undefined;

  // Prefer Cloudinary CDN so profile photos persist across deploys and work from any origin
  if (process.env.CLOUD_NAME && process.env.CLOUD_API_KEY && process.env.CLOUD_API_SECRET) {
    try {
      if (file.path) {
        const uploadPromise = cloudinary.uploader.upload(file.path, {
          folder: "sportify/profiles",
          resource_type: "image",
        });
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Cloudinary upload timeout (8s)")), 8000)
        );
        const uploadRes = await Promise.race([uploadPromise, timeoutPromise]);
        if (uploadRes && uploadRes.secure_url) {
          return uploadRes.secure_url;
        }
      } else if (file.buffer) {
        const uploadRes = await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("Cloudinary stream timeout (8s)")), 8000);
          const stream = cloudinary.uploader.upload_stream(
            { folder: "sportify/profiles", resource_type: "image" },
            (error, result) => {
              clearTimeout(timeout);
              if (error) return reject(error);
              resolve(result);
            }
          );
          stream.end(file.buffer);
        });
        if (uploadRes && uploadRes.secure_url) {
          return uploadRes.secure_url;
        }
      }
    } catch (err) {
      console.warn("⚠️ Cloudinary profile upload fallback to local/base64:", err?.message || err);
    }
  }

  if (file.filename) {
    return `/uploads/${file.filename}`;
  }

  if (file.buffer) {
    try {
      const uploadDir = path.join(__dirname, "../uploads");
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const upload = require("../middlewares/multer");
      const ext = upload.getSafeImageExt ? upload.getSafeImageExt(file.originalname) : ".jpg";
      const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
      fs.writeFileSync(path.join(uploadDir, filename), file.buffer);
      return `/uploads/${filename}`;
    } catch {
      return `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
    }
  }

  return undefined;
}

// ===================== REGISTER =====================
exports.register = async (req, res) => {
  try {
    const { username, email, password, mobile } = req.body;

    if (typeof username !== "string" || typeof email !== "string" || typeof password !== "string" || mobile === undefined || mobile === null) {
      return res.status(400).json({
        success: false,
        message: "All fields required",
      });
    }

    const cleanUsername = username.trim();
    if (cleanUsername.length < 2 || cleanUsername.length > 80) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 80 characters",
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail) || cleanEmail.length > 180) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }
    const mobileStr = String(mobile || "");
    const cleanMobile = mobileStr.replace(/\D/g, "").slice(-10);

    if (cleanMobile.length !== 10) {
      return res.status(400).json({
        success: false,
        message: "Mobile number must be 10 digits",
      });
    }

    const passwordCheck = validateStrongPassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message,
      });
    }

    // Check if verified user exists by email or mobile
    const existingVerifiedEmail = await User.findOne({ email: cleanEmail, isVerified: true });
    if (existingVerifiedEmail) {
      return res.status(400).json({
        success: false,
        message: "An account with this email already exists. Please log in.",
      });
    }

    const existingVerifiedMobile = await User.findOne({ mobile: cleanMobile, isVerified: true });
    if (existingVerifiedMobile) {
      return res.status(400).json({
        success: false,
        message: "Mobile number is already registered to another verified user. Please log in.",
      });
    }

    // Clean up any stale/incomplete unverified registrations for this email OR mobile
    await User.deleteMany({
      $or: [{ email: cleanEmail }, { mobile: cleanMobile }],
      isVerified: false,
    });

    const hashedPassword = await bcrypt.hash(password, 12);
    const otp = generateSecureOtp();
    const uploadedFile = getUploadedProfileFile(req);
    const profilePic = uploadedFile ? await uploadProfileImage(uploadedFile) : undefined;

    const targetUser = await User.create({
      username: cleanUsername,
      email: cleanEmail,
      mobile: cleanMobile,
      password: hashedPassword,
      profilePic: profilePic,
      otp: otp,
      otpExpiry: new Date(Date.now() + 10 * 60 * 1000), // 10 mins
      otpAttempts: 0,
      lastOtpSentAt: new Date(),
      isVerified: false,
    });

    console.log(`🔑 [REGISTRATION OTP GENERATED] Email: ${targetUser.email}`);

    // Send registration OTP email with inbox-optimized template
    let emailSent = false;
    try {
      emailSent = await sendEmail(
        targetUser.email,
        `[${otp}] is your Sportify Kashmir Verification Code`,
        sendEmail.getOtpTemplate(otp, "Account Registration Verification", targetUser.username)
      );
    } catch (err) {
      console.error("Failed to send registration email:", err.message);
    }

    return res.status(200).json({
      success: true,
      message: emailSent
        ? "OTP sent successfully! Please check your email."
        : "Registration initiated but OTP failed to send. Please try Resend OTP.",
      email: targetUser.email,
      otpSent: emailSent,
    });

  } catch (error) {
    console.error("Register Error:", error);

    if (error.code === 11000) {
      const keyPattern = error.keyPattern || {};
      const field = Object.keys(keyPattern)[0] || "field";
      if (field === "username") {
        try {
          await User.collection.dropIndex("username_1");
          console.log("Dropped legacy username_1 index on duplicate key trigger.");
        } catch (e) {}
      }
      return res.status(400).json({
        success: false,
        message: field === "email"
          ? "An account with this email already exists."
          : field === "mobile"
          ? "An account with this mobile number already exists."
          : `An account with this ${field} already exists.`,
      });
    }

    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: messages.join(", ") || "Validation error",
      });
    }

    return res.status(500).json({
      success: false,
      message: process.env.NODE_ENV === "production" ? "Server error" : (error.message || "Server error"),
    });
  }
};

// ===================== LOGIN =====================
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: "Email and password required" });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    // Check active account lockout (5 failed attempts -> 15 minute lock)
    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
      return res.status(429).json({
        success: false,
        message: "Too many failed login attempts. Account temporarily locked for 15 minutes. Please try again later.",
      });
    }

    if (!user.password) {
      // Generic message to prevent account-provider/email enumeration
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const nextAttempts = (user.failedLoginAttempts || 0) + 1;
      if (nextAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.failedLoginAttempts = 0;
        user.lockUntil = new Date(Date.now() + LOGIN_LOCK_MS);
        await user.save();

        const clientIp = String(req.ip || "unknown").slice(0, 64);
        console.warn(`🚨 [SECURITY] Account locked after ${MAX_LOGIN_ATTEMPTS} failed logins: ${user.email} (isAdmin=${Boolean(user.isAdmin)}, ip=${clientIp})`);

        const alertHtml = `
          <div style="font-family: sans-serif; max-width: 560px; margin: auto; padding: 20px; border: 1px solid #fecaca; border-radius: 12px; background: #fff;">
            <h2 style="color: #dc2626; margin-top: 0;">Security Alert: Account Temporarily Locked</h2>
            <p>There were <strong>${MAX_LOGIN_ATTEMPTS} failed login attempts</strong> on your Sportify Kashmir account.</p>
            <p>Your account has been locked for <strong>15 minutes</strong> to protect it.</p>
            <p style="font-size: 13px; color: #475569;"><strong>Time:</strong> ${new Date().toISOString()}<br/><strong>IP:</strong> ${clientIp}</p>
            <p style="font-size: 13px; color: #475569;">If this wasn't you, please reset your password once the lock expires.</p>
          </div>
        `;
        sendEmail(user.email, "Security Alert: Failed Login Lockout — Sportify Kashmir", alertHtml).catch(() => {});

        return res.status(429).json({
          success: false,
          message: "Too many failed login attempts. Account temporarily locked for 15 minutes. Please try again later.",
        });
      } else {
        user.failedLoginAttempts = nextAttempts;
        await user.save();
        return res.status(401).json({ success: false, message: "Invalid email or password" });
      }
    }

    // Reset failed login counter on successful login
    if (user.failedLoginAttempts || user.lockUntil) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      await user.save();
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated. Please contact support.",
      });
    }

    if (!user.isVerified) {
      return res.status(400).json({
        success: false,
        isUnverified: true,
        email: user.email,
        message: "Account not verified yet. Please enter the OTP sent to your email.",
      });
    }

    // Alert admin on every successful admin sign-in (IP, time, user-agent)
    if (user.isAdmin === true) {
      const clientIp = String(req.ip || "unknown").slice(0, 64);
      const ua = String(req.headers["user-agent"] || "unknown").replace(/[<>]/g, "").slice(0, 180);
      const adminAlertHtml = `
        <div style="font-family: sans-serif; max-width: 560px; margin: auto; padding: 20px; border: 1px solid #fed7aa; border-radius: 12px; background: #fff;">
          <h2 style="color: #ea580c; margin-top: 0;">Admin Login Notification</h2>
          <p>An administrator signed in to your Sportify Kashmir dashboard.</p>
          <p style="font-size: 13px; color: #334155;">
            <strong>Account:</strong> ${user.email}<br/>
            <strong>Time:</strong> ${new Date().toISOString()}<br/>
            <strong>IP:</strong> ${clientIp}<br/>
            <strong>Device:</strong> ${ua}
          </p>
          <p style="font-size: 13px; color: #dc2626;">If this wasn't you, change your password immediately.</p>
        </div>
      `;
      sendEmail(user.email, "Admin Login Alert — Sportify Kashmir", adminAlertHtml).catch(() => {});
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.SECRET_KEY,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        mobile: user.mobile,
        profilePic: user.profilePic,
        isAdmin: user.isAdmin,
      },
    });

  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

let legacyUserIndexesChecked = false;
async function repairLegacyUserIndexes() {
  if (!User.collection || typeof User.collection.indexes !== "function") return;
  try {
    const indexes = await User.collection.indexes();
    const usernameIdx = indexes.find((idx) => idx.name === "username_1" && idx.unique);
    if (usernameIdx) {
      await User.collection.dropIndex("username_1");
      console.log("Dropped legacy unique username_1 index.");
    }
    const mobileIdx = indexes.find((idx) => idx.name === "mobile_1");
    if (mobileIdx && (!mobileIdx.unique || !mobileIdx.sparse)) {
      await User.collection.dropIndex("mobile_1");
      await User.collection.createIndex({ mobile: 1 }, { unique: true, sparse: true, name: "mobile_1" });
      console.log("Recreated mobile_1 index as unique + sparse.");
    }
    legacyUserIndexesChecked = true;
  } catch (idxErr) {
    console.warn("Legacy user index check skipped:", idxErr.message);
  }
}

// ===================== GOOGLE SIGN-IN / SIGN-UP =====================
exports.googleAuth = async (req, res) => {
  try {
    const { credential } = req.body || {};
    if (!credential || typeof credential !== "string") {
      return res.status(400).json({
        success: false,
        message: "Google credential token is required",
      });
    }

    const expectedClientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
    if (!expectedClientId) {
      return res.status(503).json({
        success: false,
        message: "Google Sign-In is not configured on the server yet (missing GOOGLE_CLIENT_ID).",
      });
    }

    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!verifyRes.ok) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired Google Sign-In token",
      });
    }

    const googleProfile = await verifyRes.json();
    const validIssuer =
      googleProfile.iss === "https://accounts.google.com" ||
      googleProfile.iss === "accounts.google.com";
    const emailVerified =
      googleProfile.email_verified === true || googleProfile.email_verified === "true";
    const notExpired = Number(googleProfile.exp || 0) * 1000 > Date.now();

    if (
      !googleProfile.sub ||
      !googleProfile.email ||
      !validIssuer ||
      !emailVerified ||
      !notExpired ||
      googleProfile.aud !== expectedClientId
    ) {
      return res.status(401).json({
        success: false,
        message: "Google token verification failed",
      });
    }

    if (!legacyUserIndexesChecked) {
      await repairLegacyUserIndexes();
    }

    const cleanEmail = String(googleProfile.email).trim().toLowerCase();
    const googleId = String(googleProfile.sub);

    let user = await User.findOne({ $or: [{ googleId }, { email: cleanEmail }] });
    let isNewUser = false;

    if (user) {
      if (user.isActive === false) {
        return res.status(403).json({
          success: false,
          message: "Your account has been deactivated. Please contact support.",
        });
      }
      if (!user.googleId) user.googleId = googleId;
      if (!user.isVerified) user.isVerified = true;
      if (!user.profilePic && googleProfile.picture) {
        user.profilePic = googleProfile.picture;
      }
      await user.save();
    } else {
      isNewUser = true;
      const derivedName = String(googleProfile.name || cleanEmail.split("@")[0] || "Sportify User").trim();
      const newUserPayload = {
        username: derivedName,
        email: cleanEmail,
        googleId,
        authProvider: "google",
        profilePic: googleProfile.picture || undefined,
        isVerified: true,
        isActive: true,
      };
      try {
        user = await User.create(newUserPayload);
      } catch (createErr) {
        if (createErr?.code === 11000) {
          const dupField = Object.keys(createErr.keyPattern || {})[0] || "";
          if (dupField === "username" || dupField === "mobile") {
            await repairLegacyUserIndexes();
            user = await User.create(newUserPayload);
          } else {
            throw createErr;
          }
        } else {
          throw createErr;
        }
      }

      void sendUserWelcomeNotification(user).catch(() => {});
      void sendAdminNewUserNotification(user).catch(() => {});
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.SECRET_KEY,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      isNewUser,
      message: isNewUser ? "Account created with Google!" : "Signed in with Google!",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        mobile: user.mobile || "",
        profilePic: user.profilePic,
        isAdmin: user.isAdmin,
        authProvider: user.authProvider || "google",
      },
    });
  } catch (error) {
    console.error("Google Auth Error:", error);
    if (error?.name === "ValidationError") {
      const messages = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: messages.join(", ") || "Google account validation failed",
      });
    }
    if (error?.code === 11000) {
      const dupField = Object.keys(error.keyPattern || {})[0] || "account";
      return res.status(409).json({
        success: false,
        message: `An account with this ${dupField} already exists.`,
      });
    }
    return res.status(500).json({
      success: false,
      message:
        process.env.NODE_ENV === "production"
          ? "Unable to sign in with Google right now"
          : error?.message || "Unable to sign in with Google right now",
    });
  }
};

// ===================== UPDATE PROFILE =====================
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.userId;
    const { username, email, mobile } = req.body;

    const cleanEmail = email !== undefined ? String(email).toLowerCase().trim() : undefined;
    if (cleanEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail)) {
        return res.status(400).json({ success: false, message: "Please enter a valid email address" });
      }
      const existingEmail = await User.findOne({ email: cleanEmail, _id: { $ne: userId } });
      if (existingEmail) {
        return res.status(400).json({ success: false, message: "Email already in use" });
      }
    }

    let normalizedMobile;
    if (mobile !== undefined && String(mobile).trim() !== "") {
      normalizedMobile = String(mobile).replace(/\D/g, "").slice(-10);
      if (normalizedMobile.length !== 10) {
        return res.status(400).json({ success: false, message: "Mobile number must be exactly 10 digits" });
      }
      const existingMobile = await User.findOne({ mobile: normalizedMobile, _id: { $ne: userId } });
      if (existingMobile) {
        return res.status(400).json({ success: false, message: "Mobile number is already in use by another account" });
      }
    }

    const updateData = {
      username: username !== undefined && String(username).trim() ? String(username).trim() : undefined,
      email: cleanEmail || undefined,
      mobile: normalizedMobile || undefined,
    };

    const uploadedProfile = getUploadedProfileFile(req);
    if (uploadedProfile) {
      updateData.profilePic = await uploadProfileImage(uploadedProfile);
    }

    // Secure Password Update within Login & Security
    if (req.body.newPassword) {
      if (!req.body.currentPassword) {
        return res.status(400).json({ success: false, message: "Current password is required to set new password" });
      }
      const currentUser = await User.findById(userId);
      if (currentUser && currentUser.password) {
        const isMatch = await bcrypt.compare(String(req.body.currentPassword), currentUser.password);
        if (!isMatch) {
          return res.status(400).json({ success: false, message: "Current password is incorrect" });
        }
      }
      const passwordCheck = validateStrongPassword(req.body.newPassword);
      if (!passwordCheck.valid) {
        return res.status(400).json({ success: false, message: passwordCheck.message });
      }
      const hashedPassword = await bcrypt.hash(String(req.body.newPassword), 12);
      updateData.password = hashedPassword;
    }

    Object.keys(updateData).forEach(
      (key) => updateData[key] === undefined && delete updateData[key]
    );

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true, runValidators: true })
      .select("-password -otp -otpExpiry -otpAttempts -lastOtpSentAt");

    return res.status(200).json({
      success: true,
      message: "Profile updated",
      payload: updatedUser,
      user: updatedUser,
      profilePic: updatedUser?.profilePic,
    });

  } catch (error) {
    console.error("Update Profile Error:", error);
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(400).json({
        success: false,
        message:
          field === "mobile"
            ? "Mobile number is already in use by another account"
            : field === "email"
            ? "Email already in use"
            : "This value is already in use by another account",
      });
    }
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: messages.join(", ") || "Invalid profile details",
      });
    }
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== SEND OTP (for login) =====================
exports.sendOTP = async (req, res) => {
  try {
    const { email, mobile } = req.body;

    if (!email || !mobile) {
      return res.status(400).json({ message: "Email and mobile required" });
    }

    const user = await User.findOne({ email, mobile });
    if (!user) return res.status(400).json({ message: "User not found" });

    if (user.lastOtpSentAt && Date.now() - new Date(user.lastOtpSentAt).getTime() < 60 * 1000) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another OTP.",
      });
    }

    const otp = generateSecureOtp();

    user.otp = otp;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    user.otpAttempts = 0;
    user.lastOtpSentAt = new Date();

    await user.save();

    const emailSent = await sendEmail(
      email,
      `[${otp}] is your Sportify Kashmir Login Code`,
      sendEmail.getOtpTemplate(otp, "Login Verification Code", user.username)
    );

    if (!emailSent) {
      return res.status(502).json({
        success: false,
        message: "OTP could not be delivered. Please try again later.",
      });
    }

    return res.status(200).json({ success: true, message: "OTP sent to your email" });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// ===================== LOGOUT =====================
exports.logout = async (req, res) => {
  try {
    res.clearCookie("token");
    return res.status(200).json({ success: true, message: "Logged out" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== VERIFY OTP =====================
exports.verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Email and OTP required",
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: "Account is already verified. Please log in.",
      });
    }

    if ((user.otpAttempts || 0) >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many failed OTP attempts. Please request a new OTP.",
      });
    }

    if (
      user.otp !== String(otp).trim() ||
      !user.otpExpiry ||
      user.otpExpiry < new Date()
    ) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP",
      });
    }

    user.isVerified = true;
    user.otp = null;
    user.otpExpiry = null;
    user.otpAttempts = 0;

    await user.save();

    // 🔔 Trigger Admin Alert (In-App + Email) & User Welcome (In-App + Email)
    sendAdminNewUserNotification(user).catch((err) => console.error("Admin user notification error:", err));
    sendUserWelcomeNotification(user).catch((err) => console.error("User welcome notification error:", err));

    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.SECRET_KEY,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      message: "Account verified and logged in successfully!",
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        mobile: user.mobile,
        profilePic: user.profilePic,
        isAdmin: user.isAdmin,
      },
    });

  } catch (error) {
    console.error("Verify OTP error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ===================== RESEND OTP =====================
exports.resendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) return res.status(400).json({ success: false, message: "Email required" });

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    if (user.lastOtpSentAt && Date.now() - new Date(user.lastOtpSentAt).getTime() < 60 * 1000) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another OTP.",
      });
    }

    const otp = generateSecureOtp();

    user.otp = otp;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 mins
    user.otpAttempts = 0;
    user.lastOtpSentAt = new Date();

    await user.save();

    console.log(`🔑 [RESEND OTP GENERATED] Email: ${cleanEmail}`);

    const emailSent = await sendEmail(
      cleanEmail,
      `[${otp}] is your New Sportify Kashmir Code`,
      sendEmail.getOtpTemplate(otp, "Resend Verification Code", user.username)
    );

    if (!emailSent) {
      return res.status(500).json({
        success: false,
        message: "Failed to send OTP email. Please try again later.",
      });
    }

    return res.status(200).json({ success: true, message: "OTP resent successfully! Please check your email." });

  } catch (error) {
    console.error("Resend OTP error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== VERIFY RESET OTP (for forgot password) =====================
exports.verifyResetOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;
    const cleanEmail = String(email || "").toLowerCase().trim();
    const cleanOtp = String(otp || "").trim();
    if (!cleanEmail || !cleanOtp) {
      return res.status(400).json({ success: false, message: "Email and OTP required" });
    }
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(400).json({ success: false, message: "User not found" });
    if ((user.otpAttempts || 0) >= 5) {
      return res.status(429).json({ success: false, message: "Too many failed OTP attempts. Request a new OTP." });
    }
    if (!user.otp || user.otp !== cleanOtp || !user.otpExpiry || user.otpExpiry < new Date()) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ success: false, message: "Invalid or expired OTP" });
    }
    const resetToken = jwt.sign(
      { userId: user._id, email: user.email, purpose: "password_reset" },
      process.env.SECRET_KEY,
      { expiresIn: "10m" }
    );
    user.otp = null;
    user.otpExpiry = null;
    user.otpAttempts = 0;
    await user.save();
    return res.status(200).json({ success: true, message: "OTP verified", resetToken });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== FORGOT PASSWORD =====================
exports.forgotPass = async (req, res) => {
  try {
    const { email } = req.body;
    const cleanEmail = String(email || "").toLowerCase().trim();
    if (!cleanEmail) return res.status(400).json({ success: false, message: "Email is required" });
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.lastOtpSentAt && Date.now() - new Date(user.lastOtpSentAt).getTime() < 60 * 1000) {
      return res.status(429).json({ success: false, message: "Please wait 60 seconds before requesting another OTP." });
    }
    const otp = generateSecureOtp();
    user.otp = otp;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    user.otpAttempts = 0;
    user.lastOtpSentAt = new Date();
    await user.save();
    try {
      const emailSent = await sendEmail(
        cleanEmail,
        `[${otp}] is your Sportify Kashmir Password Reset Code`,
        sendEmail.getOtpTemplate(otp, "Password Reset Code", user.username)
      );
      if (!emailSent) {
        return res.status(502).json({ success: false, message: "OTP could not be delivered. Please try again later.", emailError: sendEmail.getLastError() });
      }
      console.log(`Password reset OTP sent to ${cleanEmail}`);
      res.json({ success: true, message: "OTP sent" });
    } catch (emailErr) {
      console.error("Email send failed:", emailErr);
      res.status(500).json({ success: false, message: "Failed to send email" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== CHANGE PASSWORD (via token) =====================
exports.changePass = async (req, res) => {
  try {
    const { password, confirmPass } = req.body;
    const { token } = req.query;

    if (!token) return res.status(400).json({ message: "Token missing" });

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.SECRET_KEY);
    } catch (err) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }
    if (decoded?.purpose !== "password_reset") {
      return res.status(401).json({ message: "Invalid password reset token" });
    }

    const userId = decoded.userId;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (!password || !confirmPass || password !== confirmPass) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const passwordCheck = validateStrongPassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ success: false, message: passwordCheck.message });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    user.password = hashedPassword;

    await user.save();

    return res.status(200).json({ message: "Password changed!" });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// ===================== CHANGE USERNAME / EMAIL (profile edit) =====================
exports.changeUsername = async (req, res) => {
  try {
    const userId = req.userId;
    const { username, email, mobile, newPassword, currentPassword } = req.body;
    if (!userId) return res.status(401).json({ success: false, message: "Not authenticated" });

    const existingUser = await User.findById(userId);
    if (!existingUser) return res.status(404).json({ success: false, message: "User not found" });

    const cleanUsername = String(username || existingUser.username || "").trim();
    const cleanEmail = String(email || existingUser.email || "").toLowerCase().trim();
    if (!cleanUsername || !cleanEmail) {
      return res.status(400).json({ success: false, message: "Username and email required" });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address" });
    }

    const emailChanged = cleanEmail !== String(existingUser.email || "").toLowerCase().trim();
    const passwordChanged = newPassword !== undefined && String(newPassword).trim() !== "";

    // Require current password verification for admin email or password changes
    if (existingUser.isAdmin && (emailChanged || passwordChanged)) {
      if (!currentPassword || !String(currentPassword).trim()) {
        return res.status(400).json({
          success: false,
          message: "Current password is required to change admin email or password",
        });
      }
      if (!existingUser.password) {
        return res.status(400).json({
          success: false,
          message: "This account uses Google Sign-In and has no local password set",
        });
      }
      const isCurrentValid = await bcrypt.compare(String(currentPassword), existingUser.password);
      if (!isCurrentValid) {
        return res.status(401).json({
          success: false,
          message: "Current password is incorrect",
        });
      }
    }

    const existingEmail = await User.findOne({ email: cleanEmail, _id: { $ne: userId } });
    if (existingEmail) return res.status(400).json({ success: false, message: "Email already in use" });

    const updateData = {
      username: cleanUsername,
      email: cleanEmail,
    };
    if (passwordChanged) {
      const passwordCheck = validateStrongPassword(newPassword);
      if (!passwordCheck.valid) {
        return res.status(400).json({ success: false, message: passwordCheck.message });
      }
      updateData.password = await bcrypt.hash(String(newPassword), 12);
    }
    if (mobile !== undefined && String(mobile).trim() !== "") {
      const normalizedMobile = String(mobile).replace(/\D/g, "").slice(-10);
      if (normalizedMobile.length !== 10) {
        return res.status(400).json({
          success: false,
          message: "Mobile number must be exactly 10 digits",
        });
      }
      const existingMobile = await User.findOne({ mobile: normalizedMobile, _id: { $ne: userId } });
      if (existingMobile) {
        return res.status(400).json({
          success: false,
          message: "Mobile number is already in use by another account",
        });
      }
      updateData.mobile = normalizedMobile;
    }

    const uploadedProfile = getUploadedProfileFile(req);
    if (uploadedProfile) {
      updateData.profilePic = await uploadProfileImage(uploadedProfile);
    }

    const previousEmail = existingUser.email;
    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true, runValidators: true })
      .select("-password -otp -otpExpiry -otpAttempts -lastOtpSentAt");

    // Alert original admin email when sensitive credentials change
    if (existingUser.isAdmin && (emailChanged || passwordChanged) && previousEmail) {
      const changedItems = [
        emailChanged ? `email changed to ${cleanEmail}` : null,
        passwordChanged ? "password updated" : null,
      ]
        .filter(Boolean)
        .join(" and ");
      const alertHtml = sendEmail.getWebsiteUpdateTemplate(
        "Admin Account Security Alert",
        `Your Sportify Kashmir admin account had a sensitive update: ${changedItems} on ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}. If you did not make this change, reset your password immediately.`,
        "/admin/profile"
      );
      sendEmail(
        previousEmail,
        "🔐 Security Alert: Admin Account Updated - Sportify Kashmir",
        alertHtml
      ).catch(() => {});
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      payload: updatedUser,
      user: updatedUser,
      profilePic: updatedUser.profilePic,
    });
  } catch (error) {
    console.error("Profile Edit Error:", error);
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(400).json({
        success: false,
        message:
          field === "mobile"
            ? "Mobile number is already in use by another account"
            : field === "email"
            ? "Email already in use"
            : "This value is already in use by another account",
      });
    }
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: messages.join(", ") || "Invalid profile details",
      });
    }
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== VERIFY USER (token) =====================
exports.verifyUser = async (req, res) => {
  try {
    const userId = req.userId;
    const user = await User.findById(userId).select("-password -otp -otpExpiry -otpAttempts -lastOtpSentAt");
    if (user) return res.status(200).json({ message: "User Verified", payload: user });
    return res.status(400).json({ message: "User not found" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// ===================== RESET PASSWORD (via verified resetToken or valid OTP) =====================
exports.resetPassword = async (req, res) => {
  try {
    const { email, newPassword, resetToken, otp } = req.body;
    const cleanEmail = String(email || "").toLowerCase().trim();
    if (!cleanEmail || !newPassword) {
      return res.status(400).json({ success: false, message: "Email and new password required" });
    }
    const passwordCheck = validateStrongPassword(newPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({ success: false, message: passwordCheck.message });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    let authorizedReset = false;
    if (resetToken) {
      try {
        const decoded = jwt.verify(String(resetToken), process.env.SECRET_KEY);
        if (
          decoded?.purpose === "password_reset" &&
          String(decoded.userId) === String(user._id) &&
          String(decoded.email).toLowerCase() === cleanEmail
        ) {
          authorizedReset = true;
        }
      } catch {
        return res.status(401).json({ success: false, message: "Reset session expired. Please verify OTP again." });
      }
    } else if (otp) {
      if ((user.otpAttempts || 0) >= 5) {
        return res.status(429).json({
          success: false,
          message: "Too many failed OTP attempts. Please request a new OTP.",
        });
      }
      if (user.otp && user.otp === String(otp).trim() && user.otpExpiry && user.otpExpiry > new Date()) {
        authorizedReset = true;
      } else {
        user.otpAttempts = (user.otpAttempts || 0) + 1;
        await user.save();
        return res.status(401).json({
          success: false,
          message: "Invalid or expired OTP",
        });
      }
    }

    if (!authorizedReset) {
      return res.status(401).json({
        success: false,
        message: "OTP verification required before resetting password",
      });
    }

    const hashedPassword = await bcrypt.hash(String(newPassword), 12);
    user.password = hashedPassword;
    user.otp = null;
    user.otpExpiry = null;
    user.otpAttempts = 0;
    await user.save();
    return res.status(200).json({ success: true, message: "Password reset successfully" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== VERIFY ADMIN =====================
exports.verifyAdmin = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ success: false, message: "User ID missing" });
    const user = await User.findById(userId).select("-password -otp -otpExpiry -otpAttempts -lastOtpSentAt");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    if (user.isAdmin === true || String(user.isAdmin) === "true") {
      return res.status(200).json({ success: true, message: "Admin Verified", payload: user, user });
    }
    return res.status(403).json({ success: false, message: "Only admin can access" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== GET ALL USERS (admin - with masked financial fields) =====================
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find(
      {},
      "username email mobile isAdmin isActive createdAt savedCards savedUpi savedBankAccounts walletBalance walletTransactions isPrime"
    )
      .sort({ createdAt: -1 })
      .lean();

    const sanitized = users.map((u) => ({
      ...u,
      savedCards: (u.savedCards || []).map((c) => {
        const last4 = c.rawLast4 || String(c.cardNumber || "").replace(/\D/g, "").slice(-4);
        return {
          ...c,
          cardNumber: last4 ? `•••• •••• •••• ${last4}` : "••••",
        };
      }),
      savedBankAccounts: (u.savedBankAccounts || []).map((b) => {
        const tail = String(b.accountNumber || "").slice(-4);
        return {
          ...b,
          accountNumber: tail ? `••••••${tail}` : "••••",
        };
      }),
      walletTransactions: (u.walletTransactions || []).map(({ razorpaySignature, ...tx }) => tx),
    }));

    return res.status(200).json({ success: true, data: sanitized });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== DELETE USER (admin) =====================
exports.deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const target = await User.findById(userId).select("isAdmin");
    if (!target) return res.status(404).json({ success: false, message: "User not found" });
    if (target.isAdmin || String(userId) === String(req.userId)) {
      return res.status(403).json({
        success: false,
        message: "Admin accounts are protected and cannot be deleted.",
      });
    }
    await User.findByIdAndDelete(userId);
    return res.status(200).json({ success: true, message: "User deleted" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== UPDATE USER STATUS (admin) =====================
exports.updateUserStatus = async (req, res) => {
  try {
    const { userId } = req.params;
    const { isActive } = req.body;
    if (typeof isActive !== "boolean") return res.status(400).json({ success: false, message: "isActive must be boolean" });
    const target = await User.findById(userId).select("isAdmin");
    if (!target) return res.status(404).json({ success: false, message: "User not found" });
    if ((target.isAdmin || String(userId) === String(req.userId)) && isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Admin accounts are protected and cannot be deactivated.",
      });
    }
    const user = await User.findByIdAndUpdate(userId, { isActive }, { new: true }).select("username email isAdmin isActive createdAt");
    return res.status(200).json({ success: true, message: "User status updated", data: user });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== MAKE ADMIN =====================
exports.makeAdmin = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findByIdAndUpdate(userId, { isAdmin: true }, { new: true })
      .select("-password -otp -otpExpiry -otpAttempts -lastOtpSentAt");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.status(200).json({ message: "User made admin", user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

// ===================== INITIALIZE FIRST ADMIN =====================
exports.initializeFirstAdmin = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ success: false, message: "User ID missing" });
    const existingAdminCount = await User.countDocuments({ isAdmin: true });
    if (existingAdminCount > 0) return res.status(403).json({ success: false, message: "Admin already exists" });
    const user = await User.findByIdAndUpdate(userId, { isAdmin: true }, { new: true })
      .select("-password -otp -otpExpiry -otpAttempts -lastOtpSentAt");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    return res.status(200).json({ success: true, message: "You are now admin", payload: user });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== DELETE MY ACCOUNT =====================
exports.deleteMyAccount = async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ success: false, message: "User ID missing" });
    const target = await User.findById(userId).select("isAdmin");
    if (!target) return res.status(404).json({ success: false, message: "User not found" });
    if (target.isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Admin accounts are protected and cannot be deleted.",
      });
    }
    await User.findByIdAndDelete(userId);
    return res.status(200).json({ success: true, message: "Account deleted successfully" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

// ===================== WISHLIST HANDLERS =====================
exports.getWishlist = async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate("wishlist", "name price discount productImgUrls category brand isAvailable stock")
      .select("wishlist")
      .lean();

    return res.status(200).json({
      success: true,
      data: user?.wishlist || [],
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.addToWishlist = async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) {
      return res.status(400).json({ success: false, message: "Product ID is required" });
    }

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $addToSet: { wishlist: productId } },
      { new: true }
    ).populate("wishlist", "name price discount productImgUrls category brand isAvailable stock");

    return res.status(200).json({
      success: true,
      message: "Product added to wishlist",
      data: user.wishlist,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.removeFromWishlist = async (req, res) => {
  try {
    const { productId } = req.params;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $pull: { wishlist: productId } },
      { new: true }
    ).populate("wishlist", "name price discount productImgUrls category brand isAvailable stock");

    return res.status(200).json({
      success: true,
      message: "Product removed from wishlist",
      data: user.wishlist,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ===================== RECENTLY VIEWED HANDLERS =====================
exports.getRecentlyViewed = async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate("recentlyViewed", "name price discount productImgUrls category brand isAvailable stock")
      .select("recentlyViewed")
      .lean();

    return res.status(200).json({
      success: true,
      data: user?.recentlyViewed || [],
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.addRecentlyViewed = async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) {
      return res.status(400).json({ success: false, message: "Product ID is required" });
    }

    // Keep max 12 recent products, most recent first
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    let recent = (user.recentlyViewed || []).map((id) => id.toString());
    recent = recent.filter((id) => id !== productId.toString());
    recent.unshift(productId);
    if (recent.length > 12) recent = recent.slice(0, 12);

    user.recentlyViewed = recent;
    await user.save();

    return res.status(200).json({
      success: true,
      data: user.recentlyViewed,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.clearRecentlyViewed = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.userId, { $set: { recentlyViewed: [] } });
    return res.status(200).json({ success: true, message: "Recently viewed cleared" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ===================== USER PAYMENT & ACCOUNT DETAILS =====================
exports.getPaymentMethods = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("savedCards savedUpi savedBankAccounts walletBalance walletTransactions");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    return res.status(200).json({
      success: true,
      data: {
        savedCards: user.savedCards || [],
        savedUpi: user.savedUpi || [],
        savedBankAccounts: user.savedBankAccounts || [],
        walletBalance: typeof user.walletBalance === "number" ? user.walletBalance : 0,
        walletTransactions: user.walletTransactions || [],
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.rechargeWallet = async (req, res) => {
  return res.status(410).json({
    success: false,
    message: "Direct wallet credits are disabled. Start a verified Razorpay top-up instead.",
  });
};

exports.addSavedCard = async (req, res) => {
  try {
    const { cardHolder, cardNumber, expiryDate, cardType, bankName } = req.body;
    if (!cardHolder || !cardNumber || !expiryDate) {
      return res.status(400).json({ success: false, message: "Cardholder name, card number and expiry are required" });
    }

    const cleanCard = cardNumber.replace(/\s+/g, "");
    const last4 = cleanCard.slice(-4);
    const maskedCard = `•••• •••• •••• ${last4}`;

    const newCard = {
      cardHolder: cardHolder.trim(),
      cardNumber: maskedCard,
      rawLast4: last4,
      expiryDate: expiryDate.trim(),
      cardType: cardType || "Debit Card",
      bankName: bankName || "J&K Bank",
      createdAt: new Date(),
    };

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $push: { savedCards: newCard } },
      { new: true }
    ).select("savedCards savedUpi savedBankAccounts");

    return res.status(200).json({
      success: true,
      message: "ATM / Debit Card added successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteSavedCard = async (req, res) => {
  try {
    const { cardId } = req.params;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $pull: { savedCards: { _id: cardId } } },
      { new: true }
    ).select("savedCards savedUpi savedBankAccounts");

    return res.status(200).json({
      success: true,
      message: "Card removed successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.addSavedUpi = async (req, res) => {
  try {
    const { vpa, name, provider } = req.body;
    if (!vpa) {
      return res.status(400).json({ success: false, message: "UPI ID / VPA is required" });
    }

    const newUpi = {
      vpa: vpa.trim(),
      name: name?.trim() || "Primary UPI",
      provider: provider || "UPI",
      createdAt: new Date(),
    };

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $push: { savedUpi: newUpi } },
      { new: true }
    ).select("savedCards savedUpi savedBankAccounts");

    return res.status(200).json({
      success: true,
      message: "UPI ID linked successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteSavedUpi = async (req, res) => {
  try {
    const { upiId } = req.params;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $pull: { savedUpi: { _id: upiId } } },
      { new: true }
    ).select("savedCards savedUpi savedBankAccounts");

    return res.status(200).json({
      success: true,
      message: "UPI ID removed successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.addSavedBankAccount = async (req, res) => {
  try {
    const { accountHolder, accountNumber, ifscCode, bankName, branchName } = req.body;
    if (!accountHolder || !accountNumber || !ifscCode || !bankName) {
      return res.status(400).json({ success: false, message: "Account holder, account number, IFSC code and bank name are required" });
    }

    const newBank = {
      accountHolder: accountHolder.trim(),
      accountNumber: accountNumber.trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      bankName: bankName.trim(),
      branchName: branchName?.trim() || "Kashmir Branch",
      createdAt: new Date(),
    };

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $push: { savedBankAccounts: newBank } },
      { new: true }
    ).select("savedCards savedUpi savedBankAccounts");

    return res.status(200).json({
      success: true,
      message: "Bank Account details added successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteSavedBankAccount = async (req, res) => {
  try {
    const { bankId } = req.params;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $pull: { savedBankAccounts: { _id: bankId } } },
      { new: true }
    ).select("savedCards savedUpi savedBankAccounts");

    return res.status(200).json({
      success: true,
      message: "Bank Account removed successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};


exports.withdrawWallet = async (req, res) => {
  return res.status(410).json({
    success: false,
    message: "Wallet withdrawals are unavailable. Sportify Pay balance can be used for product purchases.",
  });
};

// ===================== ABANDONED CART & WISHLIST PRICE-DROP ALERTS =====================
exports.getShoppingAlerts = async (req, res) => {
  try {
    const Cart = require("../models/cartModel");
    const { Product } = require("../models/productModel");
    const Order = require("../models/orderModel");

    const user = await User.findById(req.userId).select("wishlist").lean();
    const cart = await Cart.findOne({ userId: req.userId })
      .populate("products.productId", "name price discount stock productImgUrls")
      .lean();

    const activeCartItems = (cart?.products || []).filter((item) => item?.productId);
    const wishlistIds = Array.isArray(user?.wishlist) ? user.wishlist : [];
    const discountedWishlist = wishlistIds.length
      ? await Product.find({
          _id: { $in: wishlistIds },
          isArchived: false,
          isAvailable: true,
          stock: { $gt: 0 },
          $or: [{ discount: { $gt: 0 } }, { onSale: true }],
        })
          .select("name price discount productImgUrls")
          .lean()
      : [];

    const priorOrders = await Order.countDocuments({
      userId: req.userId,
      orderStatus: { $ne: "cancelled" },
    });

    return res.status(200).json({
      success: true,
      data: {
        abandonedCart: {
          hasItems: activeCartItems.length > 0,
          itemCount: activeCartItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0),
          updatedAt: cart?.updatedAt || null,
          items: activeCartItems.slice(0, 5),
        },
        wishlistPriceDrops: discountedWishlist.map((p) => ({
          _id: p._id,
          name: p.name,
          originalPrice: p.price,
          discount: p.discount || 0,
          finalPrice: Math.round(p.price * (1 - Number(p.discount || 0) / 100)),
          image: Array.isArray(p.productImgUrls) ? p.productImgUrls[0] : "",
        })),
        firstOrderEligible: priorOrders === 0,
        firstOrderCouponCode: priorOrders === 0 ? "FIRST10" : null,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getWishlistPriceAlerts = async (req, res) => {
  try {
    const mongoose = require("mongoose");
    const { Product } = require("../models/productModel");
    const rawIds = String(req.query.ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .slice(0, 40);

    if (rawIds.length === 0) {
      return res.status(200).json({ success: true, data: [] });
    }

    const discounted = await Product.find({
      _id: { $in: rawIds },
      isArchived: false,
      isAvailable: true,
      stock: { $gt: 0 },
      $or: [{ discount: { $gt: 0 } }, { onSale: true }],
    })
      .select("name price discount productImgUrls")
      .lean();

    return res.status(200).json({
      success: true,
      data: discounted.map((p) => ({
        _id: p._id,
        name: p.name,
        originalPrice: p.price,
        discount: p.discount || 0,
        finalPrice: Math.round(p.price * (1 - Number(p.discount || 0) / 100)),
        image: Array.isArray(p.productImgUrls) ? p.productImgUrls[0] : "",
      })),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
