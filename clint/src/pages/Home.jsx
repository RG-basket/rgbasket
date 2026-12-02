import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAppContext } from '../context/AppContext.jsx';
import MainBanner from '../components/Banners/Mainbanner.jsx';
import BestSeller from '../components/Dashboard/BestSeller.jsx';
import RecentViewed from '../components/Dashboard/RecentViewd.jsx';
import ServiceableBanner from '../components/Banners/ServiceableBanner.jsx';
import CustomerReviews from '../components/User/CustomerReviews.jsx';
import PWAInstallBanner from '../components/User/PWAInstallBanner.jsx';
import NewArrivals from '../components/Dashboard/NewArrivals.jsx';
import ShareApp from '../components/Dashboard/ShareAppBanner.jsx';
import TwentyRupeeStore from '../components/Dashboard/TwentyRupeeStore.jsx';
import DynamicProductCarousel from '../components/Dashboard/DynamicProductCarousel.jsx';
import BannerCarousel from '../components/Banners/BannerCarousel.jsx';
import SEO from '../components/SEO/SEO.jsx';

// Registry of pre-existing core sections
const STATIC_COMPONENTS = {
  MainBanner,
  ShareApp,
  TwentyRupeeStore,
  NewArrivals,
  BestSeller,
  RecentViewed,
  CustomerReviews,
  ServiceableBanner,
  PWAInstallBanner
};

// Initial default layout to ensure instant zero-latency render
const DEFAULT_SECTIONS = [
  { _id: 'default-main-banner', type: 'static_component', componentKey: 'MainBanner' },
  { _id: 'default-share-app', type: 'static_component', componentKey: 'ShareApp' },
  { _id: 'default-twenty-store', type: 'static_component', componentKey: 'TwentyRupeeStore' },
  { _id: 'default-new-arrivals', type: 'static_component', componentKey: 'NewArrivals' },
  { _id: 'default-best-seller', type: 'static_component', componentKey: 'BestSeller' },
  { _id: 'default-recent-viewed', type: 'static_component', componentKey: 'RecentViewed' },
  { _id: 'default-reviews', type: 'static_component', componentKey: 'CustomerReviews' },
  { _id: 'default-serviceable', type: 'static_component', componentKey: 'ServiceableBanner' }
];

const Home = () => {
  const { API_URL } = useAppContext();
  const [sections, setSections] = useState(DEFAULT_SECTIONS);

  useEffect(() => {
    let isMounted = true;
    const fetchLayout = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/layout/home`, { timeout: 6000 });
        if (response.data?.success && Array.isArray(response.data.sections) && response.data.sections.length > 0) {
          if (isMounted) {
            setSections(response.data.sections);
          }
        }
      } catch (err) {
        // Non-blocking: Keep default layout seamlessly on network errors
        console.warn('[HomeLayout] Using default layout fallback:', err?.message);
      }
    };

    fetchLayout();
    return () => { isMounted = false; };
  }, [API_URL]);

  return (
    <div className="mt-0">
      <SEO
        title="Best Online Grocery Delivery in Cuttack | Fresh & Fast"
        description="Order fresh vegetables, fruits, dairy, and daily essentials from RGBasket. The #1 smart grocery delivery service in Cuttack with scheduled delivery slots."
        keywords="RGBasket, RG Basket, grocery delivery Cuttack, online grocery Cuttack, fresh vegetables Cuttack"
      />

      {sections.map((section) => {
        if (section.type === 'static_component') {
          const Component = STATIC_COMPONENTS[section.componentKey];
          return Component ? <Component key={section._id || section.componentKey} /> : null;
        }

        if (section.type === 'product_carousel') {
          return <DynamicProductCarousel key={section._id} section={section} />;
        }

        if (section.type === 'banner_carousel') {
          return (
            <BannerCarousel
              key={section._id}
              sectionKey={section._id}
              hideIfEmpty={true}
            />
          );
        }

        return null;
      })}
    </div>
  );
};

export default Home;