const { Product } = require("../models/productModel");
const Order = require("../models/orderModel");
const { User } = require("../models/userModel");
const { Category } = require("../models/categoryModel");
const Setting = require("../models/settingModel");
const InventoryHistory = require("../models/inventoryHistoryModel");
const StockNotification = require("../models/stockNotificationModel");
const { sendFlashSaleAnnouncement } = require("../utilities/notificationService");
const publicCache = require("../utilities/publicCache");

function buildStatusCountQuery(statuses) {
  return Array.isArray(statuses) ? { $in: statuses } : statuses;
}

// Revenue excludes cancelled, rejected, refunded orders and failed/unpaid online orders.
const REVENUE_STATUSES = ["confirmed", "processing", "shipped", "out_for_delivery", "delivered"];
const revenueMatch = (extra = {}) => ({
  orderStatus: { $nin: ["cancelled", "rejected"] },
  paymentStatus: { $nin: ["failed", "refunded"] },
  $or: [
    { paymentStatus: "paid" },
    {
      paymentMethod: "cod",
      orderStatus: { $in: REVENUE_STATUSES },
    },
  ],
  ...extra,
});

async function notifyBackInStockSubscribers(product) {
  try {
    if (!product || Number(product.stock || 0) <= 0) return;
    const subscribers = await StockNotification.find({
      productId: product._id,
      notifiedAt: null,
    }).limit(100);
    if (!subscribers.length) return;
    const ids = subscribers.map((s) => s._id);
    await StockNotification.updateMany(
      { _id: { $in: ids } },
      { $set: { notifiedAt: new Date() } }
    );
  } catch (err) {
    console.warn("Back-in-stock notification check skipped:", err?.message);
  }
}

