const express = require('express');
const router = express.Router();
const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
} = require('../controllers/cartController');
const { optionalProtect } = require('../middleware/authMiddleware');

router.route('/')
  .get(optionalProtect, getCart)
  .post(optionalProtect, addToCart)
  .delete(optionalProtect, clearCart);

router.route('/:productId')
  .put(optionalProtect, updateCartItem)
  .delete(optionalProtect, removeFromCart);

module.exports = router;
