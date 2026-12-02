const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const { uploadProductImages } = require('../middleware/upload');
const { authenticateAdmin } = require('../middleware/auth');
const { cache, clearCache, cacheKeys } = require("../services/redis");

const VEG_GUARANTEE_BANNER = 'https://res.cloudinary.com/dwdgkzlma/image/upload/v1795626614/rgbasket-banners/veg_quality_guarantee.jpg';
const NONVEG_GUARANTEE_BANNER = 'https://res.cloudinary.com/dwdgkzlma/image/upload/v1795626614/rgbasket-banners/nonveg_quality_guarantee.jpg';

const NON_VEG_KEYWORDS = [
  'poultry', 'mutton', 'fish', 'seafood', 'meat', 'chicken',
  'egg', 'prawn', 'goat', 'lamb', 'pork', 'beef', 'duck', 'turkey', 'crab'
];

function getGuaranteeBannerUrl(category = '', categories = [], name = '') {
  const catStr = (category || '').toLowerCase();
  const nameStr = (name || '').toLowerCase();
  const allCats = Array.isArray(categories) ? categories.map(c => (c || '').toLowerCase()) : [];
  const isNonVeg = NON_VEG_KEYWORDS.some(kw => catStr.includes(kw) || nameStr.includes(kw) || allCats.some(c => c.includes(kw)));
  return isNonVeg ? NONVEG_GUARANTEE_BANNER : VEG_GUARANTEE_BANNER;
}

// GET all products with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const {
      category,
      search,
      inStock,
      featured,
      page = 1,
      limit = 50000,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build query
    const andConditions = [{ active: true }];

    if (category) {
      const catRegex = new RegExp(category, 'i');
      andConditions.push({
        $or: [
          { category: catRegex },
          { categories: catRegex }
        ]
      });
    }

    if (search) {
      andConditions.push({ $text: { $search: search } });
    }

    if (inStock !== undefined) {
      andConditions.push({ inStock: inStock === 'true' });
    }

    if (featured !== undefined) {
      andConditions.push({ featured: featured === 'true' });
    }

    const query = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

    // Pagination & sort options (pinned products appear at top by default)
    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { isPinned: -1, [sortBy]: sortOrder === 'desc' ? -1 : 1 }
    };

    // Execute query
    const products = await Product.find(query)
      .sort(options.sort)
      .limit(options.limit * 1)
      .skip((options.page - 1) * options.limit);

    const total = await Product.countDocuments(query);

    res.json({
      success: true,
      products,
      pagination: {
        page: options.page,
        limit: options.limit,
        total,
        pages: Math.ceil(total / options.limit)
      }
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching products'
    });
  }
});

// GET single product by ID
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Increment view count
    product.meta.views += 1;
    await product.save();

    res.json({
      success: true,
      product
    });
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching product'
    });
  }
});

