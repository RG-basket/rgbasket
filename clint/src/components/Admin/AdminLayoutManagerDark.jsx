import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Layers, Plus, ArrowUp, ArrowDown, Eye, EyeOff, Trash2, Edit3,
  RefreshCw, CheckCircle, Smartphone, Sparkles, Tag, Folder, IndianRupee,
  X, Check, AlertCircle, ShoppingCart, Image as ImageIcon, Save, RotateCcw
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAppContext } from '../../context/AppContext';
import AdminLayoutDark from './AdminLayoutDark';
import { tw } from '../../config/tokyoNightTheme';

const THEME_PRESETS = [
  { id: 'emerald', name: '🌿 Emerald Fresh', gradient: 'from-emerald-50 to-yellow-50', accent: '#10B981' },
  { id: 'sunset', name: '🔥 Sunset Flame', gradient: 'from-orange-50 to-amber-50', accent: '#F97316' },
  { id: 'violet', name: '🍇 Royal Violet', gradient: 'from-purple-50 to-pink-50', accent: '#8B5CF6' },
  { id: 'amber', name: '🥭 Mango Amber', gradient: 'from-amber-50 to-yellow-100', accent: '#F59E0B' },
  { id: 'sky', name: '❄️ Ice Blue', gradient: 'from-sky-50 to-indigo-50', accent: '#0284C7' },
  { id: 'white', name: '⚪ Clean White', gradient: 'bg-white', accent: '#10B981' }
];

