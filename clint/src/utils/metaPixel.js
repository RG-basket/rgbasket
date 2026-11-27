import { Capacitor } from '@capacitor/core';

// In-memory fallback if sessionStorage is blocked, restricted, or disabled
const memoryTrackedOrders = new Set();

/**
 * Safely extracts a clean MongoDB product ID string.
 * - Prioritizes explicit MongoDB fields (productId, _id).
 * - Only decomposes a composite key when it matches the confirmed pattern
 *   of a 24-hex ObjectId followed by an underscore and numeric index.
 * - Never blindly strips underscores from arbitrary strings.
 * - Drops invalid types or literal strings 'undefined' / 'null'.
 */
const extractCleanProductId = (itemOrId) => {
  if (!itemOrId) return '';

  // 1. Object resolution
  if (typeof itemOrId === 'object') {
    // Highest priority: explicit productId (from Order.items) or _id (from Product / cartArray)
    if (itemOrId.productId) {
      const idStr = String(itemOrId.productId).trim();
      if (idStr && idStr !== 'undefined' && idStr !== 'null') return idStr;
    }

    if (itemOrId._id) {
      const idStr = String(itemOrId._id).trim();
      if (idStr && idStr !== 'undefined' && idStr !== 'null') return idStr;
    }

    // Secondary: id property if it's already a clean ID
    if (itemOrId.id && typeof itemOrId.id === 'string') {
      const idStr = itemOrId.id.trim();
      // If not matching a composite key pattern (24-hex followed by _digit), it's a direct ID
      if (!/^[0-9a-fA-F]{24}_\d+$/.test(idStr) && idStr !== 'undefined' && idStr !== 'null') {
        return idStr;
      }
    }

    // If only composite key was available on the object (e.g. cartKey or itemKey)
    const rawKey = itemOrId.cartKey || itemOrId.itemKey || itemOrId.id;
    if (rawKey && typeof rawKey === 'string') {
      const compositeMatch = rawKey.trim().match(/^([0-9a-fA-F]{24})_\d+$/);
      if (compositeMatch) return compositeMatch[1];
    }
  }

  // 2. Direct string resolution
  if (typeof itemOrId === 'string') {
    const trimmed = itemOrId.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return '';

    // Only extract if strictly matching the confirmed composite cart key pattern (24-hex + '_' + digits)
    const compositeMatch = trimmed.match(/^([0-9a-fA-F]{24})_\d+$/);
    if (compositeMatch) {
      return compositeMatch[1];
    }

    // Otherwise preserve the string completely as-is
    return trimmed;
  }

  return '';
};

/**
 * Safely checks if an order has already been tracked in the current session.
 */
const isOrderTracked = (orderId) => {
  const key = `rg_meta_purchase_${orderId}`;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (window.sessionStorage.getItem(key)) return true;
    }
  } catch {
    // Silently fallback to in-memory set
  }
  return memoryTrackedOrders.has(key);
};

/**
 * Safely marks an order as tracked in sessionStorage and in-memory set.
 */
const markOrderTracked = (orderId) => {
  const key = `rg_meta_purchase_${orderId}`;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(key, '1');
    }
  } catch {
    // Silently fallback to in-memory set
  }
  memoryTrackedOrders.add(key);
};

/**
 * Base dispatcher: ensures events only fire in Web browsers and never in Capacitor Android.
 */
const emitPixelEvent = (eventName, params = {}, options = {}) => {
  // Guard 1: Never fire inside Capacitor Android APK
  if (Capacitor.isNativePlatform()) return;

  // Guard 2: Ensure window and fbq are available
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;

  try {
    if (options.eventId) {
      window.fbq('track', eventName, params, { eventID: String(options.eventId) });
    } else {
      window.fbq('track', eventName, params);
    }
  } catch (err) {
    console.warn(`[Meta Pixel] Error emitting ${eventName}:`, err);
  }
};

/**
 * 1. PageView - Triggered on SPA route navigation
 */
export const trackPageView = (pagePath) => {
  if (Capacitor.isNativePlatform()) return;
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;

  const resolvedPath = pagePath || (typeof window.location !== 'undefined' ? window.location.pathname : '');
  emitPixelEvent('PageView', { page_path: resolvedPath });
};

/**
 * 2. ViewContent - Triggered when a product detail page is viewed
 */
export const trackViewContent = (product, selectedWeight = null) => {
  if (!product) return;

  const cleanId = extractCleanProductId(product);
  if (!cleanId) return;

  const weightObj = selectedWeight || product.weights?.[0];
  const price = Number(weightObj?.offerPrice || weightObj?.price || product.price || 0);

  emitPixelEvent('ViewContent', {
    content_ids: [cleanId],
    content_name: product.name || 'Product',
    content_category: product.category || '',
    content_type: 'product',
    value: Math.max(0, price),
    currency: 'INR'
  });
};