// GET products by category
router.get('/category/:category', async (req, res) => {
  try {
    const { category } = req.params;
    const { page = 1, limit = 50000 } = req.query;

    const categoryRegex = new RegExp(category, 'i');
    const query = {
      $or: [
        { category: categoryRegex },
        { categories: categoryRegex }
      ],
      active: true
    };

    const products = await Product.find(query)
      .sort({ isPinned: -1, inStock: -1, createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Product.countDocuments(query);

    res.json({
      success: true,
      products,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching category products:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching category products'
    });
  }
});

// Helper to cleanly parse and unwrap description array (prevents nested JSON stringification)
function parseAndCleanDescription(raw) {
  if (!raw) return [];
  let cur = raw;
  for (let i = 0; i < 5; i++) {
    if (typeof cur === 'string') {
      try { cur = JSON.parse(cur); continue; } catch (e) { break; }
    }
    if (Array.isArray(cur) && cur.length === 1 && typeof cur[0] === 'string' && cur[0].trim().startsWith('[')) {
      try { cur = JSON.parse(cur[0]); continue; } catch (e) { break; }
    }
    break;
  }
  if (Array.isArray(cur)) {
    return cur.map(s => String(s).trim()).filter(s => s && s !== '[]' && s !== '.');
  }
  return cur ? [String(cur).trim()] : [];
}

// CREATE product (Admin only) - UPDATED FOR CLOUDINARY
router.post('/', authenticateAdmin, uploadProductImages, async (req, res) => {
  try {
    const productData = req.body;

    // Parse weights if sent as string
    if (typeof productData.weights === 'string') {
      productData.weights = JSON.parse(productData.weights);
    }

    // Parse customizationCharges if sent as string
    if (typeof productData.customizationCharges === 'string') {
      productData.customizationCharges = JSON.parse(productData.customizationCharges);
    }

    // Parse and normalize description
    if (productData.description !== undefined) {
      productData.description = parseAndCleanDescription(productData.description);
    }

    // Normalize isFullCoverImage boolean flag
    if (productData.isFullCoverImage !== undefined) {
      productData.isFullCoverImage = productData.isFullCoverImage === true || productData.isFullCoverImage === 'true';
    }

    // Normalize isPinned boolean flag
    if (productData.isPinned !== undefined) {
      productData.isPinned = productData.isPinned === true || productData.isPinned === 'true';
    }

    // Normalize special request fields
    if (productData.isSpecialRequest !== undefined) {
      productData.isSpecialRequest = productData.isSpecialRequest === true || productData.isSpecialRequest === 'true';
    }
    if (productData.isWholeFishOnly !== undefined) {
      productData.isWholeFishOnly = productData.isWholeFishOnly === true || productData.isWholeFishOnly === 'true';
    }
    if (productData.approxPriceMin !== undefined) {
      productData.approxPriceMin = Number(productData.approxPriceMin) || 0;
    }
    if (productData.approxPriceMax !== undefined) {
      productData.approxPriceMax = Number(productData.approxPriceMax) || 0;
    }
    if (productData.approxPriceUnit !== undefined) {
      productData.approxPriceUnit = String(productData.approxPriceUnit).trim() || 'kg';
    }
    if (productData.specialRequestBlackoutDays !== undefined) {
      if (typeof productData.specialRequestBlackoutDays === 'string') {
        try {
          productData.specialRequestBlackoutDays = JSON.parse(productData.specialRequestBlackoutDays);
        } catch (e) {
          productData.specialRequestBlackoutDays = productData.specialRequestBlackoutDays.split(',').map(s => s.trim()).filter(Boolean);
        }
      }
      if (!Array.isArray(productData.specialRequestBlackoutDays)) {
        productData.specialRequestBlackoutDays = [];
      }
    }

    // Parse categories if sent as JSON string or comma-separated
    if (productData.categories !== undefined) {
      if (typeof productData.categories === 'string') {
        try {
          productData.categories = JSON.parse(productData.categories);
        } catch (e) {
          productData.categories = productData.categories.split(',').map(s => s.trim()).filter(Boolean);
        }
      }
      if (Array.isArray(productData.categories)) {
        productData.categories = productData.categories.map(s => String(s).trim()).filter(Boolean);
        if (productData.categories.length > 0 && (!productData.category || !productData.categories.includes(productData.category))) {
          productData.category = productData.categories[0];
        }
      }
    } else if (productData.category) {
      productData.categories = [String(productData.category).trim()];
    }

    // Handle images with ordering support
    let imagesOrder = null;
    if (productData.imagesOrder) {
      try {
        imagesOrder = typeof productData.imagesOrder === 'string' ? JSON.parse(productData.imagesOrder) : productData.imagesOrder;
      } catch (e) {
        imagesOrder = null;
      }
    }

    if (Array.isArray(imagesOrder) && imagesOrder.length > 0) {
      let fileIdx = 0;
      const finalImages = [];
      for (const item of imagesOrder) {
        if (item && item.type === 'existing' && item.url) {
          finalImages.push(item.url);
        } else if (item && (item.type === 'file' || item.type === 'new') && req.files && req.files[fileIdx]) {
          finalImages.push(req.files[fileIdx].path);
          fileIdx++;
        }
      }
      while (req.files && fileIdx < req.files.length) {
        finalImages.push(req.files[fileIdx].path);
        fileIdx++;
      }
      if (finalImages.length > 0) {
        productData.images = finalImages;
      }
    } else if (req.files && req.files.length > 0) {
      productData.images = req.files.map(file => file.path); // Cloudinary URL
    }

    // Ensure guarantee vector banner is attached as the last image without duplicating
    if (Array.isArray(productData.images) && productData.images.length > 0) {
      const cleanImgs = productData.images.filter(img => typeof img === 'string' && !img.includes('quality_guarantee'));
      const banner = getGuaranteeBannerUrl(productData.category, productData.categories, productData.name);
      productData.images = [...cleanImgs, banner];
    }

    const product = new Product(productData);
    await product.save();

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product
    });
  } catch (error) {
    console.error('Error creating product:', error);

    res.status(400).json({
      success: false,
      message: error.message || 'Error creating product'
    });
  }
});

