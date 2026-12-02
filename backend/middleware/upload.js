const multer = require('multer');
const { storage, notificationBannerStorage } = require('../services/cloudinary');

// File filter for images only
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage, // Now using Cloudinary storage
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 5 // Maximum 5 files
  }
});

const uploadBanner = multer({
  storage: notificationBannerStorage || storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1
  }
});

// Middleware for handling multiple images
const uploadProductImages = upload.array('images', 5);
const uploadBannerImage = uploadBanner.single('image');
const uploadMultipleBanners = upload.array('images', 10);

module.exports = { uploadProductImages, uploadBannerImage, uploadMultipleBanners };