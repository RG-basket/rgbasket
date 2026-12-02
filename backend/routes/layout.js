const express = require('express');
const router = express.Router();
const HomeLayout = require('../models/HomeLayout');
const { authenticateAdmin } = require('../middleware/auth');

// Default layout matching RG Basket's current home page structure
const DEFAULT_LAYOUT = [
  { title: 'Hero Banners', type: 'static_component', componentKey: 'MainBanner', order: 1, isActive: true },
  { title: 'Share & Earn Banner', type: 'static_component', componentKey: 'ShareApp', order: 2, isActive: true },
  { title: '₹20 Store (Budget Picks)', type: 'static_component', componentKey: 'TwentyRupeeStore', order: 3, isActive: true },
  { title: 'New Arrivals', type: 'static_component', componentKey: 'NewArrivals', order: 4, isActive: true },
  { title: 'Best Sellers', type: 'static_component', componentKey: 'BestSeller', order: 5, isActive: true },
  { title: 'Recently Viewed', type: 'static_component', componentKey: 'RecentViewed', order: 6, isActive: true },
  { title: 'Customer Reviews', type: 'static_component', componentKey: 'CustomerReviews', order: 7, isActive: true },
  { title: 'Serviceable Areas Banner', type: 'static_component', componentKey: 'ServiceableBanner', order: 8, isActive: true }
];

/**
 * 1. Public API: Fetch live active layout for Home Page
 * GET /api/layout/home
 */
router.get('/home', async (req, res) => {
  try {
    const count = await HomeLayout.countDocuments();
    
    // Auto-seed default layout on first run so the site is never blank
    if (count === 0) {
      await HomeLayout.insertMany(DEFAULT_LAYOUT);
    }

    const sections = await HomeLayout.find({ isActive: true })
      .sort({ order: 1 })
      .populate('productIds', 'name price offerPrice weights images image inStock stock active category');

    res.json({
      success: true,
      sections
    });
  } catch (error) {
    console.error('Error fetching home layout:', error);
    // Graceful fallback to default layout in memory
    res.json({
      success: true,
      sections: DEFAULT_LAYOUT,
      isFallback: true
    });
  }
});

/**
 * 2. Admin API: Fetch all layout sections (including inactive)
 * GET /api/layout/admin/all
 */
router.get('/admin/all', authenticateAdmin, async (req, res) => {
  try {
    const count = await HomeLayout.countDocuments();
    if (count === 0) {
      await HomeLayout.insertMany(DEFAULT_LAYOUT);
    }

    const sections = await HomeLayout.find()
      .sort({ order: 1 })
      .populate('productIds', 'name price offerPrice weights images image');

    res.json({
      success: true,
      sections
    });
  } catch (error) {
    console.error('Admin layout fetch error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch layout sections' });
  }
});

/**
 * 3. Admin API: Create a new custom section or carousel
 * POST /api/layout/admin/section
 */
router.post('/admin/section', authenticateAdmin, async (req, res) => {
  try {
    const {
      title,
      subtitle,
      type,
      componentKey,
      filterType,
      category,
      maxPrice,
      productIds,
      bgGradient,
      accentColor,
      badgeText,
      viewAllLink
    } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Section title is required' });
    }

    // Determine highest order to append at bottom
    const lastSection = await HomeLayout.findOne().sort({ order: -1 });
    const nextOrder = (lastSection?.order || 0) + 1;

    const newSection = new HomeLayout({
      title,
      subtitle: subtitle || '',
      type: type || 'product_carousel',
      componentKey: componentKey || '',
      filterType: filterType || 'category',
      category: category || '',
      maxPrice: Number(maxPrice) || 0,
      productIds: Array.isArray(productIds) ? productIds : [],
      bgGradient: bgGradient || 'from-emerald-50 to-yellow-50',
      accentColor: accentColor || '#10B981',
      badgeText: badgeText || '',
      viewAllLink: viewAllLink || '',
      order: nextOrder,
      isActive: true
    });

    await newSection.save();

    res.status(201).json({
      success: true,
      message: 'Layout section created successfully',
      section: newSection
    });
  } catch (error) {
    console.error('Error creating layout section:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create section' });
  }
});