// UPDATE product (Admin only) - UPDATED FOR CLOUDINARY & ORDERING
router.put('/:id', authenticateAdmin, uploadProductImages, async (req, res) => {
  try {
    const productData = req.body;

    // Parse weights if sent as string
    if (typeof productData.weights === 'string') {
      productData.weights = JSON.parse(productData.weights);
    }

    // Parse customizationCharges if sent as string
    if (typeof productData.customizationCharges === 'string') {
      productData.customizationCharges = JSON.parse(productData.customizationCharges);
    }

    // Parse and normalize description
    if (productData.description !== undefined) {
      productData.description = parseAndCleanDescription(productData.description);
    }

    // Normalize isFullCoverImage boolean flag
    if (productData.isFullCoverImage !== undefined) {
      productData.isFullCoverImage = productData.isFullCoverImage === true || productData.isFullCoverImage === 'true';
    }

    // Normalize isPinned boolean flag
    if (productData.isPinned !== undefined) {
      productData.isPinned = productData.isPinned === true || productData.isPinned === 'true';
    }

    // Normalize special request fields
    if (productData.isSpecialRequest !== undefined) {
      productData.isSpecialRequest = productData.isSpecialRequest === true || productData.isSpecialRequest === 'true';
    }
    if (productData.isWholeFishOnly !== undefined) {
      productData.isWholeFishOnly = productData.isWholeFishOnly === true || productData.isWholeFishOnly === 'true';
    }
    if (productData.approxPriceMin !== undefined) {
      productData.approxPriceMin = Number(productData.approxPriceMin) || 0;
    }
    if (productData.approxPriceMax !== undefined) {
      productData.approxPriceMax = Number(productData.approxPriceMax) || 0;
    }
    if (productData.approxPriceUnit !== undefined) {
      productData.approxPriceUnit = String(productData.approxPriceUnit).trim() || 'kg';
    }
    if (productData.specialRequestBlackoutDays !== undefined) {
      if (typeof productData.specialRequestBlackoutDays === 'string') {
        try {
          productData.specialRequestBlackoutDays = JSON.parse(productData.specialRequestBlackoutDays);
        } catch (e) {
          productData.specialRequestBlackoutDays = productData.specialRequestBlackoutDays.split(',').map(s => s.trim()).filter(Boolean);
        }
      }
      if (!Array.isArray(productData.specialRequestBlackoutDays)) {
        productData.specialRequestBlackoutDays = [];
      }
    }

    // Parse categories if sent as JSON string or comma-separated
    if (productData.categories !== undefined) {
      if (typeof productData.categories === 'string') {
        try {
          productData.categories = JSON.parse(productData.categories);
        } catch (e) {
          productData.categories = productData.categories.split(',').map(s => s.trim()).filter(Boolean);
        }
      }
      if (Array.isArray(productData.categories)) {
        productData.categories = productData.categories.map(s => String(s).trim()).filter(Boolean);
        if (productData.categories.length > 0 && (!productData.category || !productData.categories.includes(productData.category))) {
          productData.category = productData.categories[0];
        }
      }
    } else if (productData.category) {
      productData.categories = [String(productData.category).trim()];
    }

    const oldProduct = await Product.findById(req.params.id);
    if (!oldProduct) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Handle images with ordering support
    let imagesOrder = null;
    if (productData.imagesOrder) {
      try {
        imagesOrder = typeof productData.imagesOrder === 'string' ? JSON.parse(productData.imagesOrder) : productData.imagesOrder;
      } catch (e) {
        imagesOrder = null;
      }
    }

    if (Array.isArray(imagesOrder) && imagesOrder.length > 0) {
      let fileIdx = 0;
      const finalImages = [];
      for (const item of imagesOrder) {
        if (item && item.type === 'existing' && item.url) {
          finalImages.push(item.url);
        } else if (item && (item.type === 'file' || item.type === 'new') && req.files && req.files[fileIdx]) {
          finalImages.push(req.files[fileIdx].path);
          fileIdx++;
        }
      }
      while (req.files && fileIdx < req.files.length) {
        finalImages.push(req.files[fileIdx].path);
        fileIdx++;
      }
      productData.images = finalImages;

      // Delete only old images that were removed by the admin
      if (oldProduct.images && oldProduct.images.length > 0) {
        const removedImages = oldProduct.images.filter(oldUrl => !finalImages.includes(oldUrl));
        if (removedImages.length > 0) {
          const { deleteFromCloudinary } = require('../services/cloudinary');
          for (const imageUrl of removedImages) {
            try {
              await deleteFromCloudinary(imageUrl);
            } catch (deleteError) {
              console.error('Error deleting removed image from Cloudinary:', deleteError);
            }
          }
        }
      }
    } else if (req.files && req.files.length > 0) {
      productData.images = req.files.map(file => file.path); // Cloudinary URLs

      // Delete old images from Cloudinary if completely replaced
      if (oldProduct && oldProduct.images && oldProduct.images.length > 0) {
        const { deleteFromCloudinary } = require('../services/cloudinary');
        for (const imageUrl of oldProduct.images) {
          try {
            await deleteFromCloudinary(imageUrl);
          } catch (deleteError) {
            console.error('Error deleting old image from Cloudinary:', deleteError);
          }
        }
      }
    }

    // Ensure guarantee vector banner is attached as the last image without duplicating
    if (Array.isArray(productData.images) && productData.images.length > 0) {
      const cleanImgs = productData.images.filter(img => typeof img === 'string' && !img.includes('quality_guarantee'));
      const banner = getGuaranteeBannerUrl(
        productData.category || oldProduct.category,
        productData.categories || oldProduct.categories,
        productData.name || oldProduct.name
      );
      productData.images = [...cleanImgs, banner];
    }

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      productData,
      { new: true, runValidators: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      message: 'Product updated successfully',
      product
    });
  } catch (error) {
    console.error('Error updating product:', error);

    res.status(400).json({
      success: false,
      message: error.message || 'Error updating product'
    });
  }
});

