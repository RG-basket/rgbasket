const mongoose = require('mongoose');

const homeLayoutSectionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  subtitle: {
    type: String,
    default: '',
    trim: true
  },
  type: {
    type: String,
    enum: ['product_carousel', 'static_component', 'banner_carousel'],
    default: 'product_carousel'
  },
  // If static_component (pre-built blocks):
  componentKey: {
    type: String,
    default: '' // 'MainBanner' | 'ShareApp' | 'TwentyRupeeStore' | 'NewArrivals' | 'BestSeller' | 'RecentViewed' | 'CustomerReviews' | 'ServiceableBanner'
  },
  // If product_carousel (dynamic filter):
  filterType: {
    type: String,
    enum: ['category', 'max_price', 'bestseller', 'new_arrivals', 'manual'],
    default: 'category'
  },
  category: {
    type: String,
    default: '' // Category slug or name
  },
  maxPrice: {
    type: Number,
    default: 0
  },
  productIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  // Visual styling:
  bgGradient: {
    type: String,
    default: 'from-emerald-50 to-yellow-50'
  },
  accentColor: {
    type: String,
    default: '#10B981'
  },
  badgeText: {
    type: String,
    default: ''
  },
  viewAllLink: {
    type: String,
    default: ''
  },
  order: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('HomeLayout', homeLayoutSectionSchema);
