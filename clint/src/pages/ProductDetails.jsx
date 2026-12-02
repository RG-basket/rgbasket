import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { assets } from '../assets/assets';
import ProductCard from '../components/Products/ProductCard';
import toast from 'react-hot-toast';
import { ChevronDown, ChevronUp, ShoppingCart, Zap, AlertCircle, Share2, Check, Copy, Info } from 'lucide-react';
import SEO from '../components/SEO/SEO.jsx';
import { formatWeight } from '../utils/weightFormatter.js';
import SpecialRequestModal from '../components/Products/SpecialRequestModal';
import SpecialRequestDetailsModal from '../components/Products/SpecialRequestDetailsModal';
import { getEffectivePrice } from '../utils/pricingUtils.js';
import { getProductImagesWithGuarantee } from '../utils/productGuarantee.js';
import { trackViewContent } from '../utils/metaPixel.js';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      duration: 0.5
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5
    }
  }
};

const imageVariants = {
  hidden: { opacity: 0, scale: 0.8 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.5
    }
  }
};

const ProductDetails = () => {
  const { id: productId } = useParams();
  const navigate = useNavigate();
  const {
    products,
    currency,
    addToCart,
    updateCartItem,
    removeCartItem,
    cartItems,
    getProductById,
    selectedSlot,
    checkProductAvailability,
    requireAuth,
    user
  } = useAppContext();

  // State management
  const [product, setProduct] = useState(null);
  const [thumbnail, setThumbnail] = useState('');
  const [productImages, setProductImages] = useState([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedWeightIndex, setSelectedWeightIndex] = useState(0);

  // Swipe handling refs for mobile
  const touchStartXRef = useRef(0);
  const touchStartYRef = useRef(0);
  const isSwipingRef = useRef(false);

  // Helper to get numerical weight for sorting/comparison
  const getNumericalWeightValue = (w) => {
    if (!w) return 0;
    const val = parseFloat(w.weight) || 0;
    const unit = w.unit?.toLowerCase() || '';
    if (unit === 'kg' || unit === 'l') return val * 1000;
    return val;
  };

  // Create a sorted version of weights while keeping track of original index
  const weightOptions = (product?.weights || []).map((w, idx) => ({ ...w, originalIndex: idx }))
    .sort((a, b) => getNumericalWeightValue(a) - getNumericalWeightValue(b));
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(true);

  // Availability state
  const [isAvailableForSlot, setIsAvailableForSlot] = useState(true);
  const [unavailabilityReason, setUnavailabilityReason] = useState('');
  const [isSpecialRequestModalOpen, setIsSpecialRequestModalOpen] = useState(false);
  const [isSpecialRequestDetailsOpen, setIsSpecialRequestDetailsOpen] = useState(false);
  const [shareState, setShareState] = useState('idle'); // 'idle' | 'sharing' | 'copied'

  // Load product data
  useEffect(() => {
    if (products && products.length > 0) {
      const found = getProductById(productId);
      if (found) {
        setProduct(found);

        // Find smallest weight index for this product
        const options = (found.weights || []).map((w, idx) => ({ ...w, originalIndex: idx }))
          .sort((a, b) => {
            const getVal = (w) => {
              const v = parseFloat(w.weight) || 0;
              const u = w.unit?.toLowerCase() || '';
              if (u === 'kg' || u === 'l') return v * 1000;
              return v;
            };
            return getVal(a) - getVal(b);
          });

        if (options.length > 0) {
          setSelectedWeightIndex(options[0].originalIndex);
        }
      } else {
        setProduct(null);
      }
      setLoading(false);
    }
  }, [products, productId, getProductById]);

  // Meta Pixel: ViewContent (Guarded against StrictMode double-mount & duplicate rerenders)
  const lastTrackedProductIdRef = useRef(null);

  useEffect(() => {
    if (!product?._id) return;
    if (lastTrackedProductIdRef.current === product._id) return;

    lastTrackedProductIdRef.current = product._id;
    try {
      trackViewContent(product, product.weights?.[selectedWeightIndex]);
    } catch (e) {
      console.warn('[Tracking] ViewContent error:', e);
    }
  }, [product?._id]);

  // Sync category intent when viewing a product
  useEffect(() => {
    if (!product?.category) return;
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) return;
      const userObj = JSON.parse(userStr);
      const userId = userObj?.id || userObj?._id;
      if (!userId) return;

      fetch(`${import.meta.env.VITE_API_URL}/api/users/${userId}/intent`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: product.category })
      }).catch(() => { });
    } catch (err) { }
  }, [product?._id]);

  // Check availability
  useEffect(() => {
    const checkAvailability = async () => {
      if (product && selectedSlot && selectedSlot.date && selectedSlot.timeSlot) {
        const availability = await checkProductAvailability(
          product._id,
          selectedSlot.date,
          selectedSlot.timeSlot
        );
        setIsAvailableForSlot(availability.available);
        setUnavailabilityReason(availability.reason);
      } else {
        setIsAvailableForSlot(true);
        setUnavailabilityReason('');
      }
    };

    checkAvailability();
  }, [product, selectedSlot, checkProductAvailability]);

  // Load related products
  useEffect(() => {
    if (products && products.length > 0 && product) {
      const prodCategories = Array.isArray(product.categories) && product.categories.length > 0
        ? product.categories
        : (product.category ? [product.category] : []);

      const filtered = products.filter((item) => {
        if (item._id === product._id) return false;
        if (item.category && prodCategories.includes(item.category)) return true;
        if (Array.isArray(item.categories) && item.categories.some(c => prodCategories.includes(c))) return true;
        return false;
      });
      setRelatedProducts(
        filtered
          .sort((a, b) => {
            const aPinned = a.isPinned ? 1 : 0;
            const bPinned = b.isPinned ? 1 : 0;
            if (aPinned !== bPinned) return bPinned - aPinned;
            const aAvailable = (a.inStock && a.stock > 0) ? 1 : 0;
            const bAvailable = (b.inStock && b.stock > 0) ? 1 : 0;
            return bAvailable - aAvailable;
          })
          .slice(0, 5)
      );
    }
  }, [products, product]);

  // Set product images (includes Blinkit-style guarantee vector image at the end)
  useEffect(() => {
    if (product) {
      const images = getProductImagesWithGuarantee(product);
      setProductImages(images);
      setActiveImageIndex(0);
      setThumbnail(images[0] || '');
    }
  }, [product]);

  const handleTouchStart = (e) => {
    if (productImages.length <= 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
    isSwipingRef.current = false;
  };

  const handleTouchMove = (e) => {
    if (productImages.length <= 1) return;
    const deltaX = e.touches[0].clientX - touchStartXRef.current;
    const deltaY = e.touches[0].clientY - touchStartYRef.current;

    // Only swipe if horizontal movement is greater than vertical movement
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 10) {
      isSwipingRef.current = true;
    }
  };

  const handleTouchEnd = (e) => {
    if (productImages.length <= 1 || !isSwipingRef.current) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    if (Math.abs(deltaX) > 30) {
      if (deltaX < 0) {
        // Swiped left -> next image
        setActiveImageIndex(prev => {
          const next = prev < productImages.length - 1 ? prev + 1 : 0;
          setThumbnail(productImages[next]);
          return next;
        });
      } else {
        // Swiped right -> prev image
        setActiveImageIndex(prev => {
          const prevIdx = prev > 0 ? prev - 1 : productImages.length - 1;
          setThumbnail(productImages[prevIdx]);
          return prevIdx;
        });
      }
    }
    isSwipingRef.current = false;
  };

  const handlePrevImage = () => {
    if (productImages.length <= 1) return;
    setActiveImageIndex(prev => {
      const prevIdx = prev > 0 ? prev - 1 : productImages.length - 1;
      setThumbnail(productImages[prevIdx]);
      return prevIdx;
    });
  };

  const handleNextImage = () => {
    if (productImages.length <= 1) return;
    setActiveImageIndex(prev => {
      const next = prev < productImages.length - 1 ? prev + 1 : 0;
      setThumbnail(productImages[next]);
      return next;
    });
  };

  // Inject Structured Data (JSON-LD) for Google Shopping
  useEffect(() => {
    if (!product) return;

    const defaultVariant = product.weights?.[0] || {};
    const price = defaultVariant.offerPrice || defaultVariant.price || 0;
    const availability = product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';

    const structuredData = {
      "@context": "https://schema.org/",
      "@type": "Product",
      "name": product.name,
      "image": (product.images || []).map(img => img.startsWith('http') ? img : `https://rgbasket.vercel.app${img.startsWith('/') ? '' : '/'}${img}`),
      "description": Array.isArray(product.description) ? product.description.join(' ') : product.description,
      "brand": {
        "@type": "Brand",
        "name": "RG Basket"
      },
      "offers": {
        "@type": "Offer",
        "url": window.location.href,
        "priceCurrency": "INR",
        "price": price,
        "availability": availability,
        "itemCondition": "https://schema.org/NewCondition"
      }
    };

    const breadcrumbData = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "name": "Home",
          "item": "https://rgbasket.vercel.app"
        },
        {
          "@type": "ListItem",
          "position": 2,
          "name": "Products",
          "item": "https://rgbasket.vercel.app/products/all"
        },
        {
          "@type": "ListItem",
          "position": 3,
          "name": product.category,
          "item": `https://rgbasket.vercel.app/products/${product.category?.toLowerCase()?.replace(/\s+/g, '-')}`
        },
        {
          "@type": "ListItem",
          "position": 4,
          "name": product.name,
          "item": window.location.href
        }
      ]
    };

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'product-json-ld';
    script.innerHTML = JSON.stringify(structuredData);
    document.head.appendChild(script);

    const bScript = document.createElement('script');
    bScript.type = 'application/ld+json';
    bScript.id = 'breadcrumb-json-ld';
    bScript.innerHTML = JSON.stringify(breadcrumbData);
    document.head.appendChild(bScript);

    // Update Meta Tags removed - handled by SEO component

    return () => {
      const existingScript = document.getElementById('product-json-ld');
      const existingBScript = document.getElementById('breadcrumb-json-ld');
      if (existingScript) {
        document.head.removeChild(existingScript);
      }
      if (existingBScript) {
        document.head.removeChild(existingBScript);
      }
    };
  }, [product]);

  // Calculate derived values
  const selectedWeight = product?.weights?.[selectedWeightIndex] || {};
  const effectivePricing = getEffectivePrice(selectedWeight, selectedSlot?.date);
  const displayPrice = effectivePricing.price;
  const displayOfferPrice = effectivePricing.offerPrice;
  // Use weightIndex for cart key to match AppContext
  const cartKey = `${product?._id}_${selectedWeightIndex}`;
  const quantityInCart = cartItems[cartKey] || 0;

  // Check stock status for specific weight
  const isWeightInStock = selectedWeight?.inStock !== false && product?.inStock !== false;
  const weightStock = (selectedWeight?.stock && selectedWeight.stock > 0)
    ? selectedWeight.stock
    : (product?.stock !== undefined && product?.stock !== null ? product.stock : 0);
  const isStockAvailable = Boolean(isWeightInStock && weightStock > 0);

  // Overall availability
  const isAvailable = isStockAvailable && isAvailableForSlot;


  // Helper: return integer (no decimals)
  const formatPrice = (v) => {
    const n = Number(v) || 0;
    return Math.round(n);
  };

  // Handle Add to Cart
  const handleAddToCart = () => {
    if (!isAvailable) return;
    addToCart(cartKey, 1);
  };

  // Handle Buy Now
  const handleBuyNow = () => {
    if (!isAvailable) return;
    if (quantityInCart === 0) {
      addToCart(cartKey, 1);
    }
    navigate("/cart");
  };

  const handleSpecialRequest = () => {
    setIsSpecialRequestModalOpen(true);
  };

  // Share product with native share sheet (image preview on mobile)
  const handleShare = async () => {
    const shareUrl = window.location.href;
    const selectedPrice = displayOfferPrice || displayPrice;
    const shareTitle = product.name;
    const shareText = `🛒 Check out ${product.name} on RG Basket!\nStarting from ₹${Math.round(selectedPrice || 0)} — Fresh delivery to your door.`;

    setShareState('sharing');

    if (navigator.share) {
      try {
        const imageUrl = thumbnail || product.images?.[0];
        // Try sharing with the actual product image as a file
        if (imageUrl && navigator.canShare) {
          try {
            const resp = await fetch(imageUrl);
            const blob = await resp.blob();
            const ext = blob.type.includes('png') ? 'png' : 'jpg';
            const file = new File([blob], `${product.name.replace(/\s+/g, '-')}.${ext}`, { type: blob.type });
            if (navigator.canShare({ files: [file] })) {
              await navigator.share({ title: shareTitle, text: shareText, url: shareUrl, files: [file] });
              setShareState('idle');
              return;
            }
          } catch {
            // Image fetch failed — fall through to URL-only share
          }
        }
        // URL-only share (still shows link preview on most apps)
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        setShareState('idle');
      } catch (err) {
        if (err.name !== 'AbortError') {
          // User dismissed or error — copy link as last resort
          try { await navigator.clipboard.writeText(shareUrl); toast.success('Link copied!'); } catch { }
        }
        setShareState('idle');
      }
    } else {
      // Desktop fallback: copy to clipboard
      try {
        await navigator.clipboard.writeText(shareUrl);
        setShareState('copied');
        toast.success('Link copied to clipboard!');
        setTimeout(() => setShareState('idle'), 2000);
      } catch {
        toast.error('Could not copy link');
        setShareState('idle');
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center mt-16">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-green-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600">Loading product details...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center mt-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="text-6xl mb-4">😔</div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Product Not Found</h2>
          <p className="text-gray-600 mb-6">The product you're looking for doesn't exist.</p>
          <button
            onClick={() => navigate("/products")}
            className="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-colors"
          >
            Back to Products
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className="mt-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20"
    >
      <SEO
        title={product.name}
        description={Array.isArray(product.description) ? product.description.join(' ').slice(0, 160) : (product.description || '').slice(0, 160)}
        keywords={`${product.name}, ${product.category}, RG Basket, grocery Cuttack`}
        ogImage={product.images?.[0] || product.image?.[0]}
        ogType="product"
      />
      {/* Breadcrumbs */}
      <motion.div variants={itemVariants} className="mb-8">
        <p className="text-sm text-gray-500">
          <Link to="/" className="hover:text-green-600 transition-colors">Home</Link> /{" "}
          <Link to="/products" className="hover:text-green-600 transition-colors">Products</Link> /{" "}
          <Link
            to={`/products/${product.category?.toLowerCase() || 'uncategorized'}`}
            className="hover:text-green-600 transition-colors"
          >
            {product.category}
          </Link> /{" "}
          <span className="text-green-700 font-medium">
            {product.name}
          </span>
        </p>
      </motion.div>

      <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">
        {/* Image Gallery */}
        <motion.div variants={itemVariants} className="flex-1">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Thumbnail Images */}
            {productImages.length > 1 && (
              <div className="flex md:flex-col gap-2 order-2 md:order-1">
                {productImages.map((image, index) => (
                  <motion.div
                    key={index}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      setActiveImageIndex(index);
                      setThumbnail(image);
                    }}
                    className={`border-2 rounded-lg overflow-hidden cursor-pointer w-16 h-16 md:w-20 md:h-20 transition-all ${activeImageIndex === index ? 'border-green-500 ring-2 ring-green-100' : 'border-gray-200 hover:border-gray-300'
                      }`}
                  >
                    <img
                      src={image}
                      alt={`Thumbnail ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </motion.div>
                ))}
              </div>
            )}

            {/* Main Image */}
            <motion.div
              variants={itemVariants}
              className="flex-1 order-1 md:order-2"
            >
              <div
                className="w-full aspect-square max-w-[500px] mx-auto border-2 border-gray-200 rounded-2xl overflow-hidden bg-white relative select-none touch-pan-y shadow-xs group"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              >
                {/* Badges */}
                <div className="absolute top-4 left-4 z-10 flex flex-col gap-2 pointer-events-none">
                  {!isStockAvailable && (
                    <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full text-sm font-medium shadow-sm">
                      Out of Stock
                    </span>
                  )}
                  {!isAvailableForSlot && isStockAvailable && (
                    <span className="bg-orange-100 text-orange-800 px-3 py-1 rounded-full text-sm font-medium shadow-sm">
                      Unavailable for Slot
                    </span>
                  )}
                </div>

                {/* Sliding Image Track */}
                <div
                  className="flex w-full h-full transition-transform duration-300 ease-out"
                  style={{ transform: `translateX(-${activeImageIndex * 100}%)` }}
                >
                  {productImages.length > 0 ? (
                    productImages.map((image, index) => (
                      <div key={index} className="w-full h-full shrink-0 flex items-center justify-center overflow-hidden">
                        <img
                          src={image}
                          alt={`${product.name} ${index + 1}`}
                          className={`w-full h-full object-cover transition-opacity duration-300 pointer-events-none ${!isAvailable && !product.isSpecialRequest ? 'opacity-75 grayscale-[0.5]' : ''
                            }`}
                        />
                      </div>
                    ))
                  ) : (
                    <div className="w-full h-full shrink-0 flex items-center justify-center overflow-hidden">
                      <img
                        src={thumbnail || 'https://via.placeholder.com/400x400?text=Product'}
                        alt={product.name}
                        className={`w-full h-full object-cover ${!isAvailable && !product.isSpecialRequest ? 'opacity-75 grayscale-[0.5]' : ''}`}
                      />
                    </div>
                  )}
                </div>

                {/* Dot Indicators */}
                {productImages.length > 1 && (
                  <div className="absolute bottom-3 left-0 right-0 flex justify-center items-center gap-1.5 z-10 pointer-events-none">
                    {productImages.map((_, dotIdx) => (
                      <span
                        key={dotIdx}
                        className={`transition-all duration-300 rounded-full shadow-xs ${dotIdx === activeImageIndex
                          ? 'w-4 h-1.5 bg-green-600'
                          : 'w-1.5 h-1.5 bg-white/80 backdrop-blur-xs shadow-xs'
                          }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* Product Info */}
        <motion.div variants={itemVariants} className="flex-1">
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl lg:text-4xl font-bold text-gray-900">{product.name}</h1>
              <p className="text-gray-500 mt-1">{product.category}</p>
            </div>

            {/* Whole Fish Notice */}
            {product.isWholeFishOnly && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5">
                <span className="text-xl">🐟</span>
                <div>
                  <span className="font-bold text-amber-900 text-xs sm:text-sm block">Sold as Whole Fish Only</span>
                  <p className="text-[11px] text-amber-800 mt-0.5 leading-snug">
                    This variety is procured and sold as a complete whole fish based on gross catch weight. Free cleaning and custom cutting (Bengali Cut, Curry Cut, etc.) will be done after weighing.
                  </p>
                </div>
              </div>
            )}

            {/* Weight / Variant Selector */}
            {!product.isSpecialRequest && product.weights?.length > 0 && (
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-gray-800">
                  Select Variant
                </label>
                <div className="flex flex-wrap gap-2">
                  {weightOptions.map((w) => (
                    <button
                      key={w.originalIndex}
                      onClick={() => setSelectedWeightIndex(w.originalIndex)}
                      className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition-all ${selectedWeightIndex === w.originalIndex
                        ? 'border-green-500 bg-green-50 text-green-700 shadow-xs'
                        : 'border-gray-200 hover:border-green-200 text-gray-600'
                        }`}
                    >
                      {formatWeight(w)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Price Display */}
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="text-base font-medium text-gray-700">Price:</span>
                {product.isSpecialRequest ? (
                  <span className="text-2xl font-bold text-green-700 bg-green-50 px-4 py-1.5 rounded-xl border border-green-100">
                    Price on Request
                  </span>
                ) : (
                  <>
                    {displayPrice > displayOfferPrice ? (
                      <div className="flex items-center gap-3">
                        <p className="text-3xl font-bold text-green-700">
                          ₹{formatPrice(displayOfferPrice)}
                        </p>
                        <p className="text-xl text-gray-400 line-through">
                          ₹{formatPrice(displayPrice)}
                        </p>
                        <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded text-xs font-bold">
                          {Math.round(((displayPrice - displayOfferPrice) / displayPrice) * 100)}% OFF
                        </span>
                      </div>
                    ) : (
                      <p className="text-3xl font-bold text-green-700">
                        ₹{formatPrice(displayOfferPrice || displayPrice)}
                      </p>
                    )}
                  </>
                )}
              </div>
              {!product.isSpecialRequest && <p className="text-sm text-gray-500">(Inclusive of all taxes)</p>}
            </div>

            {/* How Special Request Fresh Catch Works Card */}
            {product.isSpecialRequest && (
              <div className="bg-gray-50/80 border border-gray-200 rounded-xl p-3 space-y-1.5">
                <span className="font-bold text-gray-900 block text-xs">How Fresh Catch Pre-Order Works:</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-gray-600">
                  <div className="flex items-start gap-1.5 bg-white p-2 rounded-lg border border-gray-100">
                    <span className="font-bold text-emerald-600">1.</span>
                    <span>Choose your fish size & cut, then request via WhatsApp.</span>
                  </div>
                  <div className="flex items-start gap-1.5 bg-white p-2 rounded-lg border border-gray-100">
                    <span className="font-bold text-emerald-600">2.</span>
                    <span>We check fresh catch availability in the morning market.</span>
                  </div>
                  <div className="flex items-start gap-1.5 bg-white p-2 rounded-lg border border-gray-100">
                    <span className="font-bold text-emerald-600">3.</span>
                    <span>If available, we weigh & deliver. If not, we call to reschedule or cancel.</span>
                  </div>
                </div>
              </div>
            )}

            {/* Order Limit Info */}
            {!product.isSpecialRequest && product.maxOrderQuantity > 0 && (
              <div className="flex items-center gap-2 text-sm font-medium text-orange-600 bg-orange-50 px-3 py-1.5 rounded-lg w-fit">
                <AlertCircle className="w-4 h-4" />
                <span>Limit: {product.maxOrderQuantity} {selectedWeight?.unit && !['ml', 'g', 'kg', 'l'].includes(selectedWeight.unit.toLowerCase()) ? selectedWeight.unit : 'pack(s)'} per order</span>
              </div>
            )}


            {/* Action Buttons */}
            {product.isSpecialRequest ? (
              <div className="flex flex-col gap-3 pt-4 w-full">
                {/* 1st: Info / Details Button */}
                <button
                  type="button"
                  onClick={() => setIsSpecialRequestDetailsOpen(true)}
                  className="w-full h-12 sm:h-14 rounded-xl font-bold text-base sm:text-lg flex items-center justify-center gap-2.5 transition-all border-2 border-emerald-500/80 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-600 shadow-sm active:scale-[0.99]"
                  title="View Special Request Info & Details"
                >
                  <Info className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 flex-shrink-0" />
                  <span>Special Request Details & Info</span>
                </button>

                {/* 2nd (Below): WhatsApp Request Button */}
                <button
                  type="button"
                  onClick={handleSpecialRequest}
                  className="w-full h-12 sm:h-14 rounded-xl font-bold text-base sm:text-lg flex items-center justify-center gap-3 transition-all bg-[#25D366] text-white hover:bg-[#128C7E] shadow-lg hover:shadow-green-200 active:scale-[0.99]"
                  title="Place Special Request via WhatsApp"
                >
                  <svg className="w-6 h-6 fill-current flex-shrink-0" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                  </svg>
                  <span>Special Request on WhatsApp</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <>
                  {/* Add to Cart / Quantity Controls */}
                  <div className="flex-1">
                    {quantityInCart > 0 ? (
                      <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl h-14 px-2">
                        <button
                          onClick={() => updateCartItem(cartKey, quantityInCart - 1)}
                          className="w-12 h-full flex items-center justify-center text-green-700 hover:bg-green-100 rounded-lg text-xl font-bold transition-colors"
                        >
                          -
                        </button>
                        <span className="text-lg font-bold text-green-800">{quantityInCart}</span>
                        <button
                          onClick={() => addToCart(cartKey, 1)}
                          className="w-12 h-full flex items-center justify-center text-green-700 hover:bg-green-100 rounded-lg text-xl font-bold transition-colors"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={handleAddToCart}
                        disabled={!isAvailable}
                        className={`w-full h-14 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${!isAvailable
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-green-600 text-white hover:bg-green-700 shadow-lg hover:shadow-green-200'
                          }`}
                      >
                        <ShoppingCart className="w-5 h-5" />
                        Add to Cart
                      </button>
                    )}
                  </div>

                  {/* Buy Now Button */}
                  <div className="flex-1">
                    <button
                      onClick={handleBuyNow}
                      disabled={!isAvailable}
                      className={`w-full h-14 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${!isAvailable
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-orange-500 text-white hover:bg-orange-600 shadow-lg hover:shadow-orange-200'
                        }`}
                    >
                      <Zap className="w-5 h-5" />
                      Buy Now
                    </button>
                  </div>
                </>
              </div>
            )}

            {/* Share Button */}
            <button
              onClick={handleShare}
              disabled={shareState === 'sharing'}
              className="w-full h-11 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 border-2 border-emerald-200 text-emerald-700 bg-emerald-50/60 hover:bg-emerald-100 hover:border-emerald-400 transition-all duration-200 active:scale-[0.98] disabled:opacity-60"
            >
              {shareState === 'copied' ? (
                <><Check className="w-4 h-4" /> Link Copied!</>
              ) : shareState === 'sharing' ? (
                <><Share2 className="w-4 h-4 animate-pulse" /> Sharing...</>
              ) : (
                <><Share2 className="w-4 h-4" /> Share this Product</>
              )}
            </button>

            {/* Availability Warning */}
            {!isAvailable && (
              <div className={`p-4 rounded-lg border ${!isStockAvailable ? 'bg-red-50 border-red-200 text-red-700' : 'bg-orange-50 border-orange-200 text-orange-800'}`}>
                <p className="font-medium flex items-center gap-2">
                  <AlertCircle className="w-5 h-5" />
                  {!isStockAvailable ? 'Currently Out of Stock' : 'Unavailable for Selected Slot'}
                </p>
                {!isStockAvailable && (
                  <p className="text-sm mt-1 opacity-80">This item is currently out of stock. Please check back later.</p>
                )}
                {!isAvailableForSlot && isStockAvailable && (
                  <p className="text-sm mt-1 opacity-80">{unavailabilityReason || 'This product is not available for the selected delivery slot.'}</p>
                )}
              </div>
            )}

            {/* About Product (Collapsible) */}
            <div className="border-t border-gray-200 pt-6 mt-6">
              <button
                onClick={() => setIsDescriptionOpen(!isDescriptionOpen)}
                className="flex items-center justify-between w-full text-left group"
              >
                <h3 className="text-lg font-bold text-gray-900 group-hover:text-green-700 transition-colors">About Product</h3>
                {isDescriptionOpen ? (
                  <ChevronUp className="w-5 h-5 text-gray-500 group-hover:text-green-700" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-500 group-hover:text-green-700" />
                )}
              </button>

              <AnimatePresence>
                {isDescriptionOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-4 text-gray-600 leading-relaxed space-y-2">
                      {(() => {
                        let list = product.description;
                        for (let i = 0; i < 5; i++) {
                          if (Array.isArray(list) && list.length === 1 && typeof list[0] === 'string' && list[0].trim().startsWith('[')) {
                            try { list = JSON.parse(list[0]); continue; } catch (e) { break; }
                          }
                          if (typeof list === 'string') {
                            try { list = JSON.parse(list); continue; } catch (e) { break; }
                          }
                          break;
                        }
                        if (Array.isArray(list)) {
                          const items = list.map(s => String(s).trim()).filter(s => s && s !== '[]' && s !== '.');
                          if (items.length > 0) {
                            return items.map((desc, index) => (
                              <p key={index} className="flex items-start gap-2">
                                <span className="text-green-500 mt-1.5">•</span>
                                <span>{desc}</span>
                              </p>
                            ));
                          }
                        } else if (list && String(list).trim()) {
                          return (
                            <p className="flex items-start gap-2">
                              <span className="text-green-500 mt-1.5">•</span>
                              <span>{String(list).trim()}</span>
                            </p>
                          );
                        }
                        return <p>No description available.</p>;
                      })()}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="mt-20">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-gray-900">Related Products</h2>
            <Link
              to={`/products/${product?.category?.toLowerCase() || 'uncategorized'}`}
              className="text-green-600 font-medium hover:underline"
            >
              View All
            </Link>
          </div>
          <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-3 sm:gap-4 md:gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </div>
      )}

      <SpecialRequestModal
        isOpen={isSpecialRequestModalOpen}
        onClose={() => setIsSpecialRequestModalOpen(false)}
        product={product}
      />

      <SpecialRequestDetailsModal
        isOpen={isSpecialRequestDetailsOpen}
        onClose={() => setIsSpecialRequestDetailsOpen(false)}
        product={product}
        onProceedToRequest={() => setIsSpecialRequestModalOpen(true)}
      />
    </motion.div>
  );
};

export default ProductDetails;