// DELETE product (Admin only) - UPDATED FOR CLOUDINARY
router.delete('/:id', authenticateAdmin, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Delete associated images from Cloudinary
    if (product.images && product.images.length > 0) {
      const { deleteFromCloudinary } = require('../services/cloudinary');
      for (const imageUrl of product.images) {
        try {
          await deleteFromCloudinary(imageUrl);
        } catch (deleteError) {
          console.error('Error deleting image from Cloudinary:', deleteError);
        }
      }
    }

    await Product.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting product'
    });
  }
});

// BULK operations (Admin only)
router.patch('/bulk/update', authenticateAdmin, async (req, res) => {
  try {
    const { productIds, updateData } = req.body;

    if (!productIds || !Array.isArray(productIds)) {
      return res.status(400).json({
        success: false,
        message: 'Product IDs array is required'
      });
    }

    const result = await Product.updateMany(
      { _id: { $in: productIds } },
      { $set: updateData }
    );

    res.json({
      success: true,
      message: `Updated ${result.modifiedCount} products`,
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    console.error('Error in bulk update:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Error in bulk update'
    });
  }
});

// TOGGLE PIN status (Admin only - supports PATCH and PUT)
const toggleProductPin = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    if (req.body.isPinned !== undefined) {
      product.isPinned = req.body.isPinned === true || req.body.isPinned === 'true';
    } else {
      product.isPinned = !product.isPinned;
    }

    await product.save();

    res.json({
      success: true,
      message: `Product ${product.isPinned ? 'pinned' : 'unpinned'} successfully`,
      product
    });
  } catch (error) {
    console.error('Error toggling pin:', error);
    res.status(500).json({
      success: false,
      message: 'Error toggling pin status'
    });
  }
};
router.patch('/:id/pin', authenticateAdmin, toggleProductPin);
router.put('/:id/pin', authenticateAdmin, toggleProductPin);

// GET categories list
router.get('/data/categories', cache(3600), async (req, res) => {
  try {
    const cats1 = await Product.distinct('category', { active: true });
    const cats2 = await Product.distinct('categories', { active: true });
    const categories = Array.from(new Set([...cats1, ...cats2].filter(Boolean))).sort();
    res.json({
      success: true,
      categories
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching categories'
    });
  }
});

module.exports = router;