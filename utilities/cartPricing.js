const mongoose = require("mongoose");
const Cart = require("../models/cartModel");
const { Product } = require("../models/productModel");
const { User } = require("../models/userModel");
const Setting = require("../models/settingModel");
const { getMembershipRules, isMembershipActive } = require("./membershipHelper");

function badRequestError(message, unavailableItems = []) {
  const error = new Error(message);
  error.statusCode = 400;
  if (unavailableItems.length > 0) {
    error.unavailableItems = unavailableItems;
  }
  return error;
}

const BAT_CUSTOMIZATION_FEE = 199;

function effectivePrice(product) {
  const price = Number(product.price);
  const discount = Number(product.discount || 0);
  return Math.round(price * (1 - discount / 100) * 100) / 100;
}

async function getPricedCart(userId) {
  if (!mongoose.Types.ObjectId.isValid(userId)) throw badRequestError("Invalid user");

  const cart = await Cart.findOne({ userId }).lean();
  if (!cart?.products?.length) throw badRequestError("Cart is empty");

  const productTotals = new Map();
  const normalizedLines = [];
  for (const item of cart.products) {
    const id = String(item?.productId || "");
    const quantity = Number(item?.quantity);
    if (!mongoose.Types.ObjectId.isValid(id) || !Number.isInteger(quantity) || quantity < 1) {
      throw badRequestError("Cart contains an invalid item. Please refresh your cart.");
    }
    productTotals.set(id, (productTotals.get(id) || 0) + quantity);
    normalizedLines.push({
      productId: id,
      quantity,
      size: item.size || "",
      color: item.color || "",
      customName: item.customName || "",
      customizationFee: Number(item.customizationFee || 0) > 0 ? BAT_CUSTOMIZATION_FEE : 0,
    });
  }

  const [products, userDoc, settingDoc] = await Promise.all([
    Product.find({
      _id: { $in: [...productTotals.keys()] },
    })
      .select("name price discount memberDiscountPercent stock isAvailable isArchived")
      .lean(),
    User.findById(userId).select("isPrime primeExpiresAt").lean().catch(() => null),
    Setting.findOne().select("membershipRules").lean().catch(() => null),
  ]);
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const rules = getMembershipRules(settingDoc);
  const activeMember = isMembershipActive(userDoc);

  let total = 0;
  let baseTotal = 0;
  let memberDiscountTotal = 0;
  const orderProducts = [];
  const unavailableItems = [];

  for (const [productId, quantity] of productTotals) {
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
  }

  if (unavailableItems.length === 0) {
    for (const line of normalizedLines) {
      const product = byId.get(line.productId);
      const unitBase = effectivePrice(product);
      const memberPct =
        activeMember && rules.memberDiscountEnabled
          ? Math.max(0, Math.min(90, Number(product.memberDiscountPercent || 0)))
          : 0;
      const unitMemberOff = memberPct > 0 ? Math.round(((unitBase * memberPct) / 100) * 100) / 100 : 0;
      const unitFinal = Math.max(0, Math.round((unitBase - unitMemberOff) * 100) / 100);
      baseTotal += (unitBase + line.customizationFee) * line.quantity;
      memberDiscountTotal += unitMemberOff * line.quantity;
      total += (unitFinal + line.customizationFee) * line.quantity;
      orderProducts.push({
        productId: line.productId,
        quantity: line.quantity,
        ...(line.size ? { size: line.size } : {}),
        ...(line.color ? { color: line.color } : {}),
        ...(line.customName ? { customName: line.customName } : {}),
        ...(line.customizationFee > 0 ? { customizationFee: line.customizationFee } : {}),
        price: Math.round((unitFinal + line.customizationFee) * 100) / 100,
      });
    }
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

  return {
    cart,
    products: orderProducts,
    total: Math.round(total * 100) / 100,
    baseTotal: Math.round(baseTotal * 100) / 100,
    memberDiscountTotal: Math.round(memberDiscountTotal * 100) / 100,
    isActiveMember: activeMember,
  };
}

module.exports = { effectivePrice, getPricedCart };
