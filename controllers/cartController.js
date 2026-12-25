const Cart = require("../models/cartModel");
const { Product } = require("../models/productModel");
const { User } = require("../models/userModel");
const { resHandler } = require("../utilities/resHandler");

function validateCartProductStock(product, targetQuantity) {
  if (!product || product.isArchived || product.isAvailable === false) {
    return "This product is currently unavailable";
  }
  const availableStock = Number(product.stock ?? 0);
  if (availableStock <= 0) {
    return "This product is currently out of stock";
  }
  if (targetQuantity > availableStock) {
    return `Only ${availableStock} item(s) available in stock`;
  }
  return null;
}

const BAT_CUSTOMIZATION_FEE = 199;

function computeCartTotal(cartProducts, catalogList) {
  const prices = new Map(
    catalogList.map((item) => [
      String(item._id),
      Number(item.price || 0) * (1 - Number(item.discount || 0) / 100),
    ])
  );
  const raw = cartProducts.reduce((total, item) => {
    const base = prices.get(String(item.productId)) || 0;
    const fee = Number(item.customizationFee || 0);
    return total + (base + fee) * item.quantity;
  }, 0);
  const rounded = Math.round(raw * 100) / 100;
  return Number.isNaN(rounded) ? 0 : rounded;
}

exports.addToCart = async (req, res) => {
  try {
    const userId = req.userId;
    const productId = req.params.productId || req.body.productId;
    const {
      quantity = 1,
      size = "",
      color = "",
      customName = "",
      includeCustomization = false,
    } = req.body;
    const qty = Number(quantity);

    if (!productId || !Number.isInteger(qty) || qty < 1) {
      return resHandler(res, 400, "Invalid params!");
    }

    const product = await Product.findById(productId);
    if (!product) {
      return resHandler(res, 404, "Product not Found!");
    }

    // Find existing cart or create new
    let cart = await Cart.findOne({ userId: userId });

    if (!cart) {
      cart = await Cart.create({
        userId: userId,
        products: [],
        cartValue: 0,
      });
    }

    const cleanSize = String(size || "").trim().toUpperCase();
    const cleanColor = String(color || "").trim().toLowerCase();
    const cleanCustomName = String(customName || "").trim().slice(0, 24);
    const fee = cleanCustomName || includeCustomization ? BAT_CUSTOMIZATION_FEE : 0;

    // Match line item with same product + variant + customization
    const existingIndex = cart.products.findIndex(
      (item) =>
        item.productId.toString() === productId &&
        String(item.size || "") === cleanSize &&
        String(item.color || "") === cleanColor &&
        String(item.customName || "") === cleanCustomName &&
        Number(item.customizationFee || 0) === fee
    );

    const totalProductQtyInCart = cart.products
      .filter((item) => item.productId.toString() === productId)
      .reduce((sum, item) => sum + item.quantity, 0);

    const stockError = validateCartProductStock(product, totalProductQtyInCart + qty);
    if (stockError) {
      return resHandler(res, 400, stockError);
    }

    if (existingIndex !== -1) {
      cart.products[existingIndex].quantity += qty;
    } else {
      cart.products.push({
        productId: productId,
        quantity: qty,
        size: cleanSize,
        color: cleanColor,
        customName: cleanCustomName,
        customizationFee: fee,
      });
    }

    const productIds = cart.products.map((item) => item.productId);
    const cartProducts = await Product.find({ _id: { $in: productIds } }).select("price discount").lean();
    cart.cartValue = computeCartTotal(cart.products, cartProducts);

    await cart.save();

    const populatedCart = await Cart.findById(cart._id).populate("products.productId");
    return resHandler(res, 200, "Product added!", populatedCart);
  } catch (error) {
    console.error("Add to cart ERROR:", error);
    return resHandler(res, 500, "Server Error: " + error.message);
  }
};