const AdminLayoutManagerDark = () => {
  const { API_URL } = useAppContext();
  const navigate = useNavigate();
  const [sections, setSections] = useState([]);
  const [savedSections, setSavedSections] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingOrder, setSavingOrder] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    type: 'product_carousel',
    title: '',
    subtitle: '',
    filterType: 'category',
    category: '',
    maxPrice: 49,
    bgGradient: 'from-emerald-50 to-yellow-50',
    accentColor: '#10B981',
    badgeText: '⚡ SPECIAL OFFER',
    viewAllLink: '/products'
  });

  useEffect(() => {
    fetchLayout();
    fetchCategories();
  }, []);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('adminToken');
    return { headers: { Authorization: `Bearer ${token}` } };
  };

  const fetchLayout = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_URL}/api/layout/admin/all`, getAuthHeaders());
      if (res.data?.success) {
        setSections(res.data.sections);
        setSavedSections(res.data.sections);
      }
    } catch (err) {
      console.error('Failed to load layout:', err);
      toast.error('Failed to load layout sections');
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/categories`);
      if (res.data?.categories) {
        setCategories(res.data.categories);
      }
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  };

  // Detect pending local order or visibility edits
  const hasUnsavedChanges = useMemo(() => {
    if (sections.length !== savedSections.length) return true;
    return sections.some((sec, idx) => {
      const saved = savedSections[idx];
      return !saved || sec._id !== saved._id || Boolean(sec.isActive) !== Boolean(saved.isActive);
    });
  }, [sections, savedSections]);

  // Reorder Sections locally (applied when user clicks Save & Apply)
  const handleMove = (index, direction) => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= sections.length) return;

    const updated = [...sections];
    const [moved] = updated.splice(index, 1);
    updated.splice(newIndex, 0, moved);
    setSections(updated);
  };

  // Toggle Active/Inactive locally (applied when user clicks Save & Apply)
  const handleToggle = (sectionId) => {
    setSections((prev) =>
      prev.map((s) => (s._id === sectionId ? { ...s, isActive: !s.isActive } : s))
    );
  };

  // Discard pending local edits
  const handleDiscardChanges = () => {
    setSections(savedSections);
    toast.success('Unsaved layout edits discarded', { duration: 1500 });
  };

  // Batch save & apply all order and visibility changes
  const handleSaveLayout = async () => {
    if (!hasUnsavedChanges) return;
    try {
      setSavingOrder(true);
      const payload = sections.map((s, idx) => ({
        _id: s._id,
        order: idx + 1,
        isActive: Boolean(s.isActive)
      }));
      const res = await axios.put(`${API_URL}/api/layout/admin/reorder`, { sections: payload }, getAuthHeaders());
      if (res.data?.success && Array.isArray(res.data.sections)) {
        setSections(res.data.sections);
        setSavedSections(res.data.sections);
      } else {
        setSavedSections(sections);
      }
      toast.success('Home layout saved & applied to live site!');
    } catch (err) {
      console.error('Save layout error:', err);
      toast.error(err.response?.data?.message || 'Failed to save layout changes');
    } finally {
      setSavingOrder(false);
    }
  };

  // Delete Section
  const handleDelete = async (section) => {
    if (section.type === 'static_component') {
      toast.error('Core sections cannot be deleted, you can toggle them off instead.');
      return;
    }

    const confirmMsg = section.type === 'banner_carousel'
      ? `Delete Hero Banner section "${section.title}" and its slides?`
      : `Delete carousel "${section.title}"?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await axios.delete(`${API_URL}/api/layout/admin/section/${section._id}`, getAuthHeaders());
      if (res.data?.success) {
        setSections((prev) => prev.filter((s) => s._id !== section._id));
        setSavedSections((prev) => prev.filter((s) => s._id !== section._id));
        toast.success(section.type === 'banner_carousel' ? 'Hero Banner section deleted' : 'Carousel deleted');
      }
    } catch (err) {
      toast.error('Failed to delete section');
    }
  };

  // Open Create/Edit Modal
  const openModal = (section = null, defaultType = 'product_carousel') => {
    if (section) {
      setEditingSection(section);
      setFormData({
        type: section.type || 'product_carousel',
        title: section.title || '',
        subtitle: section.subtitle || '',
        filterType: section.filterType || 'category',
        category: section.category || (categories[0]?.slug || ''),
        maxPrice: section.maxPrice || 49,
        bgGradient: section.bgGradient || 'from-emerald-50 to-yellow-50',
        accentColor: section.accentColor || '#10B981',
        badgeText: section.badgeText || '',
        viewAllLink: section.viewAllLink || '/products'
      });
    } else {
      setEditingSection(null);
      setFormData({
        type: defaultType,
        title: '',
        subtitle: '',
        filterType: 'category',
        category: categories[0]?.slug || 'fruits-vegetables',
        maxPrice: 49,
        bgGradient: 'from-emerald-50 to-yellow-50',
        accentColor: '#10B981',
        badgeText: defaultType === 'banner_carousel' ? '' : '⚡ FLASH SALE',
        viewAllLink: '/products'
      });
    }
    setIsModalOpen(true);
  };

  // Submit Modal
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error(formData.type === 'banner_carousel' ? 'Please enter a banner section title' : 'Please enter a carousel title');
      return;
    }

    setSubmitting(true);
    try {
      const payload = formData.type === 'banner_carousel'
        ? {
            title: formData.title.trim(),
            subtitle: formData.subtitle.trim(),
            type: 'banner_carousel'
          }
        : { ...formData, type: 'product_carousel' };

      if (editingSection) {
        const res = await axios.put(
          `${API_URL}/api/layout/admin/section/${editingSection._id}`,
          payload,
          getAuthHeaders()
        );
        if (res.data?.success) {
          toast.success(formData.type === 'banner_carousel' ? 'Hero Banner section updated!' : 'Carousel updated!');
          fetchLayout();
          setIsModalOpen(false);
        }
      } else {
        const res = await axios.post(
          `${API_URL}/api/layout/admin/section`,
          payload,
          getAuthHeaders()
        );
        if (res.data?.success) {
          toast.success(
            formData.type === 'banner_carousel'
              ? 'Hero Banner section added! Now upload slides in Manage Banners.'
              : 'New carousel added to homepage!'
          );
          fetchLayout();
          setIsModalOpen(false);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save section');
    } finally {
      setSubmitting(false);
    }
  };

  // Reset to default
  const handleResetDefault = async () => {
    if (!window.confirm('Reset homepage layout back to the original default setup?')) return;
    try {
      setLoading(true);
      const res = await axios.post(`${API_URL}/api/layout/admin/reset-default`, {}, getAuthHeaders());
      if (res.data?.success) {
        setSections(res.data.sections);
        setSavedSections(res.data.sections);
        toast.success('Layout reset to default!');
      }
    } catch (err) {
      toast.error('Failed to reset layout');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminLayoutDark>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className={`text-2xl sm:text-3xl font-extrabold ${tw.textPrimary} tracking-tight`}>
                Home Page Layout & Carousels
              </h1>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Live Customizer
              </span>
            </div>
            <p className={`text-xs sm:text-sm ${tw.textSecondary} mt-1`}>
              Arrange order and visibility freely, preview on the right, then click <strong>Save &amp; Apply</strong> when ready.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleResetDefault}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#7982a9] hover:text-[#c0caf5] bg-[#1a1b26] border border-[#292e42] hover:border-[#414868] transition-all flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>

            <button
              onClick={() => openModal(null, 'banner_carousel')}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-extrabold text-xs sm:text-sm transition-all shadow-lg shadow-amber-500/20 flex items-center gap-2 active:scale-95"
            >
              <ImageIcon className="w-4 h-4" />
              <span>Add Hero Banner</span>
            </button>

            <button
              onClick={() => openModal(null, 'product_carousel')}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-extrabold text-xs sm:text-sm transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Carousel</span>
            </button>

            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={handleDiscardChanges}
                disabled={savingOrder}
                className="px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 font-bold text-xs sm:text-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Discard</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveLayout}
              disabled={!hasUnsavedChanges || savingOrder}
              className={`px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm transition-all flex items-center gap-2 ${
                hasUnsavedChanges
                  ? 'bg-gradient-to-r from-[#7aa2f7] to-[#bb9af7] hover:opacity-95 text-[#1a1b26] shadow-lg shadow-[#7aa2f7]/30 active:scale-95 cursor-pointer'
                  : 'bg-[#1a1b26] border border-[#292e42] text-[#565f89] cursor-not-allowed'
              }`}
            >
              {savingOrder ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : hasUnsavedChanges ? (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save &amp; Apply</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-500/70" />
                  <span>All Saved</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Unsaved Changes Banner */}
        {hasUnsavedChanges && (
          <div className="p-3.5 rounded-2xl bg-[#7aa2f7]/10 border border-[#7aa2f7]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#c0caf5]">
              <AlertCircle className="w-4 h-4 text-[#7aa2f7] shrink-0" />
              <span>
                You have <strong>unsaved layout changes</strong> (order or visibility). Preview updates live on the right — click <strong>Save &amp; Apply</strong> to publish to your storefront.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDiscardChanges}
                disabled={savingOrder}
                className="px-3 py-1.5 rounded-lg bg-[#1a1b26] border border-[#292e42] text-xs font-bold text-gray-300 hover:text-white"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleSaveLayout}
                disabled={savingOrder}
                className="px-4 py-1.5 rounded-lg bg-[#7aa2f7] hover:bg-[#89b4fa] text-[#1a1b26] text-xs font-extrabold flex items-center gap-1.5 shadow-md"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingOrder ? 'Saving...' : 'Save & Apply'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Content: Split Grid */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left Column: Sections List (7 Cols) */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between px-1 text-xs font-bold text-[#7982a9] uppercase tracking-wider">
              <span>Section Hierarchy ({sections.length} total)</span>
              {hasUnsavedChanges ? (
                <span className="text-amber-400">Modified (Not saved yet)</span>
              ) : (
                <span className="text-emerald-400/80">Synced with live site</span>
              )}
            </div>

            {loading ? (
              <div className="p-12 text-center bg-[#24283b] rounded-2xl border border-[#292e42]">
                <RefreshCw className="w-6 h-6 animate-spin text-[#7aa2f7] mx-auto mb-2" />
                <p className="text-xs text-[#7982a9]">Loading layout hierarchy...</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sections.map((section, idx) => {
                  const isCore = section.type === 'static_component';
                  const isBannerSection = section.type === 'banner_carousel';
                  const isMainHero = isCore && section.componentKey === 'MainBanner';
                  return (
                    <div
                      key={section._id}
                      className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        section.isActive
                          ? 'bg-[#24283b] border-[#292e42] shadow-md'
                          : 'bg-[#1a1b26]/60 border-[#292e42]/50 opacity-60'
                      }`}
                    >
                      {/* Left: Position Number & Details */}
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#1a1b26] border border-[#292e42] flex items-center justify-center text-xs font-black text-[#7aa2f7] shrink-0">
                          #{idx + 1}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-[#c0caf5] truncate">
                              {section.title}
                            </h3>
                            {isCore ? (
                              <span className="text-[10px] px-2 py-0.2 rounded-md bg-[#7aa2f7]/15 text-[#7aa2f7] border border-[#7aa2f7]/30 font-bold">
                                Core Block
                              </span>
                            ) : isBannerSection ? (
                              <span className="text-[10px] px-2 py-0.2 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold">
                                Hero Banner
                              </span>
                            ) : (
                              <span className="text-[10px] px-2 py-0.2 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                                Dynamic Carousel
                              </span>
                            )}
                            {section.badgeText && (
                              <span
                                style={{ backgroundColor: section.accentColor || '#10B981' }}
                                className="text-[9px] px-1.5 py-0.2 rounded font-black text-white"
                              >
                                {section.badgeText}
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-[#7982a9] truncate mt-0.5">
                            {isCore
                              ? `Renders component: <${section.componentKey} />`
                              : isBannerSection
                              ? (section.subtitle || 'Full-width hero banner carousel (slides controlled in Manage Banners)')
                              : section.filterType === 'max_price'
                              ? `Filtered: Items Under ₹${section.maxPrice}`
                              : `Category: ${section.category || 'All Products'}`}
                          </p>
                        </div>
                      </div>

                      {/* Right: Actions (Move Up, Move Down, Toggle, Manage Slides, Edit, Delete) */}
                      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                        {(isBannerSection || isMainHero) && (
                          <button
                            onClick={() => navigate(`/portal-dashboard/banners?section=${isBannerSection ? section._id : 'hero'}`)}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 text-[11px] font-bold transition-all flex items-center gap-1"
                            title="Add or edit slides for this banner section"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Slides</span>
                          </button>
                        )}
                        {/* Move Up */}
                        <button
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, 'up')}
                          className="p-1.5 sm:p-2 rounded-xl bg-[#1a1b26] border border-[#292e42] text-[#7982a9] hover:text-[#c0caf5] hover:border-[#414868] disabled:opacity-20 transition-all"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>

                        {/* Move Down */}
                        <button
                          disabled={idx === sections.length - 1}
                          onClick={() => handleMove(idx, 'down')}
                          className="p-1.5 sm:p-2 rounded-xl bg-[#1a1b26] border border-[#292e42] text-[#7982a9] hover:text-[#c0caf5] hover:border-[#414868] disabled:opacity-20 transition-all"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        {/* Toggle On/Off */}
                        <button
                          onClick={() => handleToggle(section._id)}
                          className={`p-1.5 sm:p-2 rounded-xl border transition-all ${
                            section.isActive
                              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                              : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                          }`}
                          title={section.isActive ? 'Active (Click to Hide)' : 'Hidden (Click to Show)'}
                        >
                          {section.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>

                        {/* Edit (Carousels only) */}
                        {!isCore && (
                          <button
                            onClick={() => openModal(section)}
                            className="p-1.5 sm:p-2 rounded-xl bg-[#1a1b26] border border-[#292e42] text-[#7982a9] hover:text-[#7aa2f7] hover:border-[#7aa2f7]/50 transition-all"
                            title="Edit Carousel"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Delete (Carousels only) */}
                        {!isCore && (
                          <button
                            onClick={() => handleDelete(section)}
                            className="p-1.5 sm:p-2 rounded-xl bg-[#1a1b26] border border-[#292e42] text-[#7982a9] hover:text-rose-400 hover:border-rose-400/50 transition-all"
                            title="Delete Carousel"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Live Mobile Mockup Preview (5 Cols) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-2 px-1 text-xs font-bold text-[#7aa2f7] uppercase tracking-wider">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Live Mobile Layout Preview</span>
            </div>

            <div className="bg-[#0f111a] rounded-3xl p-3 sm:p-4 border-2 border-[#292e42] shadow-2xl max-w-sm mx-auto space-y-3">
              <div className="flex justify-between text-[10px] text-gray-500 font-bold px-1">
                <span>RG Basket App</span>
                <span>5G • 100%</span>
              </div>

              {/* Mockup screen scroll area */}
              <div className="h-[550px] overflow-y-auto space-y-2.5 pr-1 scrollbar-none rounded-2xl">
                {sections
                  .filter((s) => s.isActive)
                  .map((s, idx) => (
                    <div
                      key={s._id}
                      className="p-2.5 rounded-xl border border-white/10 bg-[#1f2335]/90 backdrop-blur-sm space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                          <span className="text-[9px] px-1 py-0.2 rounded bg-white/10 text-gray-400">
                            #{idx + 1}
                          </span>
                          {s.title}
                        </span>
                        {s.badgeText && (
                          <span
                            style={{ backgroundColor: s.accentColor || '#10B981' }}
                            className="text-[8px] font-black text-white px-1 py-0.2 rounded"
                          >
                            {s.badgeText}
                          </span>
                        )}
                      </div>

                      {s.type === 'product_carousel' && (
                        <div className="flex gap-1.5 pt-1 overflow-x-hidden opacity-75">
                          <div className="w-12 h-14 rounded-lg bg-white/5 border border-white/10 shrink-0 flex items-center justify-center text-[9px] text-gray-400">
                            Item 1
                          </div>
                          <div className="w-12 h-14 rounded-lg bg-white/5 border border-white/10 shrink-0 flex items-center justify-center text-[9px] text-gray-400">
                            Item 2
                          </div>
                          <div className="w-12 h-14 rounded-lg bg-white/5 border border-white/10 shrink-0 flex items-center justify-center text-[9px] text-gray-400">
                            Item 3
                          </div>
                        </div>
                      )}

                      {s.type === 'banner_carousel' && (
                        <div className="h-12 rounded-lg bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center text-[10px] font-bold text-amber-300 mt-1">
                          Hero Banner Slideshow (21:9)
                        </div>
                      )}

                      {s.type === 'static_component' && (
                        <div className="text-[10px] text-gray-400 pt-0.5 italic">
                          Standard Section: {s.componentKey}
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Modal: Add or Edit Dynamic Carousel */}
        <AnimatePresence>
          {isModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-xl bg-[#24283b] rounded-2xl border border-[#292e42] shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#292e42]">
                  <h2 className="text-lg font-bold text-[#c0caf5] flex items-center gap-2">
                    {formData.type === 'banner_carousel' ? (
                      <ImageIcon className="w-5 h-5 text-amber-400" />
                    ) : (
                      <Sparkles className="w-5 h-5 text-emerald-400" />
                    )}
                    <span>
                      {editingSection
                        ? formData.type === 'banner_carousel'
                          ? 'Edit Hero Banner Section'
                          : 'Edit Carousel'
                        : formData.type === 'banner_carousel'
                          ? 'Add New Hero Banner Section'
                          : 'Create New Product Carousel'}
                    </span>
                  </h2>
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a1b26]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Section Type Toggle when creating */}
                  {!editingSection && (
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#1a1b26] border border-[#292e42]">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, type: 'product_carousel', badgeText: formData.badgeText || '⚡ FLASH SALE' })}
                        className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                          formData.type === 'product_carousel'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Product Carousel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, type: 'banner_carousel' })}
                        className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                          formData.type === 'banner_carousel'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Hero Banner</span>
                      </button>
                    </div>
                  )}

                  {/* Title & Subtitle */}
                  <div>
                    <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                      {formData.type === 'banner_carousel' ? 'Banner Section Name *' : 'Carousel Title *'}
                    </label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder={formData.type === 'banner_carousel' ? 'e.g. Weekend Seafood Promo Banner' : 'e.g. Summer Drinks & Coolers 🍹'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-[#414868] text-sm text-[#c0caf5] outline-none focus:border-[#7aa2f7]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                      {formData.type === 'banner_carousel' ? 'Admin Note / Description (Optional)' : 'Subtitle / Hook (Optional)'}
                    </label>
                    <input
                      type="text"
                      value={formData.subtitle}
                      onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                      placeholder={formData.type === 'banner_carousel' ? 'e.g. Displayed mid-homepage below Best Sellers' : 'e.g. Beat the heat with 15-minute express delivery'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-[#414868] text-sm text-[#c0caf5] outline-none focus:border-[#7aa2f7]"
                    />
                  </div>

                  {formData.type === 'banner_carousel' ? (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 leading-relaxed">
                      Once created, use the <strong>Slides</strong> button (or go to <strong>Banners</strong> in the sidebar) to upload one or more clickable hero slides for this section. You can drag/move this banner anywhere up or down on the homepage.
                    </div>
                  ) : (
                    <>
                  {/* Filter Type */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                        Product Source Filter
                      </label>
                      <select
                        value={formData.filterType}
                        onChange={(e) => setFormData({ ...formData, filterType: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-[#414868] text-xs sm:text-sm text-[#c0caf5] outline-none font-medium"
                      >
                        <option value="category">From a Category</option>
                        <option value="max_price">Price Limit (e.g. Under ₹49 Store)</option>
                        <option value="bestseller">Best Sellers (Top Bought)</option>
                        <option value="new_arrivals">Newest Arrivals</option>
                      </select>
                    </div>

                    {formData.filterType === 'category' ? (
                      <div>
                        <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                          Select Category
                        </label>
                        <select
                          value={formData.category}
                          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-[#414868] text-xs sm:text-sm text-[#c0caf5] outline-none font-medium"
                        >
                          <option value="">All Products</option>
                          {categories.map((c) => (
                            <option key={c._id || c.slug} value={c.slug || c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : formData.filterType === 'max_price' ? (
                      <div>
                        <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                          Maximum Price (₹)
                        </label>
                        <input
                          type="number"
                          value={formData.maxPrice}
                          onChange={(e) => setFormData({ ...formData, maxPrice: e.target.value })}
                          placeholder="49"
                          min="1"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-[#414868] text-sm text-[#c0caf5] outline-none font-medium"
                        />
                      </div>
                    ) : null}
                  </div>

                  {/* Badge Text & Accent */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                        Badge Tag (Optional)
                      </label>
                      <input
                        type="text"
                        value={formData.badgeText}
                        onChange={(e) => setFormData({ ...formData, badgeText: e.target.value })}
                        placeholder="e.g. ⚡ FLASH SALE"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-[#414868] text-xs sm:text-sm text-[#c0caf5] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                        Accent / Badge Color
                      </label>
                      <div className="flex items-center gap-2 p-1.5 bg-[#1a1b26] border border-[#414868] rounded-xl">
                        <input
                          type="color"
                          value={formData.accentColor}
                          onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                          className="w-7 h-7 rounded-lg cursor-pointer bg-transparent border-0"
                        />
                        <span className="text-xs font-mono text-[#c0caf5]">{formData.accentColor}</span>
                      </div>
                    </div>
                  </div>

                  {/* Background Theme Presets */}
                  <div>
                    <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                      Card Background Theme
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {THEME_PRESETS.map((theme) => (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => setFormData({ ...formData, bgGradient: theme.gradient, accentColor: theme.accent })}
                          className={`p-2 rounded-xl border text-left text-xs font-bold transition-all flex items-center justify-between ${
                            formData.bgGradient === theme.gradient
                              ? 'border-[#7aa2f7] bg-[#1a1b26] text-white ring-1 ring-[#7aa2f7]'
                              : 'border-[#292e42] bg-[#1a1b26]/60 text-gray-400 hover:text-white'
                          }`}
                        >
                          <span>{theme.name}</span>
                          {formData.bgGradient === theme.gradient && <Check className="w-3.5 h-3.5 text-[#7aa2f7]" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* View All Route Link */}
                  <div>
                    <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                      View All Link Target
                    </label>
                    <input
                      type="text"
                      value={formData.viewAllLink}
                      onChange={(e) => setFormData({ ...formData, viewAllLink: e.target.value })}
                      placeholder="e.g. /category/dairy-breakfast or /products"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-[#414868] text-xs sm:text-sm text-[#c0caf5] outline-none"
                    />
                  </div>
                    </>
                  )}

                  {/* Buttons */}
                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#292e42]">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-[#1a1b26] border border-[#292e42] text-xs font-bold text-gray-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                    >
                      {submitting
                        ? 'Saving...'
                        : editingSection
                          ? (formData.type === 'banner_carousel' ? 'Update Banner Section' : 'Update Carousel')
                          : (formData.type === 'banner_carousel' ? 'Add Banner Section' : 'Create Carousel')}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </AdminLayoutDark>
  );
};

export default AdminLayoutManagerDark;
