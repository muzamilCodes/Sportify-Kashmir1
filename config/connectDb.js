// server/config/connectDb.js
const mongoose = require("mongoose");

let connectPromise = null;

// Event listeners to log connection lifecycle events
mongoose.connection.on("connected", () => {
  console.log("✅ MongoDB connected successfully!");
});

mongoose.connection.on("error", (err) => {
  console.error("❌ MongoDB connection error:", err.message);
});

mongoose.connection.on("disconnected", () => {
  console.warn("⚠️ MongoDB disconnected!");
});

const POOL_OPTIONS = {
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  maxPoolSize: 20,
  minPoolSize: 2,
};

const connectDb = async () => {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  // Reuse active connection attempt so concurrent cold-start requests wait cleanly
  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    try {
      const uri = process.env.MONGO_URI;
      if (!uri) {
        console.error("❌ MONGO_URI is missing in environment variables!");
        return false;
      }

      console.log("Connecting to MongoDB...");

      try {
        await mongoose.connect(uri, POOL_OPTIONS);
      } catch (primaryErr) {
        if (uri.includes("localhost")) {
          const fallbackUri = uri.replace("localhost", "127.0.0.1");
          console.warn(`⚠️ Primary URI connection failed (${primaryErr.message}). Trying IPv4 fallback (${fallbackUri})...`);
          await mongoose.connect(fallbackUri, POOL_OPTIONS);
        } else {
          throw primaryErr;
        }
      }

      return true;
    } catch (error) {
      console.error("❌ MongoDB connection failed:", error.message);
      return false;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
};

module.exports = connectDb;