exports.removeFromCart = async (req, res) => {
  try {
    const userId = req.userId;
    const guestCartId = req.query.cartId || req.body?.cartId;
    const { productId } = req.params;

    if (!userId && !guestCartId) {
      return resHandler(res, 401, "Your session expired. Please sign in again.");
    }

    if (!productId) {
      return resHandler(res, 400, "Product ID required!");
    }

    // Find cart by userId or guest cartId
    const cart = userId
      ? await Cart.findOne({ userId: userId })
      : await Cart.findById(guestCartId);

    if (!cart) {
      return resHandler(res, 404, "Cart not found!");
    }

    // Find and remove product
    const initialLength = cart.products.length;
    cart.products = cart.products.filter(
      (item) => item.productId.toString() !== productId
    );

    const removed = initialLength !== cart.products.length;

    if (!removed) {
      return resHandler(res, 404, "Product not found in cart!");
    }

    // Recalculate cart value
    const cartProducts = await Product.find({ _id: { $in: cart.products.map((item) => item.productId) } }).select("price discount").lean();
    cart.cartValue = computeCartTotal(cart.products, cartProducts);
    await cart.save();

    const populatedCart = await Cart.findById(cart._id).populate("products.productId");
    return resHandler(res, 200, "Product removed successfully!", populatedCart);
  } catch (error) {
    console.error("Remove from cart error:", error);
    return resHandler(res, 500, "Server Error: " + error.message);
  }
};

exports.updateQuantity = async (req, res) => {
  try {
    const userId = req.userId;
    const guestCartId = req.body?.cartId || req.query?.cartId;
    const { productId } = req.params;
    const qty = Number(req.body.quantity);

    if (!userId && !guestCartId) {
      return resHandler(res, 401, "Your session expired. Please sign in again.");
    }
    if (!productId || !Number.isInteger(qty) || qty < 1) {
      return resHandler(res, 400, "Invalid params!");
    }
    const cart = userId
      ? await Cart.findOne({ userId: userId })
      : await Cart.findById(guestCartId);

    if (!cart) {
      return resHandler(res, 404, "Cart not found!");
    }

    const productIndex = cart.products.findIndex(
      (item) => item.productId.toString() === productId
    );

    if (productIndex === -1) {
      return resHandler(res, 404, "Product not found in cart!");
    }

    const product = await Product.findById(productId);
    const stockError = validateCartProductStock(product, qty);
    if (stockError) {
      return resHandler(res, 400, stockError);
    }

    // Update quantity
    cart.products[productIndex].quantity = qty;

    // Recalculate cart value
    const cartProducts = await Product.find({ _id: { $in: cart.products.map((item) => item.productId) } }).select("price discount").lean();
    cart.cartValue = computeCartTotal(cart.products, cartProducts);
    await cart.save();

    const populatedCart = await Cart.findById(cart._id).populate("products.productId");
    return resHandler(res, 200, "Quantity updated!", populatedCart);
  } catch (error) {
    console.error("Update quantity error:", error);
    return resHandler(res, 500, "Server Error: " + error.message);
  }
};

exports.getCart = async (req, res) => {
  try {
    const userId = req.userId;

    if (!userId) {
      return resHandler(res, 401, "Authentication required");
    }

    // ✅ Directly find cart by userId
    const cart = await Cart.findOne({ userId: userId }).populate("products.productId");

    if (cart && Array.isArray(cart.products)) {
      const validItems = cart.products.filter((item) => Boolean(item.productId));
      if (validItems.length !== cart.products.length) {
        cart.products = validItems.map((item) => ({
          productId: item.productId._id,
          quantity: item.quantity,
        }));
        cart.cartValue = Math.round(
          validItems.reduce((total, item) => {
            const p = item.productId;
            const unit = Number(p.price || 0) * (1 - Number(p.discount || 0) / 100);
            return total + unit * item.quantity;
          }, 0) * 100
        ) / 100;
        await cart.save();
        await cart.populate("products.productId");
      }
    }

    if (cart && cart.products && cart.products.length > 0) {
      return resHandler(res, 200, "Cart found", cart);
    } else {
      return resHandler(res, 200, "Cart is empty", { products: [] });
    }
  } catch (error) {
    console.error("Get cart error:", error);
    return resHandler(res, 500, "Server error: " + error.message);
  }
};

exports.getGuestCart = async (req, res) => {
  try {
    const { cartId } = req.params;

    if (!cartId) {
      return resHandler(res, 400, "Cart ID required!");
    }

    const cart = await Cart.findById(cartId).populate("products.productId");

    if (cart) {
      return resHandler(res, 200, "Guest Cart Found", cart);
    } else {
      return resHandler(res, 404, "Cart not found!");
    }
  } catch (error) {
    console.error(error);
    return resHandler(res, 500, "Server Error!");
  }
};
