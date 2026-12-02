require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Product = require('../models/Product');

const VEG_IMAGE_URL = 'https://res.cloudinary.com/dwdgkzlma/image/upload/v1795626614/rgbasket-banners/veg_quality_guarantee.jpg';
const NONVEG_IMAGE_URL = 'https://res.cloudinary.com/dwdgkzlma/image/upload/v1795626614/rgbasket-banners/nonveg_quality_guarantee.jpg';

const NON_VEG_KEYWORDS = [
  'poultry', 'mutton', 'fish', 'seafood', 'meat', 'chicken',
  'egg', 'prawn', 'goat', 'lamb', 'pork', 'beef', 'duck', 'turkey', 'crab'
];

function isNonVegProduct(product) {
  const categoryStr = (product.category || '').toLowerCase();
  if (NON_VEG_KEYWORDS.some(kw => categoryStr.includes(kw))) return true;

  if (Array.isArray(product.categories)) {
    for (const cat of product.categories) {
      const lower = (cat || '').toLowerCase();
      if (NON_VEG_KEYWORDS.some(kw => lower.includes(kw))) return true;
    }
  }

  const nameStr = (product.name || '').toLowerCase();
  if (NON_VEG_KEYWORDS.some(kw => nameStr.includes(kw))) return true;

  return false;
}

async function run() {
  try {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MONGODB_URI not found in environment');
    }

    console.log('Connecting to MongoDB...');
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB');

    const products = await Product.find();
    console.log(`Found ${products.length} products to process.`);

    let vegCount = 0;
    let nonVegCount = 0;
    let updatedCount = 0;

    for (const prod of products) {
      const isNonVeg = isNonVegProduct(prod);
      const targetGuaranteeUrl = isNonVeg ? NONVEG_IMAGE_URL : VEG_IMAGE_URL;

      if (isNonVeg) {
        nonVegCount++;
      } else {
        vegCount++;
      }

      // Existing images or fallback from image string
      const existing = (Array.isArray(prod.images) && prod.images.length > 0)
        ? prod.images.filter(Boolean)
        : (prod.image ? [prod.image] : []);

      // Filter out any previous guarantee banner so we don't duplicate or have wrong type
      const cleanOriginalImages = existing.filter(img => 
        !img.includes('veg_quality_guarantee') && 
        !img.includes('nonveg_quality_guarantee')
      );

      // Append target guarantee URL as the last swipe image
      const newImages = [...cleanOriginalImages, targetGuaranteeUrl];

      // Check if update is needed
      const isAlreadyMatching = existing.length === newImages.length && 
        existing[existing.length - 1] === targetGuaranteeUrl;

      if (!isAlreadyMatching) {
        const primaryImage = (!prod.image || prod.image.includes('quality_guarantee'))
          ? (cleanOriginalImages[0] || targetGuaranteeUrl)
          : prod.image;

        await Product.updateOne(
          { _id: prod._id },
          { $set: { images: newImages, image: primaryImage } }
        );
        updatedCount++;
        console.log(`Updated [${isNonVeg ? 'NON-VEG' : 'VEG'}]: "${prod.name}" (${prod.category}) -> ${newImages.length} images`);
      }
    }

    console.log('\n=======================================');
    console.log('🎉 Bulk Image Append Completed!');
    console.log(`Total Products: ${products.length}`);
    console.log(`Veg Products: ${vegCount}`);
    console.log(`Non-Veg Products: ${nonVegCount}`);
    console.log(`Updated: ${updatedCount}`);
    console.log('=======================================\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error updating product images:', error);
    process.exit(1);
  }
}

run();
