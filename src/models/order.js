const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'الطلب يجب أن ينتمي لمستخدم']
    },
    cartItems: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
          required: true
        },
        variantId: {
          type: mongoose.Schema.Types.ObjectId
        },
        quantity: {
          type: Number,
          default: 1
        },
        Price: {
          type: Number,
          required: true
        }
      }
    ],
    shippingAddress: {
      street: String,
      city: String,
      phone: String,
      building: String,
      postalCode: String
    },
    paymentMethodType: {
      type: String,
      enum: ['paypal', 'cash' , "paymob"],
      default: 'cash'
    },
    totalprice: {
      type: Number,
      required: true
    },
    isPaid: {
      type: Boolean,
      default: false
    },
    paidAt: {
      type: Date
    },
    paymentResult: {
      id: String,
      status: String,
      referenceNumber: String
    },
    isDelivered: {
      type: Boolean,
      default: false
    },
    deliveredAt: {
      type: Date
    },
    status: {
      type: String,
      enum: ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
      default: 'Pending'
    }
  },
  { timestamps: true }
);
const Order = mongoose.model('Order', orderSchema);
module.exports = Order