// Get dashboard statistics
exports.getDashboardStats = async (req, res) => {
  try {
    // Get total products
    const totalProducts = await Product.countDocuments();
    
    // Get total orders
    const totalOrders = await Order.countDocuments();
    
    // Get total users
    const totalUsers = await User.countDocuments();
    
    // Get total & net revenue from real, non-cancelled / non-refunded sales.
    const revenueResult = await Order.aggregate([
      { $match: revenueMatch() },
      {
        $group: {
          _id: null,
          total: { $sum: "$orderValue" },
          net: {
            $sum: {
              $max: [
                0,
                {
                  $subtract: [
                    "$orderValue",
                    { $add: [{ $ifNull: ["$shippingCharge", 0] }, { $ifNull: ["$codFee", 0] }] },
                  ],
                },
              ],
            },
          },
        },
      },
    ]);
    const totalRevenue = Math.round((revenueResult[0]?.total || 0) * 100) / 100;
    const netSales = Math.round((revenueResult[0]?.net || 0) * 100) / 100;

    const cancelledRevenueResult = await Order.aggregate([
      { $match: { orderStatus: { $in: ["cancelled", "rejected"] } } },
      { $group: { _id: null, total: { $sum: "$orderValue" } } },
    ]);
    const cancelledRevenue = Math.round((cancelledRevenueResult[0]?.total || 0) * 100) / 100;
    
    // Get today's orders & revenue
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const todayOrders = await Order.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow }
    });

    const todayRevenueResult = await Order.aggregate([
      {
        $match: {
          ...revenueMatch(),
          createdAt: { $gte: today, $lt: tomorrow }
        }
      },
      { $group: { _id: null, total: { $sum: "$orderValue" } } }
    ]);
    const todayRevenue = todayRevenueResult[0]?.total || 0;
    
    // Get pending orders
    const pendingOrders = await Order.countDocuments({
      orderStatus: "pending"
    });

    const confirmedOrders = await Order.countDocuments({
      orderStatus: buildStatusCountQuery(["confirmed", "processing"])
    });

    const shippedOrders = await Order.countDocuments({
      orderStatus: "shipped"
    });

    const outForDeliveryOrders = await Order.countDocuments({
      orderStatus: "out_for_delivery"
    });

    const deliveredOrders = await Order.countDocuments({
      orderStatus: "delivered"
    });

    const cancelledOrders = await Order.countDocuments({
      orderStatus: "cancelled"
    });
    const rejectedOrders = await Order.countDocuments({
      orderStatus: "rejected"
    });

    const [lowStockCount, outOfStockCount, lowStockProducts] = await Promise.all([
      Product.countDocuments({ isArchived: { $ne: true }, stock: { $gt: 0, $lte: 10 } }),
      Product.countDocuments({ isArchived: { $ne: true }, stock: { $lte: 0 } }),
      Product.find({ isArchived: { $ne: true }, stock: { $lte: 10 } })
        .select("name stock price")
        .sort({ stock: 1 })
        .limit(6)
        .lean(),
    ]);
    
    // Get recent orders (last 5)
    const recentOrders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("userId", "username name email")
      .lean();
    
    // Format recent orders for frontend
    const formattedOrders = recentOrders.map(order => ({
      _id: order._id,
      orderId: order.orderId || order._id.toString().slice(-8),
      customerName: order.userId?.username || order.userId?.name || "Guest User",
      amount: order.orderValue,
      status: order.orderStatus,
      paymentMethod: order.paymentMethod,
      createdAt: order.createdAt
    }));
    
    // Calculate growth percentages (Current Month vs Previous Month)
    const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const previousMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    
    const currentMonthProducts = await Product.countDocuments({
      createdAt: { $gte: currentMonthStart, $lt: tomorrow }
    });
    const previousMonthProducts = await Product.countDocuments({
      createdAt: { $gte: previousMonthStart, $lt: currentMonthStart }
    });
    const productsGrowth = previousMonthProducts > 0 
      ? Math.round(((currentMonthProducts - previousMonthProducts) / previousMonthProducts) * 100)
      : currentMonthProducts > 0 ? 100 : 0;
    
    const currentMonthOrders = await Order.countDocuments({
      createdAt: { $gte: currentMonthStart, $lt: tomorrow }
    });
    const previousMonthOrders = await Order.countDocuments({
      createdAt: { $gte: previousMonthStart, $lt: currentMonthStart }
    });
    const ordersGrowth = previousMonthOrders > 0
      ? Math.round(((currentMonthOrders - previousMonthOrders) / previousMonthOrders) * 100)
      : currentMonthOrders > 0 ? 100 : 0;
    
    const currentMonthUsers = await User.countDocuments({
      createdAt: { $gte: currentMonthStart, $lt: tomorrow }
    });
    const previousMonthUsers = await User.countDocuments({
      createdAt: { $gte: previousMonthStart, $lt: currentMonthStart }
    });
    const usersGrowth = previousMonthUsers > 0
      ? Math.round(((currentMonthUsers - previousMonthUsers) / previousMonthUsers) * 100)
      : currentMonthUsers > 0 ? 100 : 0;
    
    const currentMonthRevenue = await Order.aggregate([
      { $match: revenueMatch({ createdAt: { $gte: currentMonthStart, $lt: tomorrow } }) },
      { $group: { _id: null, total: { $sum: "$orderValue" } } }
    ]);
    const previousMonthRevenue = await Order.aggregate([
      { $match: revenueMatch({ createdAt: { $gte: previousMonthStart, $lt: currentMonthStart } }) },
      { $group: { _id: null, total: { $sum: "$orderValue" } } }
    ]);
    const currentMonthRevenueTotal = currentMonthRevenue[0]?.total || 0;
    const previousMonthRevenueTotal = previousMonthRevenue[0]?.total || 0;
    const revenueGrowth = previousMonthRevenueTotal > 0
      ? Math.round(((currentMonthRevenueTotal - previousMonthRevenueTotal) / previousMonthRevenueTotal) * 100)
      : currentMonthRevenueTotal > 0 ? 100 : 0;
    
    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalProducts,
          totalOrders,
          totalUsers,
          totalRevenue,
          netSales,
          cancelledRevenue,
          todayOrders,
          todayRevenue,
          pendingOrders,
          confirmedOrders,
          shippedOrders,
          outForDeliveryOrders,
          deliveredOrders,
          cancelledOrders,
          rejectedOrders,
          lowStockCount,
          outOfStockCount,
          productsGrowth,
          ordersGrowth,
          usersGrowth,
          revenueGrowth
        },
        lowStockProducts,
        recentOrders: formattedOrders
      }
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get chart data for revenue over time
exports.getRevenueChart = async (req, res) => {
  try {
    const { days = 30, startDate: rawStart, endDate: rawEnd } = req.query;
    const daysInt = Math.min(365, Math.max(1, Number.parseInt(String(days), 10) || 30));

    const dateFilter = {};
    if (rawStart) {
      dateFilter.$gte = new Date(String(rawStart));
    } else {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - daysInt);
      dateFilter.$gte = startDate;
    }
    if (rawEnd) {
      dateFilter.$lte = new Date(String(rawEnd));
    }

    const revenueData = await Order.aggregate([
      {
        $match: {
          ...revenueMatch(),
          createdAt: dateFilter,
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$createdAt",
              timezone: "Asia/Kolkata",
            },
          },
          total: { $sum: "$orderValue" },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return res.status(200).json({
      success: true,
      data: revenueData,
    });
  } catch (error) {
    console.error("Revenue chart error:", error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Inventory management data
exports.getInventoryData = async (req, res) => {
  try {
    const products = await Product.find({ isArchived: { $ne: true } })
      .populate("category", "name")
      .populate("brand", "name")
      .sort({ stock: 1 })
      .lean();

    const stockSumResult = await Product.aggregate([
      { $match: { isArchived: { $ne: true } } },
      { $group: { _id: null, totalStock: { $sum: "$stock" } } }
    ]);
    const totalItemsInStock = stockSumResult[0]?.totalStock || 0;

    const lowStockThreshold = 10;
    const soldByProduct = await Order.aggregate([
      { $match: { orderStatus: { $ne: "cancelled" } } },
      { $unwind: "$products" },
      { $group: { _id: "$products.productId", soldQuantity: { $sum: "$products.quantity" } } },
    ]);
    const soldMap = new Map(
      soldByProduct
        .filter((item) => item && item._id != null)
        .map((item) => [item._id.toString(), item.soldQuantity || 0])
    );
    const inventoryProducts = products.map((product) => ({
      ...product,
      availableQuantity: product.stock || 0,
      soldQuantity: soldMap.get(product._id.toString()) || 0,
      isLowStock: (product.stock || 0) > 0 && (product.stock || 0) <= lowStockThreshold,
      isOutOfStock: (product.stock || 0) === 0,
    }));
    const lowStockItems = inventoryProducts.filter(p => p.isLowStock);
    const lowStockAlerts = lowStockItems.length;

    const categoryIdsWithStock = await Product.distinct("category", { stock: { $gt: 0 } });
    const inStockCategories = categoryIdsWithStock.length;

    return res.status(200).json({
      success: true,
      data: {
        totalItemsInStock,
        lowStockAlerts,
        inStockCategories,
        products: inventoryProducts,
        lowStockItems
      }
    });
  } catch (error) {
    console.error("Inventory data error:", error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update stock quantity for a product
exports.updateProductStock = async (req, res) => {
  try {
    const { productId } = req.params;
    const { stock } = req.body;

    if (stock === undefined || Number(stock) < 0) {
      return res.status(400).json({
        success: false,
        message: "Valid stock quantity required",
      });
    }

    const existing = await Product.findById(productId).select("stock").lean();
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const previousStock = Number(existing.stock || 0);
    const nextStock = Number(stock);

    const updated = await Product.findByIdAndUpdate(
      productId,
      { stock: nextStock },
      { new: true }
    );

    void InventoryHistory.create({
      productId: updated._id,
      changeAmount: nextStock - previousStock,
      previousStock,
      newStock: nextStock,
      reason: "Admin stock adjustment",
      performedBy: req.userId || undefined,
    }).catch(() => {});

    if (previousStock <= 0 && nextStock > 0) {
      void notifyBackInStockSubscribers(updated);
    }

    return res.status(200).json({
      success: true,
      message: "Stock updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Update stock error:", error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Analytics & Reports data
exports.getReportsData = async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const daysInt = Math.min(365, Math.max(1, Number.parseInt(String(days), 10) || 30));
    const periodStart = new Date();
    periodStart.setDate(periodStart.getDate() - daysInt);

    // Total sales, net sales & order count
    const salesResult = await Order.aggregate([
      { $match: revenueMatch({ createdAt: { $gte: periodStart } }) },
      {
        $group: {
          _id: null,
          total: { $sum: "$orderValue" },
          net: {
            $sum: {
              $max: [
                0,
                {
                  $subtract: [
                    "$orderValue",
                    { $add: [{ $ifNull: ["$shippingCharge", 0] }, { $ifNull: ["$codFee", 0] }] },
                  ],
                },
              ],
            },
          },
          count: { $sum: 1 },
        },
      },
    ]);
    const totalSales = Math.round((salesResult[0]?.total || 0) * 100) / 100;
    const netSales = Math.round((salesResult[0]?.net || 0) * 100) / 100;
    const paidOrdersCount = salesResult[0]?.count || 0;

    // Customer metrics
    const totalCustomers = await User.countDocuments({ isAdmin: false });
    const newCustomers = await User.countDocuments({
      isAdmin: false,
      createdAt: { $gte: periodStart },
    });

    const conversionRate = totalCustomers > 0 
      ? Math.round((paidOrdersCount / totalCustomers) * 100 * 10) / 10
      : 0;

    // Category breakdown (unwinds Order.products correctly)
    const categorySales = await Order.aggregate([
      { $match: revenueMatch({ createdAt: { $gte: periodStart } }) },
      { $unwind: "$products" },
      {
        $lookup: {
          from: "products",
          localField: "products.productId",
          foreignField: "_id",
          as: "productDetails"
        }
      },
      { $unwind: { path: "$productDetails", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "categories",
          localField: "productDetails.category",
          foreignField: "_id",
          as: "categoryDetails"
        }
      },
      { $unwind: { path: "$categoryDetails", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          effectiveUnitPrice: {
            $ifNull: [
              "$products.priceAtPurchase",
              {
                $multiply: [
                  { $ifNull: ["$productDetails.price", 0] },
                  { $subtract: [1, { $divide: [{ $ifNull: ["$productDetails.discount", 0] }, 100] }] },
                ],
              },
            ],
          },
        },
      },
      {
        $group: {
          _id: "$categoryDetails.name",
          totalRevenue: { $sum: { $multiply: ["$effectiveUnitPrice", "$products.quantity"] } },
          itemsSold: { $sum: "$products.quantity" }
        }
      },
      { $sort: { totalRevenue: -1 } }
    ]);

    // Top selling products (unwinds Order.products correctly)
    const topProducts = await Order.aggregate([
      { $match: revenueMatch({ createdAt: { $gte: periodStart } }) },
      { $unwind: "$products" },
      {
        $lookup: {
          from: "products",
          localField: "products.productId",
          foreignField: "_id",
          as: "productDetails",
        },
      },
      { $unwind: { path: "$productDetails", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          effectiveUnitPrice: {
            $ifNull: [
              "$products.priceAtPurchase",
              {
                $multiply: [
                  { $ifNull: ["$productDetails.price", 0] },
                  { $subtract: [1, { $divide: [{ $ifNull: ["$productDetails.discount", 0] }, 100] }] },
                ],
              },
            ],
          },
        },
      },
      {
        $group: {
          _id: "$products.productId",
          name: { $first: { $ifNull: ["$productDetails.name", "Product"] } },
          totalRevenue: { $sum: { $multiply: ["$effectiveUnitPrice", "$products.quantity"] } },
          quantitySold: { $sum: "$products.quantity" }
        }
      },
      { $sort: { quantitySold: -1 } },
      { $limit: 5 }
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalSales,
        netSales,
        newCustomers,
        totalCustomers,
        conversionRate,
        categorySales: categorySales.map(c => ({
          category: c._id || "Uncategorized",
          revenue: Math.round((c.totalRevenue || 0) * 100) / 100,
          itemsSold: c.itemsSold
        })),
        topProducts: topProducts.map((p) => ({
          ...p,
          totalRevenue: Math.round((p.totalRevenue || 0) * 100) / 100,
        })),
      }
    });
  } catch (error) {
    console.error("Reports error:", error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get Store Settings
exports.getStoreSettings = async (req, res) => {
  try {
    const isPublicRoute = (req.originalUrl || "").includes("/public/settings");
    if (isPublicRoute) {
      const cachedSetting = await publicCache.getOrSet("settings:public", 60_000, async () => {
        let s = await Setting.findOne();
        if (!s) {
          s = await Setting.create({});
        } else if (/free express delivery on kashmir orders above/i.test(s.announcementText || "")) {
          s.announcementText = "";
          await s.save();
        }
        if (s.flashSaleEndsAt && new Date(s.flashSaleEndsAt) <= new Date()) {
          s.flashSaleEndsAt = null;
          s.flashSaleDurationHours = null;
          await s.save();
          await Product.updateMany({ onSale: true }, { $set: { onSale: false, saleEndsAt: null } });
          publicCache.delPrefix("products:");
        }
        return s.toObject ? s.toObject() : s;
      });
      res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
      return res.status(200).json({
        success: true,
        data: cachedSetting,
      });
    }

    let setting = await Setting.findOne();
    if (!setting) {
      setting = await Setting.create({});
    } else if (/free express delivery on kashmir orders above/i.test(setting.announcementText || "")) {
      setting.announcementText = "";
      await setting.save();
    }

    if (setting.flashSaleEndsAt && new Date(setting.flashSaleEndsAt) <= new Date()) {
      setting.flashSaleEndsAt = null;
      setting.flashSaleDurationHours = null;
      await setting.save();
      await Product.updateMany({ onSale: true }, { $set: { onSale: false, saleEndsAt: null } });
      publicCache.delPrefix("products:");
    }

    return res.status(200).json({
      success: true,
      data: setting,
    });
  } catch (error) {
    console.error("Get settings error:", error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update Store Settings
exports.updateStoreSettings = async (req, res) => {
  try {
    const {
      siteName,
      siteEmail,
      sitePhone,
      siteAddress,
      currency,
      timezone,
      freeShippingThreshold,
      codFee,
      maintenanceMode,
      logoUrl,
      bannerUrl,
      faviconUrl,
      announcementText,
      flashSaleEndsAt,
      flashSaleDurationHours,
    } = req.body;

    let setting = await Setting.findOne();
    if (!setting) {
      setting = new Setting();
    }

    if (siteName !== undefined) setting.siteName = String(siteName).trim();
    if (siteEmail !== undefined) {
      const cleanEmail = String(siteEmail).trim();
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, message: "Please provide a valid store contact email" });
      }
      setting.siteEmail = cleanEmail;
    }
    if (sitePhone !== undefined) setting.sitePhone = String(sitePhone).trim();
    if (siteAddress !== undefined) setting.siteAddress = String(siteAddress).trim();
    if (currency !== undefined) {
      const cleanCurrency = String(currency).trim().toUpperCase();
      if (!["INR", "USD"].includes(cleanCurrency)) {
        return res.status(400).json({ success: false, message: "Unsupported currency" });
      }
      setting.currency = cleanCurrency;
    }
    if (timezone !== undefined) setting.timezone = String(timezone).trim();
    if (freeShippingThreshold !== undefined) {
      const parsedThreshold = Number(freeShippingThreshold);
      if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) {
        return res.status(400).json({ success: false, message: "Free shipping threshold must be 0 or greater" });
      }
      setting.freeShippingThreshold = parsedThreshold;
    }
    if (codFee !== undefined) {
      const parsedCodFee = Number(codFee);
      if (!Number.isFinite(parsedCodFee) || parsedCodFee < 0) {
        return res.status(400).json({ success: false, message: "COD fee must be 0 or greater" });
      }
      setting.codFee = parsedCodFee;
    }
    if (maintenanceMode !== undefined) setting.maintenanceMode = maintenanceMode === "true" || maintenanceMode === true;
    if (announcementText !== undefined) setting.announcementText = String(announcementText).trim();
    if (logoUrl !== undefined) setting.logoUrl = String(logoUrl).trim();
    if (bannerUrl !== undefined) setting.bannerUrl = String(bannerUrl).trim();
    if (faviconUrl !== undefined) setting.faviconUrl = String(faviconUrl).trim();

    if (flashSaleEndsAt !== undefined || flashSaleDurationHours !== undefined) {
      if (flashSaleEndsAt === null || flashSaleEndsAt === "" || flashSaleEndsAt === "null") {
        setting.flashSaleEndsAt = null;
        setting.flashSaleDurationHours = null;
      } else if (flashSaleEndsAt) {
        const parsedEnd = new Date(flashSaleEndsAt);
        if (Number.isNaN(parsedEnd.getTime()) || parsedEnd <= new Date()) {
          return res.status(400).json({
            success: false,
            message: "Flash Deal end date & time must be in the future",
          });
        }
        setting.flashSaleEndsAt = parsedEnd;
        const hrs =
          flashSaleDurationHours !== undefined && flashSaleDurationHours !== null && flashSaleDurationHours !== ""
            ? Math.max(0, Number(flashSaleDurationHours) || 0)
            : Math.round(((parsedEnd.getTime() - Date.now()) / 3600000) * 100) / 100;
        setting.flashSaleDurationHours = hrs;
      } else if (flashSaleDurationHours !== undefined && flashSaleDurationHours !== null && flashSaleDurationHours !== "") {
        const hrs = Number(flashSaleDurationHours);
        if (!Number.isFinite(hrs) || hrs <= 0) {
          setting.flashSaleEndsAt = null;
          setting.flashSaleDurationHours = null;
        } else {
          setting.flashSaleDurationHours = hrs;
          setting.flashSaleEndsAt = new Date(Date.now() + hrs * 3600000);
        }
      }

      // Sync unified Flash Deal end time across all active onSale products
      await Product.updateMany(
        { onSale: true },
        { $set: { saleEndsAt: setting.flashSaleEndsAt || null } }
      );
    }

    // Check if multipart files were uploaded
    if (req.files) {
      const filesArray = Array.isArray(req.files) ? req.files : Object.values(req.files).flat();
      for (const file of filesArray) {
        const fileUrl = file.filename
          ? `/uploads/${file.filename}`
          : `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;

        if (file.fieldname === "logo" || file.fieldname === "logoUrl") {
          setting.logoUrl = fileUrl;
        } else if (file.fieldname === "banner" || file.fieldname === "bannerUrl") {
          setting.bannerUrl = fileUrl;
        } else if (file.fieldname === "favicon" || file.fieldname === "faviconUrl") {
          setting.faviconUrl = fileUrl;
        }
      }
    }

    await setting.save();
    publicCache.delPrefix("settings:");
    publicCache.delPrefix("products:");

    // Notify all users when a new/active Flash Deal timer is set and Flash Deal products exist
    const shouldNotify =
      req.body.notifyUsers !== false &&
      req.body.notifyUsers !== "false" &&
      setting.flashSaleEndsAt &&
      new Date(setting.flashSaleEndsAt) > new Date();

    let notifiedAllUsers = false;
    if (shouldNotify) {
      const activeFlashDeals = await Product.find({
        onSale: true,
        isArchived: false,
        isAvailable: { $ne: false },
        stock: { $gt: 0 },
      })
        .select("name discount")
        .sort({ discount: -1, updatedAt: -1 })
        .lean();

      if (activeFlashDeals.length > 0) {
        const lastNotifMs = setting.flashSaleLastNotifiedAt
          ? new Date(setting.flashSaleLastNotifiedAt).getTime()
          : 0;
        const recentlyNotified = Date.now() - lastNotifMs < 60 * 1000;
        if (!recentlyNotified || req.body.forceNotify === true) {
          void sendFlashSaleAnnouncement({
            endsAt: setting.flashSaleEndsAt,
            activeCount: activeFlashDeals.length,
            featuredProduct: activeFlashDeals[0],
            sendEmailBlast: true,
          });
          setting.flashSaleLastNotifiedAt = new Date();
          await setting.save();
          notifiedAllUsers = true;
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: "Settings saved successfully",
      notifiedAllUsers,
      data: setting,
    });
  } catch (error) {
    console.error("Update settings error:", error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Manual / explicit broadcast alert to all users for active Flash Deals
exports.notifyFlashSaleUsers = async (req, res) => {
  try {
    const now = new Date();
    let setting = await Setting.findOne();
    if (!setting) setting = await Setting.create({});

    const activeFlashDeals = await Product.find({
      onSale: true,
      isArchived: false,
      isAvailable: { $ne: false },
      stock: { $gt: 0 },
      $or: [
        { saleEndsAt: null },
        { saleEndsAt: { $exists: false } },
        { saleEndsAt: { $gt: now } },
      ],
    })
      .select("name discount saleEndsAt")
      .sort({ discount: -1, updatedAt: -1 })
      .lean();

    if (activeFlashDeals.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Turn ON at least one in-stock product in Flash Deals before sending an alert.",
      });
    }

    const endsAt =
      setting.flashSaleEndsAt && new Date(setting.flashSaleEndsAt) > now
        ? setting.flashSaleEndsAt
        : activeFlashDeals[0].saleEndsAt || null;

    await sendFlashSaleAnnouncement({
      endsAt,
      activeCount: activeFlashDeals.length,
      featuredProduct: activeFlashDeals[0],
      sendEmailBlast: true,
    });

    setting.flashSaleLastNotifiedAt = new Date();
    await setting.save();

    return res.status(200).json({
      success: true,
      message: `Flash Sale notification & email sent to all users (${activeFlashDeals.length} active deal${activeFlashDeals.length === 1 ? "" : "s"}).`,
      activeCount: activeFlashDeals.length,
    });
  } catch (error) {
    console.error("Notify flash sale users error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send Flash Sale notification",
    });
  }
};

// ===================== GET INVENTORY HISTORY =====================
exports.getInventoryHistory = async (req, res) => {
  try {
    const InventoryHistory = require("../models/inventoryHistoryModel");
    const { page = 1, limit = 50, productId } = req.query;
    const query = {};
    if (productId) query.product = productId;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const total = await InventoryHistory.countDocuments(query);
    const history = await InventoryHistory.find(query)
      .populate("product", "name productImgUrls stock")
      .populate("performedBy", "username email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    return res.status(200).json({
      success: true,
      data: history,
      pagination: {
        total,
        page: pageNum,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("getInventoryHistory error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ===================== EXPORT SALES CSV =====================
exports.exportSalesCSV = async (req, res) => {
  try {
    const { days = 90 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const orders = await Order.find({ createdAt: { $gte: startDate } })
      .populate("userId", "username email mobile")
      .populate("shippingAddress")
      .populate("products.productId", "name price sku")
      .sort({ createdAt: -1 })
      .lean();

    // Generate CSV String
    const headers = [
      "Order ID",
      "Date",
      "Customer Name",
      "Email",
      "Mobile",
      "Payment Method",
      "Payment Status",
      "Order Status",
      "Total Amount (INR)",
      "Products Count",
    ];

    const rows = orders.map((o) => {
      const orderId = o.orderId || o._id.toString().slice(-8);
      const date = new Date(o.createdAt).toISOString().split("T")[0];
      const customer = o.shippingAddress?.firstName
        ? `${o.shippingAddress.firstName} ${o.shippingAddress.lastName || ""}`.trim()
        : o.guestAddress?.fullName || o.userId?.username || "Customer";
      const email = o.shippingAddress?.email || o.guestAddress?.email || o.userId?.email || "";
      const mobile = o.shippingAddress?.mobile || o.guestAddress?.mobileNumber || o.userId?.mobile || "";
      const paymentMethod = o.paymentMethod || "COD";
      const paymentStatus = o.paymentStatus || "PENDING";
      const orderStatus = o.orderStatus || "PENDING";
      const total = o.orderValue || 0;
      const count = (o.products || []).reduce((acc, p) => acc + (p.quantity || 1), 0);

      return [
        `"${orderId}"`,
        `"${date}"`,
        `"${customer.replace(/"/g, '""')}"`,
        `"${email}"`,
        `"${mobile}"`,
        `"${paymentMethod.toUpperCase()}"`,
        `"${paymentStatus.toUpperCase()}"`,
        `"${orderStatus.toUpperCase()}"`,
        total,
        count,
      ].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename=sportify_sales_report_${Date.now()}.csv`);
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error("exportSalesCSV error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