/**
 * 4. Admin API: Update a section
 * PUT /api/layout/admin/section/:id
 */
router.put('/admin/section/:id', authenticateAdmin, async (req, res) => {
  try {
    const section = await HomeLayout.findById(req.params.id);
    if (!section) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }

    const updatableFields = [
      'title', 'subtitle', 'type', 'componentKey', 'filterType',
      'category', 'maxPrice', 'productIds', 'bgGradient', 'accentColor',
      'badgeText', 'viewAllLink', 'isActive'
    ];

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        section[field] = req.body[field];
      }
    });

    await section.save();

    res.json({
      success: true,
      message: 'Section updated successfully',
      section
    });
  } catch (error) {
    console.error('Error updating section:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update section' });
  }
});

/**
 * 5. Admin API: Reorder and/or batch-update visibility of sections
 * PUT /api/layout/admin/reorder
 * Body: { sectionIds: ["id1", "id2", ...] } OR { sections: [{ _id, order, isActive }, ...] }
 */
router.put('/admin/reorder', authenticateAdmin, async (req, res) => {
  try {
    const { sectionIds, sections } = req.body;
    let bulkOps = [];

    if (Array.isArray(sections) && sections.length > 0) {
      bulkOps = sections.map((sec, index) => ({
        updateOne: {
          filter: { _id: sec._id },
          update: {
            $set: {
              order: sec.order !== undefined ? sec.order : index + 1,
              ...(sec.isActive !== undefined ? { isActive: Boolean(sec.isActive) } : {})
            }
          }
        }
      }));
    } else if (Array.isArray(sectionIds) && sectionIds.length > 0) {
      bulkOps = sectionIds.map((id, index) => ({
        updateOne: {
          filter: { _id: id },
          update: { $set: { order: index + 1 } }
        }
      }));
    } else {
      return res.status(400).json({ success: false, message: 'sections or sectionIds array is required' });
    }

    await HomeLayout.bulkWrite(bulkOps);

    const updatedSections = await HomeLayout.find().sort({ order: 1 });

    res.json({
      success: true,
      message: 'Layout saved successfully',
      sections: updatedSections
    });
  } catch (error) {
    console.error('Error reordering layout:', error);
    res.status(500).json({ success: false, message: 'Failed to save layout changes' });
  }
});

/**
 * 6. Admin API: Toggle active status
 * PATCH /api/layout/admin/section/:id/toggle
 */
router.patch('/admin/section/:id/toggle', authenticateAdmin, async (req, res) => {
  try {
    const section = await HomeLayout.findById(req.params.id);
    if (!section) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }

    section.isActive = !section.isActive;
    await section.save();

    res.json({
      success: true,
      message: `Section ${section.isActive ? 'activated' : 'deactivated'}`,
      section
    });
  } catch (error) {
    console.error('Error toggling section:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle section' });
  }
});

/**
 * 7. Admin API: Delete a custom section
 * DELETE /api/layout/admin/section/:id
 */
router.delete('/admin/section/:id', authenticateAdmin, async (req, res) => {
  try {
    const section = await HomeLayout.findById(req.params.id);
    if (!section) {
      return res.status(404).json({ success: false, message: 'Section not found' });
    }

    if (section.type === 'banner_carousel') {
      const Banner = require('../models/Banner');
      await Banner.deleteMany({ sectionKey: String(section._id) });
    }

    await HomeLayout.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Section deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting section:', error);
    res.status(500).json({ success: false, message: 'Failed to delete section' });
  }
});

/**
 * 8. Admin API: Reset layout to default
 * POST /api/layout/admin/reset-default
 */
router.post('/admin/reset-default', authenticateAdmin, async (req, res) => {
  try {
    await HomeLayout.deleteMany({});
    await HomeLayout.insertMany(DEFAULT_LAYOUT);

    const sections = await HomeLayout.find().sort({ order: 1 });

    res.json({
      success: true,
      message: 'Layout reset to default successfully',
      sections
    });
  } catch (error) {
    console.error('Error resetting layout:', error);
    res.status(500).json({ success: false, message: 'Failed to reset layout' });
  }
});

module.exports = router;
