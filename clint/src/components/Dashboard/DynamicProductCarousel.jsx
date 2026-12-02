import React, { useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../Products/ProductCard.jsx';
import { useAppContext } from '../../context/AppContext.jsx';

const MemoizedProductCard = React.memo(ProductCard);

const DynamicProductCarousel = ({ section }) => {
  const { products } = useAppContext();
  const scrollContainerRef = useRef(null);

  // Filter products based on the section's configuration
  const displayProducts = useMemo(() => {
    if (!products || !Array.isArray(products) || products.length === 0) return [];

    const activeInStock = products.filter(
      (p) => p.active !== false && p.inStock && p.stock > 0
    );

    const filterType = section?.filterType || 'category';

    if (filterType === 'category') {
      const targetCategory = section?.category?.toLowerCase()?.trim();
      if (!targetCategory) return activeInStock.slice(0, 14);

      return activeInStock.filter((p) => {
        const cat = p.category?.toLowerCase()?.trim();
        const catSlug = cat?.replace(/\s+/g, '-');
        if (cat === targetCategory || catSlug === targetCategory) return true;

        if (Array.isArray(p.categories) && p.categories.length > 0) {
          return p.categories.some((c) => {
            const cLower = c?.toLowerCase()?.trim();
            const cSlug = cLower?.replace(/\s+/g, '-');
            return cLower === targetCategory || cSlug === targetCategory;
          });
        }
        return false;
      }).slice(0, 16);
    }

    if (filterType === 'max_price') {
      const maxPrice = Number(section?.maxPrice) || 999;
      return activeInStock.filter((p) => {
        const minPrice = Math.min(...(p.weights || []).map((w) => w.offerPrice || w.price || 999));
        return minPrice <= maxPrice;
      }).sort((a, b) => {
        const pA = Math.min(...(a.weights || []).map((w) => w.offerPrice || w.price || 999));
        const pB = Math.min(...(b.weights || []).map((w) => w.offerPrice || w.price || 999));
        return pA - pB;
      }).slice(0, 16);
    }

    if (filterType === 'bestseller') {
      return [...activeInStock]
        .sort((a, b) => (b.meta?.purchases || 0) - (a.meta?.purchases || 0))
        .slice(0, 14);
    }

    if (filterType === 'new_arrivals') {
      return [...activeInStock]
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 14);
    }

    if (filterType === 'manual') {
      const targetIds = Array.isArray(section?.productIds)
        ? section.productIds.map((id) => (typeof id === 'object' ? id._id : id))
        : [];
      if (targetIds.length === 0) return [];
      return activeInStock.filter((p) => targetIds.includes(p._id));
    }

    return activeInStock.slice(0, 14);
  }, [products, section]);

  // Don't render empty carousels
  if (!displayProducts || displayProducts.length === 0) {
    return null;
  }

  // Determine background class or custom hex style
  const isCustomHex = section?.bgGradient?.startsWith('#');
  const gradientClass = !isCustomHex
    ? (section?.bgGradient?.startsWith('bg-') ? section.bgGradient : `bg-gradient-to-r ${section?.bgGradient || 'from-emerald-50 to-yellow-50'}`)
    : '';

  return (
    <div className="my-8 px-4">
      <div
        style={isCustomHex ? { backgroundColor: section.bgGradient } : undefined}
        className={`${gradientClass} rounded-2xl shadow-sm border border-emerald-100/50 overflow-hidden transition-all duration-300`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-1">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl md:text-2xl font-black text-gray-800 tracking-tight">
                {section.title}
              </h2>
              {section.badgeText && (
                <span
                  style={{ backgroundColor: section.accentColor || '#10B981' }}
                  className="text-[10px] sm:text-xs font-black text-white px-2 py-0.5 rounded-full uppercase tracking-wider shadow-xs"
                >
                  {section.badgeText}
                </span>
              )}
            </div>
            {section.subtitle && (
              <p className="text-xs text-gray-500 font-medium mt-1">
                {section.subtitle}
              </p>
            )}
          </div>

          {section.viewAllLink && (
            <Link
              to={section.viewAllLink}
              className="text-xs md:text-sm font-bold text-emerald-700 hover:text-emerald-800 hover:underline transition-all shrink-0 ml-4"
            >
              View All →
            </Link>
          )}
        </div>

        {/* Horizontal Scrollable Product Row */}
        <div
          ref={scrollContainerRef}
          className="flex overflow-x-auto px-3.5 sm:px-5 pb-4 sm:pb-6 pt-3 gap-2.5 sm:gap-5 hide-scrollbar scroll-smooth"
        >
          {displayProducts.map((product) => (
            <MemoizedProductCard
              key={product._id}
              product={product}
              hideIfUnavailable={false}
              className="flex-none w-32 sm:w-44 shrink-0 shadow-xs hover:shadow-md transition-shadow duration-200 rounded-2xl bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default React.memo(DynamicProductCarousel);
