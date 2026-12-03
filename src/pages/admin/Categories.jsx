import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import apiClient from '../../api/client';
import getImageUrl from '../../utils/imageUrl';
import {
  toUrlSlug,
  toSectionKeySuffix,
  buildDefaultProductPageBlocks,
  syncProductSubmenuItem,
} from '../../utils/productPageTemplate';
import {
  Plus,
  Trash2,
  Edit2,
  Layers,
  Upload,
  X,
  AlertCircle,
  Eye,
  EyeOff,
  Search,
  Filter,
  FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import Portal from '../../components/common/Portal';

const initialCategoryState = {
  name: '',
  type: 'health_category',
  description: '',
  image: '/uploads/products/multivitamin-gummies.jpg',
  order: 1,
  active: true
};

const Categories = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const initialTab = ['all', 'health_category', 'dosage_form'].includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'all';
  const [categories, setCategories] = useState([]);
  const [productPageKeys, setProductPageKeys] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState(initialTab); // all, health_category, dosage_form
  const [createSubmenuPage, setCreateSubmenuPage] = useState(true);
  const [addToProductsMenu, setAddToProductsMenu] = useState(true);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (['all', 'health_category', 'dosage_form'].includes(tabParam)) {
      setActiveTab(tabParam);
    } else if (!tabParam) {
      setActiveTab('all');
    }
  }, [searchParams]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setSearchParams(nextTab === 'all' ? {} : { tab: nextTab }, { replace: true });
  };
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(initialCategoryState);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const fetchCategories = async () => {
    setLoading(true);
    setError('');
    try {
      const [res, secRes] = await Promise.all([
        apiClient.get('/admin/categories?limit=200'),
        apiClient.get('/admin/sections'),
      ]);
      if (res.success && res.data) {
        setCategories(res.data.sort((a, b) => (a.order || 0) - (b.order || 0)));
      }
      if (secRes?.data) {
        const keys = new Set(
          secRes.data
            .filter((s) => s.pageKey === 'products' && s.key?.startsWith('prod_'))
            .map((s) => s.key.slice(5))
        );
        setProductPageKeys(keys);
      }
    } catch (err) {
      const msg = err?.message || 'Failed to load categories';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleOpenCreate = () => {
    setEditingId(null);
    setCreateSubmenuPage(true);
    setAddToProductsMenu(true);
    setFormData({
      ...initialCategoryState,
      type: activeTab === 'dosage_form' ? 'dosage_form' : 'health_category',
      order: categories.length + 1
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingId(item._id);
    setFormData({
      name: item.name || '',
      type: item.type || 'health_category',
      description: item.description || '',
      image: item.image || '/uploads/products/multivitamin-gummies.jpg',
      order: item.order || 1,
      active: item.active !== false
    });
    setIsModalOpen(true);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const data = new FormData();
    data.append('file', file);
    setUploadingImage(true);

    try {
      const res = await apiClient.post('/admin/upload', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.success && res.data?.url) {
        setFormData(prev => ({ ...prev, image: res.data.url }));
        toast.success('Category thumbnail uploaded!');
      }
    } catch {
      toast.error('Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Category name is required');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await apiClient.put(`/admin/categories/${editingId}`, formData);
        toast.success('Category updated!');
      } else {
        const res = await apiClient.post('/admin/categories', formData);
        const created = res?.data;
        if (createSubmenuPage && created) {
          const slug = toUrlSlug(created.slug || created.name);
          const suffix = toSectionKeySuffix(slug);
          if (suffix && !productPageKeys.has(suffix)) {
            const blocks = buildDefaultProductPageBlocks(created.name, created.type, slug);
            await apiClient.post('/admin/sections', {
              pageKey: 'products',
              key: `prod_${suffix}`,
              name: `Products Pages: ${created.name}`,
              type: 'Page Content',
              title: '',
              subtitle: '',
              image: '',
              content: { slug, title: created.name, type: created.type, blocks },
              visible: true,
            });
            if (addToProductsMenu) {
              await syncProductSubmenuItem(created.name, `/products/${slug}`, created.description);
              queryClient.invalidateQueries({ queryKey: ['site-menus'] });
            }
          }
          toast.success('Category & Product Submenu Page created with default blocks!');
        } else {
          toast.success('Category created!');
        }
      }
      setIsModalOpen(false);
      fetchCategories();
    } catch (err) {
      toast.error(err.message || 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenOrSeedPage = async (c) => {
    const slug = toUrlSlug(c.slug || c.name);
    const suffix = toSectionKeySuffix(slug);
    if (!suffix) return;
    if (productPageKeys.has(suffix)) {
      navigate(`/admin/products-pages?open=${encodeURIComponent(suffix)}`);
      return;
    }
    try {
      const blocks = buildDefaultProductPageBlocks(c.name, c.type, slug);
      await apiClient.post('/admin/sections', {
        pageKey: 'products',
        key: `prod_${suffix}`,
        name: `Products Pages: ${c.name}`,
        type: 'Page Content',
        title: '',
        subtitle: '',
        image: '',
        content: { slug, title: c.name, type: c.type, blocks },
        visible: true,
      });
      toast.success(`Seeded default page for "${c.name}"`);
      navigate(`/admin/products-pages?open=${encodeURIComponent(suffix)}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to seed product page');
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiClient.delete(`/admin/categories/${id}`);
      toast.success('Category deleted');
      setCategories(prev => prev.filter(c => c._id !== id));
      setDeleteConfirmId(null);
    } catch (err) {
      toast.error(err?.message || 'Failed to delete category');
      setDeleteConfirmId(null);
    }
  };

  const toggleActive = async (item) => {
    const newActive = !item.active;
    try {
      await apiClient.put(`/admin/categories/${item._id}`, { active: newActive });
      setCategories(prev => prev.map(c => c._id === item._id ? { ...c, active: newActive } : c));
      toast.success(`Category ${newActive ? 'activated' : 'hidden'}`);
    } catch {
      toast.error('Failed to update status');
    }
  };

  const filteredCategories = categories.filter(c => {
    const matchesTab = activeTab === 'all' || c.type === activeTab;
    const matchesSearch = c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.description?.toLowerCase().includes(search.toLowerCase());
    return matchesTab && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">Categories & Dosage Forms</h1>
          <p className="text-xs text-gray-500 mt-1">Manage therapeutic health categories and pharmaceutical dosage form classifications.</p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-1.5 bg-primary text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-md hover:bg-primary-dark transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Classification
        </button>
      </div>

      {/* Tabs & Search */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 p-1 bg-warm rounded-xl w-full md:w-auto">
          <button
            onClick={() => handleTabChange('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'all' ? 'bg-white text-primary shadow-sm' : 'text-gray-600 hover:text-charcoal'
            }`}
          >
            All Classifications ({categories.length})
          </button>
          <button
            onClick={() => handleTabChange('health_category')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'health_category' ? 'bg-white text-primary shadow-sm' : 'text-gray-600 hover:text-charcoal'
            }`}
          >
            Health Categories ({categories.filter(c => c.type === 'health_category').length})
          </button>
          <button
            onClick={() => handleTabChange('dosage_form')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'dosage_form' ? 'bg-white text-primary shadow-sm' : 'text-gray-600 hover:text-charcoal'
            }`}
          >
            Dosage Forms ({categories.filter(c => c.type === 'dosage_form').length})
          </button>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-6 space-y-4 animate-pulse">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="w-8 h-5 bg-gray-200 rounded" />
                <div className="w-10 h-10 bg-gray-200 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-44 bg-gray-200 rounded" />
                  <div className="h-3 w-64 bg-gray-100 rounded" />
                </div>
                <div className="w-24 h-6 bg-gray-200 rounded-full" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-12 text-center text-gray-600 space-y-3">
            <AlertCircle className="w-10 h-10 mx-auto text-red-400" />
            <p className="text-sm font-semibold text-charcoal">Failed to load categories</p>
            <p className="text-xs text-gray-500">{error}</p>
            <button
              type="button"
              onClick={fetchCategories}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-primary text-white hover:bg-primary-dark"
            >
              Retry
            </button>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <Layers className="w-10 h-10 mx-auto text-gray-300 mb-2" />
            <p className="text-sm font-semibold">No categories found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-warm/60 border-b border-gray-200 text-xs font-semibold uppercase text-gray-600">
                <tr>
                  <th className="p-4 w-16 text-center">Order</th>
                  <th className="p-4">Icon / Image</th>
                  <th className="p-4">Name</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredCategories.map((c) => (
                  <tr key={c._id} className="hover:bg-warm/30 transition-colors">
                    <td className="p-4 text-center text-xs font-bold text-gray-400">#{c.order || 1}</td>
                    <td className="p-4">
                      <img
                        src={getImageUrl(c.image)}
                        alt={c.name}
                        className="w-10 h-10 object-contain rounded-lg border border-gray-200 bg-white p-1"
                        onError={(e) => { e.target.onerror = null; e.target.src = '/logo.png'; }}
                      />
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-charcoal">{c.name}</span>
                        {typeof c.productCount === 'number' && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                            {c.productCount} {c.productCount === 1 ? 'product' : 'products'}
                          </span>
                        )}
                      </div>
                      {c.description && <span className="text-xs text-gray-400 line-clamp-1 block mt-0.5">{c.description}</span>}
                    </td>
                    <td className="p-4">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        c.type === 'dosage_form'
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}>
                        {c.type === 'dosage_form' ? 'Dosage Form' : 'Health Category'}
                      </span>
                    </td>
                    <td className="p-4">
                      <button
                        onClick={() => toggleActive(c)}
                        className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium transition-colors ${
                          c.active
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200'
                        }`}
                      >
                        {c.active ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5 text-gray-400" />}
                        {c.active ? 'Active' : 'Hidden'}
                      </button>
                    </td>
                    <td className="p-4 text-right space-x-1 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenOrSeedPage(c)}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg border transition-colors mr-1 ${
                          productPageKeys.has(toSectionKeySuffix(c.slug || c.name))
                            ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20'
                            : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-primary hover:text-primary'
                        }`}
                        title={
                          productPageKeys.has(toSectionKeySuffix(c.slug || c.name))
                            ? 'Edit Product Submenu Page in Products Pages CMS'
                            : 'Create & Seed Product Submenu Page'
                        }
                      >
                        <FileText className="w-3 h-3" />
                        <span>{productPageKeys.has(toSectionKeySuffix(c.slug || c.name)) ? 'Edit Page' : 'Create Page'}</span>
                      </button>
                      <button
                        onClick={() => handleOpenEdit(c)}
                        className="p-1.5 text-gray-400 hover:text-primary transition-colors rounded-lg hover:bg-primary/5"
                        title="Edit Category"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(c._id)}
                        className="p-1.5 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50"
                        title="Delete Category"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <Portal><div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-4">
              <h3 className="font-bold text-base text-charcoal">
                {editingId ? 'Edit Classification' : 'Add New Classification'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-charcoal">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Liquid-Filled Hard Capsules or Gut Health"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Type *</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-primary bg-white"
                >
                  <option value="health_category">Health / Therapeutic Category</option>
                  <option value="dosage_form">Pharmaceutical Dosage Form</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Description</label>
                <textarea
                  rows="2"
                  placeholder="Short summary for category cards and SEO..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Display Order</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.order}
                    onChange={(e) => setFormData({ ...formData, order: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="flex items-center pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-charcoal">
                    <input
                      type="checkbox"
                      checked={formData.active}
                      onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                      className="w-4 h-4 rounded text-primary focus:ring-primary border-gray-300"
                    />
                    <span>Active in menus & filters</span>
                  </label>
                </div>
              </div>

              {/* Image upload */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Thumbnail Image</label>
                <div className="flex items-center gap-3 mb-2">
                  <img
                    src={getImageUrl(formData.image)}
                    alt="Category"
                    className="w-12 h-12 object-contain rounded-lg border border-gray-200 p-1 bg-white"
                    onError={(e) => { e.target.onerror = null; e.target.src = '/logo.png'; }}
                  />
                  <label className="cursor-pointer bg-warm border border-gray-200 text-xs font-semibold px-3 py-2 rounded-xl hover:border-primary transition-colors flex items-center gap-1.5 shrink-0">
                    <Upload className="w-3.5 h-3.5 text-primary" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                      disabled={uploadingImage}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  value={formData.image || ''}
                  onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                  placeholder="/uploads/... or https://..."
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-primary font-mono"
                />
              </div>

              {!editingId && (
                <div className="p-3 bg-warm/40 rounded-xl border border-gray-200 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-charcoal cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createSubmenuPage}
                      onChange={(e) => setCreateSubmenuPage(e.target.checked)}
                      className="w-4 h-4 rounded text-primary focus:ring-primary border-gray-300"
                    />
                    <span>Create Product Submenu Page & seed default blocks (listed in Products Pages CMS)</span>
                  </label>
                  {createSubmenuPage && (
                    <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer pl-6">
                      <input
                        type="checkbox"
                        checked={addToProductsMenu}
                        onChange={(e) => setAddToProductsMenu(e.target.checked)}
                        className="w-4 h-4 rounded text-primary focus:ring-primary border-gray-300"
                      />
                      <span>Also add link to Header → Products submenu</span>
                    </label>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-gray-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-primary text-white text-xs font-semibold px-5 py-2 rounded-xl shadow hover:bg-primary-dark transition-all disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingId ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div></Portal>
      )}

      {/* Delete Confirmation */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl border border-gray-100">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-500 mx-auto flex items-center justify-center mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-charcoal mb-1">Delete Classification?</h4>
            <p className="text-xs text-gray-500 mb-6">Are you sure you want to remove this category from the system?</p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirmId)}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Categories;
