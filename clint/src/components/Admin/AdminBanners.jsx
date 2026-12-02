import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
    X, Save, Upload, Plus, Trash2, ArrowLeft, Image as ImageIcon,
    Settings, Eye, EyeOff, GripVertical, Link as LinkIcon,
    Clock, Type, FileText, MousePointer2, Layers
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AdminLayoutDark from './AdminLayoutDark';
import AdminButtonDark from './SharedDark/AdminButtonDark';
import AdminInputDark from './SharedDark/AdminInputDark';
import { tw, tokyoNight } from '../../config/tokyoNightTheme';
import axios from 'axios';

const AdminBanners = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [banners, setBanners] = useState([]);
    const [bannerSections, setBannerSections] = useState([]);
    const [activeSectionKey, setActiveSectionKey] = useState(() => searchParams.get('section') || 'hero');
    const [loading, setLoading] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [showNewSectionModal, setShowNewSectionModal] = useState(false);
    const [newSectionTitle, setNewSectionTitle] = useState('');
    const [creatingSection, setCreatingSection] = useState(false);

    const [formData, setFormData] = useState({
        title: '',
        subtitle: '',
        linkUrl: '',
        altText: 'RG Basket Banner',
        duration: 5000,
        isActive: true,
        order: 0,
        sectionKey: 'hero'
    });

    const [image, setImage] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [images, setImages] = useState([]);
    const [imagePreviews, setImagePreviews] = useState([]);

    const API_URL = import.meta.env.VITE_API_URL;

    useEffect(() => {
        fetchBanners();
        fetchBannerSections();
    }, []);

    useEffect(() => {
        const paramSection = searchParams.get('section');
        if (paramSection) {
            setActiveSectionKey(paramSection);
        }
    }, [searchParams]);

    const fetchBanners = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem('adminToken');
            const response = await axios.get(`${API_URL}/api/banners/admin/all`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.data.success) {
                setBanners(response.data.banners);
            }
        } catch (error) {
            console.error('Error fetching banners:', error);
            toast.error('Failed to load banners');
        } finally {
            setLoading(false);
        }
    };

    const fetchBannerSections = async () => {
        try {
            const token = localStorage.getItem('adminToken');
            const response = await axios.get(`${API_URL}/api/layout/admin/all`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.data?.success && Array.isArray(response.data.sections)) {
                const customBanners = response.data.sections.filter(s => s.type === 'banner_carousel');
                setBannerSections(customBanners);
            }
        } catch (error) {
            console.error('Error fetching banner sections:', error);
        }
    };

    const handleSelectSection = (key) => {
        setActiveSectionKey(key);
        setSearchParams(key === 'hero' ? {} : { section: key });
    };

    const handleCreateBannerSection = async (e) => {
        e.preventDefault();
        if (!newSectionTitle.trim()) {
            toast.error('Please enter a section name');
            return;
        }
        try {
            setCreatingSection(true);
            const token = localStorage.getItem('adminToken');
            const res = await axios.post(
                `${API_URL}/api/layout/admin/section`,
                {
                    title: newSectionTitle.trim(),
                    type: 'banner_carousel'
                },
                { headers: { 'Authorization': `Bearer ${token}` } }
            );
            if (res.data?.success && res.data.section) {
                const created = res.data.section;
                setBannerSections(prev => [...prev, created]);
                setNewSectionTitle('');
                setShowNewSectionModal(false);
                handleSelectSection(created._id);
                toast.success(`"${created.title}" section created! Add slides to it below.`);
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to create banner section');
        } finally {
            setCreatingSection(false);
        }
    };

    const handleInputChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleImageUpload = (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        if (editingId) {
            // Single upload for edit
            const file = files[0];
            setImage(file);
            setImagePreview(URL.createObjectURL(file));
        } else {
            // Batch upload or single upload for new
            if (files.length > 1) {
                setImages(files);
                setImagePreviews(files.map(file => URL.createObjectURL(file)));
            } else {
                const file = files[0];
                setImages([file]);
                setImagePreviews([URL.createObjectURL(file)]);
                // Also set single image for preview
                setImagePreview(URL.createObjectURL(file));
            }
        }
    };

    const getBannerSectionKey = (banner) => (banner?.sectionKey && banner.sectionKey.trim()) ? banner.sectionKey.trim() : 'hero';

    const filteredBanners = banners.filter(b => getBannerSectionKey(b) === activeSectionKey);

    const openNewSlideForm = () => {
        setFormData({
            title: '',
            subtitle: '',
            linkUrl: '',
            altText: 'RG Basket Banner',
            duration: 5000,
            isActive: true,
            order: filteredBanners.length,
            sectionKey: activeSectionKey
        });
        setImage(null);
        setImagePreview(null);
        setImages([]);
        setImagePreviews([]);
        setEditingId(null);
        setShowForm(true);
    };

    const resetForm = () => {
        setFormData({
            title: '',
            subtitle: '',
            linkUrl: '',
            altText: 'RG Basket Banner',
            duration: 5000,
            isActive: true,
            order: 0,
            sectionKey: activeSectionKey
        });
        setImage(null);
        setImagePreview(null);
        setImages([]);
        setImagePreviews([]);
        setEditingId(null);
        setShowForm(false);
    };

    const handleEdit = (banner) => {
        setFormData({
            title: banner.title || '',
            subtitle: banner.subtitle || '',
            linkUrl: banner.linkUrl || '',
            altText: banner.altText || 'RG Basket Banner',
            duration: banner.duration || 5000,
            isActive: banner.isActive,
            order: banner.order || 0,
            sectionKey: getBannerSectionKey(banner)
        });
        setImagePreview(banner.imageUrl);
        setEditingId(banner._id);
        setShowForm(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this banner?')) return;

        try {
            const token = localStorage.getItem('adminToken');
            const response = await axios.delete(`${API_URL}/api/banners/${id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.data.success) {
                toast.success('Banner deleted successfully');
                fetchBanners();
            }
        } catch (error) {
            toast.error('Failed to delete banner');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const token = localStorage.getItem('adminToken');

            if (!editingId && images.length > 1) {
                // Batch Upload
                const formDataToSend = new FormData();
                formDataToSend.append('sectionKey', formData.sectionKey || activeSectionKey || 'hero');
                images.forEach(img => {
                    formDataToSend.append('images', img);
                });

                const response = await axios.post(`${API_URL}/api/banners/batch`, formDataToSend, {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'multipart/form-data'
                    }
                });

                if (response.data.success) {
                    toast.success(`${images.length} banners created successfully`);
                    resetForm();
                    fetchBanners();
                }
            } else {
                // Single Upload (New or Edit)
                const data = new FormData();
                Object.keys(formData).forEach(key => {
                    data.append(key, formData[key]);
                });

                if (editingId) {
                    if (image) data.append('image', image);
                } else {
                    if (images.length > 0) data.append('image', images[0]);
                }

                const url = editingId
                    ? `${API_URL}/api/banners/${editingId}`
                    : `${API_URL}/api/banners`;

                const method = editingId ? 'put' : 'post';

                const response = await axios({
                    method,
                    url,
                    data,
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'multipart/form-data'
                    }
                });

                if (response.data.success) {
                    toast.success(`Banner ${editingId ? 'updated' : 'created'} successfully`);
                    resetForm();
                    fetchBanners();
                }
            }
        } catch (error) {
            console.error('Error saving banner:', error);
            toast.error(error.response?.data?.message || 'Failed to save banner');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleActive = async (banner) => {
        try {
            const token = localStorage.getItem('adminToken');
            const response = await axios.put(`${API_URL}/api/banners/${banner._id}`,
                { isActive: !banner.isActive },
                { headers: { 'Authorization': `Bearer ${token}` } }
            );
            if (response.data.success) {
                toast.success('Status updated');
                fetchBanners();
            }
        } catch (error) {
            toast.error('Failed to update status');
        }
    };

    const moveBanner = async (id, direction) => {
        const index = filteredBanners.findIndex(b => b._id === id);
        if (index === -1) return;
        if (direction === 'up' && index === 0) return;
        if (direction === 'down' && index === filteredBanners.length - 1) return;

        const reorderedSectionBanners = [...filteredBanners];
        const swapIndex = direction === 'up' ? index - 1 : index + 1;
        [reorderedSectionBanners[index], reorderedSectionBanners[swapIndex]] = [
            reorderedSectionBanners[swapIndex],
            reorderedSectionBanners[index]
        ];

        try {
            const token = localStorage.getItem('adminToken');
            const bannerIds = reorderedSectionBanners.map(b => b._id);
            const response = await axios.patch(`${API_URL}/api/banners/reorder`,
                { bannerIds },
                { headers: { 'Authorization': `Bearer ${token}` } }
            );
            if (response.data.success) {
                const updatedOrderMap = new Map(bannerIds.map((bid, idx) => [bid, idx]));
                setBanners(prev =>
                    prev
                        .map(b => (updatedOrderMap.has(b._id) ? { ...b, order: updatedOrderMap.get(b._id) } : b))
                        .sort((a, b) => (a.order || 0) - (b.order || 0))
                );
            }
        } catch (error) {
            toast.error('Failed to reorder banners');
        }
    };

    const currentSectionTitle = activeSectionKey === 'hero'
        ? 'Main Hero Banner (Top of Home)'
        : (bannerSections.find(s => s._id === activeSectionKey)?.title || 'Custom Hero Banner');

    return (
        <AdminLayoutDark>
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className={`text-2xl font-bold ${tw.textPrimary}`}>Manage Banners</h1>
                        <p className={`text-sm ${tw.textSecondary}`}>
                            Control slides for the Main Hero Banner and any extra Hero Banner sections on the homepage
                        </p>
                    </div>
                    {!showForm && (
                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => navigate('/portal-dashboard/layout')}
                                className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#7aa2f7] bg-[#1a1b26] border border-[#292e42] hover:border-[#7aa2f7]/50 transition-all flex items-center gap-1.5"
                            >
                                <Layers className="w-3.5 h-3.5" />
                                <span>Position in Home Layout</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowNewSectionModal(true)}
                                className="px-3.5 py-2 rounded-xl text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 hover:bg-amber-500/25 transition-all flex items-center gap-1.5"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>New Banner Section</span>
                            </button>
                            <AdminButtonDark
                                variant="primary"
                                icon={Plus}
                                onClick={openNewSlideForm}
                            >
                                Add New Slide
                            </AdminButtonDark>
                        </div>
                    )}
                </div>

                {/* Banner Section Switcher */}
                {!showForm && (
                    <div className={`${tw.bgSecondary} p-3 rounded-xl border ${tw.borderPrimary} flex flex-wrap items-center gap-2`}>
                        <span className={`text-xs font-bold ${tw.textSecondary} uppercase tracking-wider px-2`}>
                            Section:
                        </span>

                        <button
                            type="button"
                            onClick={() => handleSelectSection('hero')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 border ${
                                activeSectionKey === 'hero'
                                    ? 'bg-[#7aa2f7]/20 text-[#7aa2f7] border-[#7aa2f7]/50'
                                    : 'bg-[#1a1b26] text-gray-400 border-[#292e42] hover:text-white'
                            }`}
                        >
                            <span>Main Hero Banner (Top)</span>
                            <span className="px-1.5 py-0.2 rounded bg-black/25 text-[10px]">
                                {banners.filter(b => getBannerSectionKey(b) === 'hero').length}
                            </span>
                        </button>

                        {bannerSections.map((sec) => {
                            const count = banners.filter(b => getBannerSectionKey(b) === sec._id).length;
                            const isSelected = activeSectionKey === sec._id;
                            return (
                                <button
                                    key={sec._id}
                                    type="button"
                                    onClick={() => handleSelectSection(sec._id)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 border ${
                                        isSelected
                                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                                            : 'bg-[#1a1b26] text-gray-400 border-[#292e42] hover:text-white'
                                    }`}
                                >
                                    <span className={`w-1.5 h-1.5 rounded-full ${sec.isActive ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                                    <span>{sec.title}</span>
                                    <span className="px-1.5 py-0.2 rounded bg-black/25 text-[10px]">
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {showForm ? (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-6"
                    >
                        <div className="flex items-center gap-4">
                            <button
                                onClick={resetForm}
                                className={`p-2 rounded-lg ${tw.bgInput} ${tw.textSecondary} hover:text-[#c0caf5] transition-colors`}
                            >
                                <ArrowLeft className="w-6 h-6" />
                            </button>
                            <h2 className={`text-xl font-bold ${tw.textPrimary}`}>
                                {editingId ? 'Edit Slide' : 'Create New Slide'}
                            </h2>
                        </div>

                        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Left Column: Image Upload & Preview */}
                            <div className="space-y-6">
                                <div className={`${tw.bgSecondary} p-6 rounded-xl border ${tw.borderPrimary} space-y-4`}>
                                    <h3 className={`text-lg font-bold ${tw.textPrimary} flex items-center gap-2`}>
                                        <ImageIcon className="w-5 h-5 text-[#e0af68]" /> Slide Image
                                    </h3>

                                    <div className={`border-2 border-dashed ${tw.borderPrimary} rounded-xl p-8 text-center hover:border-[#7aa2f7] transition-colors group relative overflow-hidden`}>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            multiple={!editingId}
                                            onChange={handleImageUpload}
                                            className="hidden"
                                            id="banner-upload"
                                        />
                                        <label htmlFor="banner-upload" className="cursor-pointer flex flex-col items-center">
                                            {editingId || images.length === 1 ? (
                                                <div className="relative w-full aspect-[21/9] rounded-lg overflow-hidden border border-[#414868]">
                                                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                                        <Upload className="w-8 h-8 text-white" />
                                                    </div>
                                                </div>
                                            ) : images.length > 1 ? (
                                                <div className="grid grid-cols-3 gap-2 w-full">
                                                    {imagePreviews.map((prev, i) => (
                                                        <img key={i} src={prev} className="w-full aspect-square object-cover rounded border border-[#414868]" />
                                                    ))}
                                                    <div className="flex items-center justify-center bg-[#1a1b26] rounded border border-dashed border-[#414868]">
                                                        <Plus className="w-6 h-6 text-[#7aa2f7]" />
                                                    </div>
                                                </div>
                                            ) : (
                                                <>
                                                    <Upload className={`w-10 h-10 ${tw.textSecondary} mb-3 group-hover:text-[#7aa2f7] transition-colors`} />
                                                    <p className={`font-medium ${tw.textPrimary}`}>Click to upload image(s)</p>
                                                    <p className={`text-xs ${tw.textSecondary} mt-1`}>Recommended ratio 7:2 (e.g. 1400x400)</p>
                                                </>
                                            )}
                                        </label>
                                    </div>

                                    {(!editingId && images.length > 1) && (
                                        <p className="text-xs text-amber-400 font-medium">Batch mode: These {images.length} images will be created as separate slides with default settings.</p>
                                    )}

                                    <AdminInputDark
                                        label="Alt Text"
                                        value={formData.altText}
                                        onChange={(e) => handleInputChange('altText', e.target.value)}
                                        placeholder="e.g. Winter Sale Banner"
                                    />
                                </div>
                            </div>

                            {/* Right Column: Content & Settings */}
                            <div className="space-y-6">
                                <div className={`${tw.bgSecondary} p-6 rounded-xl border ${tw.borderPrimary} space-y-4`}>
                                    <h3 className={`text-lg font-bold ${tw.textPrimary} flex items-center gap-2`}>
                                        <Type className="w-5 h-5 text-[#7aa2f7]" /> Overlaid Content
                                    </h3>

                                    <AdminInputDark
                                        label="Main Heading"
                                        value={formData.title}
                                        onChange={(e) => handleInputChange('title', e.target.value)}
                                        placeholder="e.g. Fresh Groceries Delivered"
                                    />

                                    <AdminInputDark
                                        label="Sub-heading / Description"
                                        value={formData.subtitle}
                                        onChange={(e) => handleInputChange('subtitle', e.target.value)}
                                        placeholder="e.g. Get up to 50% off on all fruits"
                                    />

                                    <div className="grid grid-cols-1 gap-4">
                                        <AdminInputDark
                                            label="Redirect URL"
                                            value={formData.linkUrl}
                                            onChange={(e) => handleInputChange('linkUrl', e.target.value)}
                                            placeholder="/category/fruits"
                                        />
                                    </div>
                                </div>

                                <div className={`${tw.bgSecondary} p-6 rounded-xl border ${tw.borderPrimary} space-y-4`}>
                                    <h3 className={`text-lg font-bold ${tw.textPrimary} flex items-center gap-2`}>
                                        <Clock className="w-5 h-5 text-[#bb9af7]" /> Carousel Behavior & Placement
                                    </h3>

                                    <div>
                                        <label className={`block text-xs font-bold ${tw.textSecondary} mb-1.5 uppercase`}>
                                            Target Banner Section
                                        </label>
                                        <select
                                            value={formData.sectionKey || 'hero'}
                                            onChange={(e) => handleInputChange('sectionKey', e.target.value)}
                                            className={`w-full px-3 py-2.5 rounded-lg ${tw.bgInput} border ${tw.borderPrimary} text-sm ${tw.textPrimary} outline-none focus:border-[#7aa2f7]`}
                                        >
                                            <option value="hero">Main Hero Banner (Top of Home)</option>
                                            {bannerSections.map((sec) => (
                                                <option key={sec._id} value={sec._id}>
                                                    {sec.title} {sec.isActive ? '' : '(Hidden)'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <AdminInputDark
                                            label="Display Duration (ms)"
                                            type="number"
                                            value={formData.duration}
                                            onChange={(e) => handleInputChange('duration', parseInt(e.target.value))}
                                            placeholder="5000"
                                        />
                                        <div className="flex items-end pb-2.5">
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.isActive}
                                                    onChange={(e) => handleInputChange('isActive', e.target.checked)}
                                                    className="rounded border-gray-600 bg-[#1a1b26] text-[#7aa2f7] focus:ring-[#7aa2f7]"
                                                />
                                                <span className={`text-sm ${tw.textPrimary}`}>Visible to users</span>
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-3 justify-end">
                                    <AdminButtonDark variant="secondary" onClick={resetForm}>
                                        Cancel
                                    </AdminButtonDark>
                                    <AdminButtonDark
                                        variant="primary"
                                        icon={Save}
                                        onClick={handleSubmit}
                                        isLoading={loading}
                                    >
                                        {editingId ? 'Update Slide' : 'Create Slide'}
                                    </AdminButtonDark>
                                </div>
                            </div>
                        </form>
                    </motion.div>
                ) : (
                    <div className="space-y-4">
                        {loading && filteredBanners.length === 0 ? (
                            <div className="flex items-center justify-center py-20">
                                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#7aa2f7]"></div>
                            </div>
                        ) : filteredBanners.length === 0 ? (
                            <div className={`${tw.bgSecondary} p-16 rounded-xl border border-dashed ${tw.borderPrimary} text-center`}>
                                <ImageIcon className={`w-14 h-14 ${tw.textSecondary} mx-auto mb-4 opacity-20`} />
                                <h3 className={`text-xl font-bold ${tw.textPrimary}`}>No slides in &ldquo;{currentSectionTitle}&rdquo; yet</h3>
                                <p className={`text-sm ${tw.textSecondary} mb-8`}>Add your first promotional slide to display this banner section on the homepage</p>
                                <AdminButtonDark variant="primary" icon={Plus} onClick={openNewSlideForm}>
                                    Add New Slide
                                </AdminButtonDark>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-4">
                                {filteredBanners.map((banner, index) => (
                                    <motion.div
                                        key={banner._id}
                                        layout
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: index * 0.05 }}
                                        className={`${tw.bgSecondary} border ${tw.borderPrimary} rounded-xl overflow-hidden group hover:border-[#7aa2f7]/50 transition-all`}
                                    >
                                        <div className="flex flex-col md:flex-row items-center p-4 gap-6">
                                            {/* Reorder Buttons */}
                                            <div className="flex md:flex-col gap-2">
                                                <button
                                                    onClick={() => moveBanner(banner._id, 'up')}
                                                    disabled={index === 0}
                                                    className={`p-1 rounded bg-[#1a1b26] border border-[#414868] ${index === 0 ? 'opacity-30 cursor-not-allowed' : 'hover:border-[#7aa2f7] text-[#7aa2f7]'}`}
                                                >
                                                    <GripVertical className="rotate-0 md:rotate-0 w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => moveBanner(banner._id, 'down')}
                                                    disabled={index === filteredBanners.length - 1}
                                                    className={`p-1 rounded bg-[#1a1b26] border border-[#414868] ${index === filteredBanners.length - 1 ? 'opacity-30 cursor-not-allowed' : 'hover:border-[#7aa2f7] text-[#7aa2f7]'}`}
                                                >
                                                    <GripVertical className="rotate-0 md:rotate-0 w-5 h-5" />
                                                </button>
                                            </div>

                                            {/* Thumbnail */}
                                            <div className="w-full md:w-64 aspect-[21/9] bg-[#1a1b26] rounded-lg overflow-hidden border border-[#414868]">
                                                <img src={banner.imageUrl} alt={banner.altText} className="w-full h-full object-cover" />
                                            </div>

                                            {/* Info */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-3 mb-1">
                                                    <h3 className={`font-bold ${tw.textPrimary} truncate`}>
                                                        {banner.title || 'Untitled Slide'}
                                                    </h3>
                                                    {banner.isActive ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#9ece6a]/10 text-[#9ece6a] border border-[#9ece6a]/20">Active</span>
                                                    ) : (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#f7768e]/10 text-[#f7768e] border border-[#f7768e]/20">Inactive</span>
                                                    )}
                                                </div>
                                                <p className={`text-xs ${tw.textSecondary} truncate mb-2`}>{banner.subtitle || 'No subtitle'}</p>
                                                <div className="flex flex-wrap gap-4 text-xs">
                                                    <div className={`flex items-center gap-1.5 ${tw.textSecondary}`}>
                                                        <LinkIcon className="w-3.5 h-3.5" /> {banner.linkUrl || 'No link'}
                                                    </div>
                                                    <div className={`flex items-center gap-1.5 ${tw.textSecondary}`}>
                                                        <Clock className="w-3.5 h-3.5" /> {banner.duration}ms
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Actions */}
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => handleToggleActive(banner)}
                                                    className={`p-2 rounded-lg ${tw.bgInput} ${tw.textSecondary} hover:text-[#7aa2f7] transition-all`}
                                                    title={banner.isActive ? 'Deactivate' : 'Activate'}
                                                >
                                                    {banner.isActive ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                                                </button>
                                                <button
                                                    onClick={() => handleEdit(banner)}
                                                    className={`p-2 rounded-lg ${tw.bgInput} ${tw.textSecondary} hover:text-[#7aa2f7] transition-all`}
                                                    title="Edit"
                                                >
                                                    <ImageIcon className="w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(banner._id)}
                                                    className={`p-2 rounded-lg ${tw.bgInput} text-[#f7768e] hover:bg-[#f7768e]/10 transition-all`}
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-5 h-5" />
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Modal: Create New Hero Banner Section */}
                {showNewSectionModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
                        <div className="w-full max-w-md bg-[#24283b] rounded-2xl border border-[#292e42] shadow-2xl p-6 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-[#292e42]">
                                <h3 className="text-lg font-bold text-[#c0caf5] flex items-center gap-2">
                                    <ImageIcon className="w-5 h-5 text-amber-400" />
                                    <span>New Hero Banner Section</span>
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setShowNewSectionModal(false)}
                                    className="p-1 rounded-lg text-gray-400 hover:text-white"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <form onSubmit={handleCreateBannerSection} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-[#7982a9] mb-1.5 uppercase">
                                        Banner Section Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={newSectionTitle}
                                        onChange={(e) => setNewSectionTitle(e.target.value)}
                                        placeholder="e.g. Weekend Meat & Fish Banner"
                                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1b26] border border-[#414868] text-sm text-[#c0caf5] outline-none focus:border-[#7aa2f7]"
                                        required
                                    />
                                    <p className="text-[11px] text-[#7982a9] mt-1.5">
                                        This creates a new Hero Banner block on the homepage. You can move where it appears using <strong>Home Layout</strong>.
                                    </p>
                                </div>

                                <div className="flex items-center justify-end gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowNewSectionModal(false)}
                                        className="px-4 py-2 rounded-xl bg-[#1a1b26] border border-[#292e42] text-xs font-bold text-gray-400 hover:text-white"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={creatingSection}
                                        className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white text-xs font-bold disabled:opacity-50"
                                    >
                                        {creatingSection ? 'Creating...' : 'Create Section'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </AdminLayoutDark>
    );
};

export default AdminBanners;