/**
 * 3. AddToCart - Includes standard contents, content_ids, quantity, item_price, value, INR
 */
export const trackAddToCart = (product, quantity = 1, selectedWeight = null) => {
  if (!product) return;

  const cleanId = extractCleanProductId(product);
  if (!cleanId) return;

  const weightObj = selectedWeight || product.weights?.[0];
  const unitPrice = Math.max(0, Number(weightObj?.offerPrice || weightObj?.price || product.price || 0));
  const qty = Math.max(1, Number(quantity) || 1);
  const totalValue = Math.round(unitPrice * qty * 100) / 100;

  emitPixelEvent('AddToCart', {
    content_type: 'product',
    contents: [
      {
        id: cleanId,
        quantity: qty,
        item_price: unitPrice
      }
    ],
    content_ids: [cleanId],
    content_name: product.name || 'Product',
    value: totalValue,
    currency: 'INR'
  });
};

/**
 * 4. InitiateCheckout - Triggered when customer begins checkout with verified cart
 */
export const trackInitiateCheckout = (cartItems = [], totalAmount = 0) => {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return;

  const validContents = [];
  const validContentIds = [];

  for (const item of cartItems) {
    const cleanId = extractCleanProductId(item);

    if (cleanId) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      // Actual item selling unit price from cartArray (offerPrice || price) + any customization charge
      const baseUnitPrice = Math.max(0, Number(item.offerPrice || item.price) || 0);
      const customCharge = Math.max(0, Number(item.customizationCharge) || 0);
      const unitPrice = Math.round((baseUnitPrice + customCharge) * 100) / 100;

      validContents.push({
        id: cleanId,
        quantity: qty,
        item_price: unitPrice
      });
      validContentIds.push(cleanId);
    }
  }

  if (validContents.length === 0) return;

  emitPixelEvent('InitiateCheckout', {
    content_ids: validContentIds,
    contents: validContents,
    content_type: 'product',
    num_items: validContents.reduce((sum, item) => sum + item.quantity, 0),
    value: Math.max(0, Math.round(Number(totalAmount) * 100) / 100),
    currency: 'INR'
  });
};

/**
 * 5. Purchase - Triggered ONLY after backend confirms the order (COD) or verifies payment (Online)
 */
export const trackPurchase = (order) => {
  if (Capacitor.isNativePlatform()) return;
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;

  try {
    const rawOrderId = order?._id || order?.id;
    if (!rawOrderId) {
      console.warn('[Meta Pixel] trackPurchase skipped: Missing order ID.');
      return;
    }
    const orderId = String(rawOrderId).trim();

    // 1. Duplicate check (sessionStorage + in-memory lock)
    if (isOrderTracked(orderId)) {
      console.warn(`[Meta Pixel] trackPurchase skipped: Order ${orderId} already tracked.`);
      return;
    }

    // 2. Validate monetary value
    const total = Number(order?.totalAmount ?? order?.finalTotal ?? order?.total);
    if (isNaN(total) || total < 0) {
      console.warn('[Meta Pixel] trackPurchase skipped: Invalid order total value.', total);
      return;
    }

    // 3. Clean and sanitize order items (Extract actual MongoDB product ID)
    const rawItems = Array.isArray(order?.items) ? order.items : [];
    const validContents = [];
    const validContentIds = [];

    for (const item of rawItems) {
      const cleanId = extractCleanProductId(item);

      if (cleanId) {
        const qty = Math.max(1, Number(item?.quantity) || 1);
        const price = Math.max(0, Number(item?.price ?? item?.offerPrice) || 0);

        validContents.push({
          id: cleanId,
          quantity: qty,
          item_price: price
        });
        validContentIds.push(cleanId);
      }
    }

    // 4. Construct standard payload
    const payload = {
      content_type: 'product',
      contents: validContents,
      content_ids: validContentIds,
      num_items: validContents.reduce((sum, item) => sum + item.quantity, 0),
      value: total,
      currency: 'INR'
    };

    // 5. Fire Purchase event with eventID matching MongoDB order ID for CAPI deduplication
    window.fbq('track', 'Purchase', payload, { eventID: orderId });

    // 6. Lock order ID so rerenders/refreshes cannot refire
    markOrderTracked(orderId);

    console.log(`[Meta Pixel] Purchase tracked successfully for order #${orderId}`);
  } catch (err) {
    console.warn('[Meta Pixel] trackPurchase caught error (non-critical):', err);
  }
};
