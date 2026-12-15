const { Product } = require("../models/productModel");
const InventoryHistory = require("../models/inventoryHistoryModel");

function quantitiesByProduct(products = []) {
  const quantities = new Map();
  for (const item of products) {
    const productId = item?.productId?._id || item?.productId;
    const quantity = Number(item?.quantity);
    if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
      const err = new Error("Each ordered product must have a positive integer quantity");
      err.statusCode = 400;
      throw err;
    }
    const key = productId.toString();
    quantities.set(key, (quantities.get(key) || 0) + quantity);
  }
  return quantities;
}

async function logInventoryChange(productId, changeAmount, previousStock, newStock, reason, orderId = null) {
  try {
    await InventoryHistory.create({
      productId,
      changeAmount,
      previousStock,
      newStock,
      reason,
      orderId: orderId || undefined,
    });
  } catch {
    // Non-blocking audit history log
  }
}

async function reserveInventory(products, orderId = null) {
  const quantities = quantitiesByProduct(products);
  const reserved = [];
  try {
    for (const [productId, quantity] of quantities) {
      const product = await Product.findOneAndUpdate(
        { _id: productId, stock: { $gte: quantity }, isArchived: { $ne: true } },
        { $inc: { stock: -quantity } },
        { new: true }
      );
      if (!product) {
        const existing = await Product.findById(productId).select("name stock isArchived").lean();
        const err = new Error(
          existing
            ? existing.isArchived
              ? `"${existing.name}" is no longer available`
              : `Insufficient stock for "${existing.name}" (only ${Number(existing.stock || 0)} left)`
            : `Product ${productId} is no longer available`
        );
        err.statusCode = 400;
        throw err;
      }
      reserved.push({ productId, quantity, newStock: product.stock });
    }
    for (const item of reserved) {
      void logInventoryChange(
        item.productId,
        -item.quantity,
        item.newStock + item.quantity,
        item.newStock,
        "Order placed",
        orderId
      );
    }
    return reserved;
  } catch (error) {
    for (const item of reserved) {
      await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.quantity } });
    }
    throw error;
  }
}

async function createOrderWithInventory(Order, orderData) {
  const order = await Order.create(orderData);
  try {
    await reserveInventory(order.products, order._id);
    order.inventoryReserved = true;
    await order.save();
    return order;
  } catch (error) {
    await Order.deleteOne({ _id: order._id });
    throw error;
  }
}

async function releaseOrderInventory(order, reason = "Order cancelled / returned") {
  if (!order?._id || !order?.inventoryReserved || order.inventoryReleased) return false;
  const OrderModel = order.constructor;
  // Atomic claim ensures concurrent cancel/refund callbacks never double-restore stock
  const claimed = await OrderModel.findOneAndUpdate(
    { _id: order._id, inventoryReserved: true, inventoryReleased: { $ne: true } },
    { $set: { inventoryReleased: true } },
    { new: true }
  );
  if (!claimed) return false;

  const quantities = quantitiesByProduct(claimed.products);
  for (const [productId, quantity] of quantities) {
    const updated = await Product.findOneAndUpdate(
      { _id: productId },
      { $inc: { stock: quantity } },
      { new: true }
    );
    if (updated) {
      void logInventoryChange(
        productId,
        quantity,
        Math.max(0, updated.stock - quantity),
        updated.stock,
        reason,
        claimed._id
      );
    }
  }
  order.inventoryReleased = true;
  return true;
}

module.exports = { quantitiesByProduct, reserveInventory, createOrderWithInventory, releaseOrderInventory };
