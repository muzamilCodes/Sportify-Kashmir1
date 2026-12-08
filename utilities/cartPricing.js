const mongoose = require("mongoose");
const Cart = require("../models/cartModel");
const { Product } = require("../models/productModel");

function badRequestError(message, unavailableItems = []) {
  const error = new Error(message);
  error.statusCode = 400;
  if (unavailableItems.length > 0) {
    error.unavailableItems = unavailableItems;
  }
  return error;
}

function effectivePrice(product) {
  const price = Number(product.price);
  const discount = Number(product.discount || 0);
  return Math.round(price * (1 - discount / 100) * 100) / 100;
}

async function getPricedCart(userId) {
  if (!mongoose.Types.ObjectId.isValid(userId)) throw badRequestError("Invalid user");

  const cart = await Cart.findOne({ userId }).lean();
  if (!cart?.products?.length) throw badRequestError("Cart is empty");

  const quantities = new Map();
  for (const item of cart.products) {
    const id = String(item?.productId || "");
    const quantity = Number(item?.quantity);
    if (!mongoose.Types.ObjectId.isValid(id) || !Number.isInteger(quantity) || quantity < 1) {
      throw badRequestError("Cart contains an invalid item. Please refresh your cart.");
    }
    quantities.set(id, (quantities.get(id) || 0) + quantity);
  }

  const products = await Product.find({
    _id: { $in: [...quantities.keys()] },
  })
    .select("name price discount stock isAvailable isArchived")
    .lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));

  let total = 0;
  const orderProducts = [];
  const unavailableItems = [];

  for (const [productId, quantity] of quantities) {
    const product = byId.get(productId);
    if (!product || product.isArchived) {
      unavailableItems.push({
        productId,
        name: product?.name || "Item",
        reason: "removed",
        availableStock: 0,
        requestedQuantity: quantity,
      });
      continue;
    }
    if (product.isAvailable === false) {
      unavailableItems.push({
        productId,
        name: product.name,
        reason: "unavailable",
        availableStock: Number(product.stock || 0),
        requestedQuantity: quantity,
      });
      continue;
    }

    const availableStock = Number(product.stock ?? 0);
    if (availableStock <= 0) {
      unavailableItems.push({
        productId,
        name: product.name,
        reason: "out_of_stock",
        availableStock: 0,
        requestedQuantity: quantity,
      });
      continue;
    }
    if (availableStock < quantity) {
      unavailableItems.push({
        productId,
        name: product.name,
        reason: "insufficient_stock",
        availableStock,
        requestedQuantity: quantity,
      });
      continue;
    }

    total += effectivePrice(product) * quantity;
    orderProducts.push({ productId, quantity });
  }

  if (unavailableItems.length > 0) {
    const first = unavailableItems[0];
    let message = "One or more cart items are unavailable";
    if (unavailableItems.length === 1) {
      if (first.reason === "insufficient_stock") {
        message = `Only ${first.availableStock} left in stock for "${first.name}" (you have ${first.requestedQuantity} in your cart).`;
      } else if (first.reason === "out_of_stock") {
        message = `"${first.name}" is currently out of stock. Please remove it from your cart.`;
      } else {
        message = `"${first.name}" is currently unavailable. Please remove it from your cart.`;
      }
    } else {
      const names = unavailableItems.map((item) => item.name).join(", ");
      message = `Some items in your cart are unavailable or exceed stock: ${names}`;
    }
    throw badRequestError(message, unavailableItems);
  }

  return { cart, products: orderProducts, total: Math.round(total * 100) / 100 };
}

module.exports = { effectivePrice, getPricedCart };
