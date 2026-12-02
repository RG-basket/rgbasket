export const VEG_GUARANTEE_BANNER = 'https://res.cloudinary.com/dwdgkzlma/image/upload/v1795626614/rgbasket-banners/veg_quality_guarantee.jpg';
export const NONVEG_GUARANTEE_BANNER = 'https://res.cloudinary.com/dwdgkzlma/image/upload/v1795626614/rgbasket-banners/nonveg_quality_guarantee.jpg';

const NON_VEG_KEYWORDS = [
  'poultry', 'mutton', 'fish', 'seafood', 'meat', 'chicken',
  'egg', 'prawn', 'goat', 'lamb', 'pork', 'beef', 'duck', 'turkey', 'crab'
];

export function isNonVegProduct(product) {
  if (!product) return false;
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

export function getGuaranteeBanner(product) {
  return isNonVegProduct(product) ? NONVEG_GUARANTEE_BANNER : VEG_GUARANTEE_BANNER;
}

/**
 * Returns the product images array with the guarantee banner as the last swipe slide (like Blinkit)
 * without duplicating if already present.
 */
export function getProductImagesWithGuarantee(product) {
  if (!product) return [];
  const base = (Array.isArray(product.images) && product.images.length > 0)
    ? product.images.filter(Boolean)
    : (typeof product.image === 'string' && product.image ? [product.image] : (Array.isArray(product.image) ? product.image.filter(Boolean) : []));

  if (base.length === 0) return [];

  const guaranteeBanner = getGuaranteeBanner(product);
  const clean = base.filter(url => typeof url === 'string' && !url.includes('quality_guarantee'));

  return [...clean, guaranteeBanner];
}
