import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import apiClient from '../../api/client';
import getImageUrl from '../../utils/imageUrl';
import DEFAULTS from '../../data/productPageDefaults.json';
import {
  toUrlSlug,
  toSectionKeySuffix,
  buildDefaultProductPageBlocks,
  syncProductSubmenuItem,
} from '../../utils/productPageTemplate';
import { Save, Plus, Trash2, ChevronDown, Upload, ArrowUp, ArrowDown, Layers, X, ExternalLink, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import Portal from '../../components/common/Portal';

const PAGES = {
  liquid_filled: { label: '3A Liquid-Filled Capsule Manufacturing', description: 'Featured section, development flow, fill possibilities, comparison, why ONPHARNO, applications and FAQ.' },
  beverages: { label: '3B Beverages Manufacturing', description: 'Empty framework — add blocks and fill everything from admin. Nothing shows on site until you do.' },
  capsule_in_capsule: { label: '3B Capsule-in-Capsule Manufacturing', description: 'Two-component format, how-it-works flow, why consider and shared project CTA.' },
  pellets_in_capsule: { label: '3B Pellets-in-Capsule Manufacturing', description: 'Format flow, why consider, comparison table and shared project CTA.' },
  by_health_category: { label: '3C By Health Category', description: 'Category landing with the 12 doc categories, images and catalog links.' },
  by_dosage_form: { label: '3D By Dosage Form', description: 'Dosage-form landing with the 9 doc formats, images and catalog links.' },
};

const COMMON = [
  { key: 'eyebrow', label: 'Eyebrow' },
  { key: 'title', label: 'Heading' },
  { key: 'subtitle', label: 'Subtitle', area: true },
  { key: 'anchor', label: 'Section ID (for #links)' },
];

const BLOCK_TYPES = {
  hero: {
    label: 'Hero',
    fields: [...COMMON, { key: 'image', label: 'Hero Image', type: 'image' }, { key: 'ctaText', label: 'Button Text' }, { key: 'ctaLink', label: 'Button Link' }],
  },
  text: {
    label: 'Text Block',
    fields: [...COMMON, { key: 'body', label: 'Body', area: true }],
  },
  iconGrid: {
    label: 'Icon Cards',
    fields: [...COMMON, { key: 'cols', label: 'Columns (2–5)', type: 'number' }],
    items: { key: 'items', label: 'Cards', blank: { num: '', icon: '', title: '', desc: '' }, fields: [
      { key: 'num', label: 'Number' }, { key: 'icon', label: 'Font Awesome Icon', type: 'icon' }, { key: 'title', label: 'Title' }, { key: 'desc', label: 'Description', area: true },
    ] },
  },
  steps: {
    label: 'Steps / Flow',
    fields: [...COMMON,
      { key: 'variant', label: 'Style', type: 'select', options: [{ value: 'grid', label: 'Grid' }, { value: 'flow', label: 'Flow with images' }] },
      { key: 'cols', label: 'Columns (2–5)', type: 'number' },
    ],
    items: { key: 'items', label: 'Steps', blank: { num: '', icon: '', image: '', title: '', desc: '' }, fields: [
      { key: 'num', label: 'Number' }, { key: 'icon', label: 'Font Awesome Icon', type: 'icon' }, { key: 'image', label: 'Image', type: 'image' }, { key: 'title', label: 'Title' }, { key: 'desc', label: 'Description', area: true },
    ] },
  },
  imageCards: {
    label: 'Image Cards',
    fields: [...COMMON, { key: 'cols', label: 'Columns (2–5)', type: 'number' }, { key: 'dark', label: 'Dark cards', type: 'checkbox' }],
    items: { key: 'items', label: 'Cards', blank: { image: '', icon: '', subtitle: '', title: '', desc: '', cta: '', link: '' }, fields: [
      { key: 'image', label: 'Image', type: 'image' }, { key: 'icon', label: 'Font Awesome Icon', type: 'icon' }, { key: 'subtitle', label: 'Small label' }, { key: 'title', label: 'Title' }, { key: 'desc', label: 'Description', area: true }, { key: 'cta', label: 'Button Text' }, { key: 'link', label: 'Button Link' },
    ] },
  },
  comparison: {
    label: 'Comparison Table',
    fields: [...COMMON,
      { key: 'labelHeader', label: 'Column 1 Header' }, { key: 'leftLabel', label: 'Column 2 Header' }, { key: 'rightLabel', label: 'Column 3 Header' },
    ],
    items: { key: 'rows', label: 'Rows', blank: { label: '', left: '', right: '' }, fields: [
      { key: 'label', label: 'Column 1' }, { key: 'left', label: 'Column 2', area: true }, { key: 'right', label: 'Column 3', area: true },
    ] },
  },
  faq: {
    label: 'FAQ',
    fields: COMMON,
    items: { key: 'items', label: 'Questions', blank: { q: '', a: '' }, fields: [
      { key: 'q', label: 'Question' }, { key: 'a', label: 'Answer', area: true },
    ] },
  },
  ctaBanner: {
    label: 'CTA Banner',
    fields: [
      { key: 'title', label: 'Heading' }, { key: 'subtitle', label: 'Text', area: true }, { key: 'image', label: 'Side Image', type: 'image' }, { key: 'ctaText', label: 'Button Text' }, { key: 'ctaLink', label: 'Button Link' },
    ],
  },
};

const clone = (o) => JSON.parse(JSON.stringify(o));

const ProductsCMS = ({ pages = PAGES, defaults = DEFAULTS, pageKey = 'products', keyPrefix = 'prod', heading = 'Products Pages (CMS)', subheading = '3A–3D plus capsule technology and custom product submenu pages. Add/reorder blocks; empty fields are hidden on site.' }) => {
  const isProductsMode = pageKey === 'products';
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [pageMap, setPageMap] = useState(() => ({ ...pages }));
  const [data, setData] = useState(() => Object.fromEntries(Object.entries(pages).map(([k]) => [k, clone(defaults[k])])));
  const [ids, setIds] = useState({});
  const [open, setOpen] = useState(() => searchParams.get('open') || null);
  const [saved, setSaved] = useState({});
  const [uploadingKey, setUploadingKey] = useState('');
  const [newType, setNewType] = useState({});
  const [categories, setCategories] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newPageForm, setNewPageForm] = useState({
    categoryId: '',
    title: '',
    slug: '',
    type: 'dosage_form',
    addToMenu: true,
  });

  React.useEffect(() => {
    const openParam = searchParams.get('open');
    if (openParam) setOpen(openParam);
  }, [searchParams]);

  React.useEffect(() => {
    const load = async () => {
      try {
        const requests = [apiClient.get('/admin/sections')];
        if (isProductsMode) requests.push(apiClient.get('/admin/categories?limit=200'));
        const [secRes, catRes] = await Promise.all(requests);
        const all = secRes?.data || [];
        if (catRes?.data) setCategories(catRes.data);

        const nextPages = { ...pages };
        const next = Object.fromEntries(Object.entries(pages).map(([k]) => [k, clone(defaults[k])]));
        const nextIds = {};
        for (const k of Object.keys(pages)) {
          const rec = all.find((s) => s.key === `${keyPrefix}_${k}`);
          if (rec) {
            nextIds[k] = rec._id;
            next[k] = { ...(rec.content || {}), blocks: rec.content?.blocks || clone(defaults[k].blocks) };
          }
        }
        if (isProductsMode) {
          const prefix = `${keyPrefix}_`;
          const RESERVED_NON_PAGE_KEYS = new Set(['detail_labels']);
          for (const rec of all) {
            if (rec.pageKey === pageKey && rec.key?.startsWith(prefix)) {
              const k = rec.key.slice(prefix.length);
              if (!nextPages[k] && !RESERVED_NON_PAGE_KEYS.has(k)) {
                const urlSlug = rec.content?.slug || k.replace(/_/g, '-');
                const label = rec.content?.title || rec.name?.replace(/^Products Pages:\s*/i, '') || k;
                nextPages[k] = {
                  label,
                  description: `Custom Product Submenu Page • /products/${urlSlug}`,
                  isCustom: true,
                  slug: urlSlug,
                };
                nextIds[k] = rec._id;
                next[k] = { ...(rec.content || {}), blocks: rec.content?.blocks || [] };
              }
            }
          }
        }
        setPageMap(nextPages);
        setData(next);
        setIds(nextIds);
      } catch { /* keep defaults */ }
    };
    load();
  }, []);

  const setBlocks = (page, blocks) => setData((p) => ({ ...p, [page]: { ...p[page], blocks } }));
  const setBlockField = (page, bi, key, value) => setData((p) => {
    const blocks = [...(p[page].blocks || [])];
    blocks[bi] = { ...blocks[bi], [key]: value };
    return { ...p, [page]: { ...p[page], blocks } };
  });
  const setItemField = (page, bi, arrKey, ii, key, value) => setData((p) => {
    const blocks = [...(p[page].blocks || [])];
    const list = [...(blocks[bi][arrKey] || [])];
    list[ii] = { ...list[ii], [key]: value };
    blocks[bi] = { ...blocks[bi], [arrKey]: list };
    return { ...p, [page]: { ...p[page], blocks } };
  });
  const addBlock = (page) => {
    const type = newType[page] || 'text';
    setBlocks(page, [...(data[page].blocks || []), { type, ...clone(BLOCK_TYPES[type].fields.reduce((o, f) => ({ ...o, [f.key]: f.type === 'checkbox' ? false : '' }), {})) }]);
    setNewType((n) => ({ ...n, [page]: '' }));
  };
  const removeBlock = (page, bi) => setBlocks(page, data[page].blocks.filter((_, i) => i !== bi));
  const moveBlock = (page, bi, dir) => setData((p) => {
    const blocks = [...(p[page].blocks || [])];
    const j = bi + dir;
    if (j < 0 || j >= blocks.length) return p;
    [blocks[bi], blocks[j]] = [blocks[j], blocks[bi]];
    return { ...p, [page]: { ...p[page], blocks } };
  });

  const uploadFile = async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await apiClient.post('/admin/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    return res?.data?.url || res?.url || '';
  };
  const handleUpload = async (e, page, bi, arrKey, ii, f, k) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingKey(k);
    try {
      const url = await uploadFile(file);
      if (url) {
        if (arrKey) setItemField(page, bi, arrKey, ii, f.key, url);
        else setBlockField(page, bi, f.key, url);
        toast.success('Image uploaded');
      } else toast.error('No URL returned');
    } catch (err) { toast.error(err?.message || 'Upload failed'); }
    finally { setUploadingKey(''); e.target.value = ''; }
  };

  const save = async (page) => {
    setSaved((s) => ({ ...s, [page]: 'saving' }));
    try {
      const blocks = data[page]?.blocks || [];
      const cfg = pageMap[page] || {};
      const content = {
        ...(data[page] || {}),
        ...(cfg.slug ? { slug: cfg.slug } : {}),
        ...(cfg.isCustom ? { title: cfg.label } : {}),
        blocks,
      };
      const payload = {
        pageKey, key: `${keyPrefix}_${page}`, name: `${heading.replace(' (CMS)', '')}: ${cfg.label || page}`,
        type: 'Page Content', title: '', subtitle: '', image: '', content, visible: true,
      };
      if (ids[page]) await apiClient.put(`/admin/sections/${ids[page]}`, payload);
      else {
        const res = await apiClient.post('/admin/sections', payload);
        if (res?.data?._id) setIds((i) => ({ ...i, [page]: res.data._id }));
      }
      toast.success('Saved');
      setSaved((s) => ({ ...s, [page]: 'saved' }));
    } catch { toast.error('Failed to save'); setSaved((s) => ({ ...s, [page]: 'error' })); }
  };

  const handleCreateCustomPage = async (e) => {
    e.preventDefault();
    const title = newPageForm.title.trim();
    if (!title) {
      toast.error('Page title is required');
      return;
    }
    const slug = toUrlSlug(newPageForm.slug || title);
    const suffix = toSectionKeySuffix(slug);
    if (!slug || !suffix) {
      toast.error('Valid URL slug is required');
      return;
    }
    if (pageMap[suffix]) {
      toast.error('A product page with this slug already exists');
      setOpen(suffix);
      setCreateOpen(false);
      return;
    }

    setCreating(true);
    try {
      const blocks = buildDefaultProductPageBlocks(title, newPageForm.type, slug);
      const content = { slug, title, type: newPageForm.type, blocks };
      const payload = {
        pageKey,
        key: `${keyPrefix}_${suffix}`,
        name: `Products Pages: ${title}`,
        type: 'Page Content',
        title: '',
        subtitle: '',
        image: '',
        content,
        visible: true,
      };
      const res = await apiClient.post('/admin/sections', payload);
      if (newPageForm.addToMenu) {
        await syncProductSubmenuItem(title, `/products/${slug}`);
        queryClient.invalidateQueries({ queryKey: ['site-menus'] });
      }
      setPageMap((prev) => ({
        ...prev,
        [suffix]: {
          label: title,
          description: `Custom Product Submenu Page • /products/${slug}`,
          isCustom: true,
          slug,
        },
      }));
      setData((prev) => ({ ...prev, [suffix]: content }));
      if (res?.data?._id) setIds((prev) => ({ ...prev, [suffix]: res.data._id }));
      setOpen(suffix);
      setCreateOpen(false);
      setNewPageForm({ categoryId: '', title: '', slug: '', type: 'dosage_form', addToMenu: true });
      toast.success('Product submenu page created & seeded with default blocks!');
    } catch (err) {
      toast.error(err?.message || 'Failed to create product page');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteCustomPage = async (page) => {
    const id = ids[page];
    if (!id) return;
    try {
      await apiClient.delete(`/admin/sections/${id}`);
      setPageMap((prev) => {
        const next = { ...prev };
        delete next[page];
        return next;
      });
      setData((prev) => {
        const next = { ...prev };
        delete next[page];
        return next;
      });
      setIds((prev) => {
        const next = { ...prev };
        delete next[page];
        return next;
      });
      if (open === page) setOpen(null);
      toast.success('Custom product page deleted');
    } catch (err) {
      toast.error(err?.message || 'Failed to delete page');
    }
  };

  const Field = ({ f, value, onChange, uploadProps }) => {
    const uploading = uploadProps && uploadingKey === uploadProps.k;
    if (f.type === 'checkbox') {
      return (
        <label className="flex items-center gap-2 text-[11px] text-gray-600 cursor-pointer pt-1">
          <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="rounded border-gray-300 text-primary" /> {f.label}
        </label>
      );
    }
    return (
      <div className={f.area ? 'sm:col-span-2' : ''}>
        <label className="text-[10px] text-gray-500 font-semibold block mb-0.5">{f.label}</label>
        {f.type === 'select' ? (
          <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="w-full p-2 border rounded-lg text-xs">
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ) : f.type === 'number' ? (
          <input type="number" min="1" max="5" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="w-full p-2 border rounded-lg text-xs" />
        ) : f.type === 'image' ? (
          <div className="flex items-center gap-2">
            {value && <img src={getImageUrl(value)} alt="" className="w-11 h-11 rounded-lg object-cover border border-gray-200 bg-warm/40 shrink-0" onError={(e) => { e.target.style.display = 'none'; }} />}
            <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="/images/... or https://..." className="flex-1 min-w-0 p-2 border rounded-lg text-xs" />
            <label className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-gray-200 text-[11px] font-semibold text-primary cursor-pointer shrink-0 ${uploading ? 'opacity-50' : 'hover:border-primary'}`}>
              <Upload className="w-3.5 h-3.5" /> {uploading ? '...' : 'Upload'}
              <input type="file" accept="image/*" onChange={(e) => handleUpload(e, uploadProps.page, uploadProps.bi, uploadProps.arrKey, uploadProps.ii, f, uploadProps.k)} className="hidden" disabled={uploading} />
            </label>
          </div>
        ) : f.type === 'icon' ? (
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded bg-primary/10 text-primary flex items-center justify-center shrink-0"><i className={value || 'fa-solid fa-circle'} /></span>
            <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="fa-solid fa-flask" className="flex-1 min-w-0 p-2 border rounded-lg text-xs font-mono" />
          </div>
        ) : f.area ? (
          <textarea rows={2} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="w-full p-2 border rounded-lg text-xs resize-y" />
        ) : (
          <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} className="w-full p-2 border rounded-lg text-xs" />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-charcoal">{heading}</h1>
          <p className="text-xs text-gray-500 mt-1">{subheading}</p>
        </div>
        {isProductsMode && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 bg-primary text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-md hover:bg-primary-dark transition-all self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" /> New Product Submenu Page
          </button>
        )}
      </div>

      {Object.entries(pageMap).map(([page, cfg]) => {
        const blocks = data[page]?.blocks || [];
        return (
          <div key={page} className="bg-white rounded-2xl border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between gap-3 p-5 border-b">
              <button type="button" onClick={() => setOpen(open === page ? null : page)} className="flex items-center gap-2 text-left flex-1">
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open === page ? 'rotate-180' : ''}`} />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-sm text-charcoal">{cfg.label}</h2>
                    {cfg.isCustom && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        Custom / Category Page
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-400">{cfg.description}</p>
                </div>
              </button>
              <div className="flex items-center gap-2 shrink-0">
                {cfg.isCustom && cfg.slug && (
                  <a
                    href={`/products/${cfg.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 text-gray-400 hover:text-primary rounded-lg hover:bg-primary/5"
                    title="View live page"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {cfg.isCustom && ids[page] && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomPage(page)}
                    className="p-2 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50"
                    title="Delete custom page"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button onClick={() => save(page)} disabled={saved[page] === 'saving'} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark disabled:opacity-60">
                  <Save className="w-3.5 h-3.5" /> {saved[page] === 'saving' ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>

            {open === page && (
              <div className="p-5 space-y-3">
                {blocks.length === 0 && (
                  <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">
                    No blocks yet — this page is empty on the site. Add a block below to start.
                  </div>
                )}

                {blocks.map((block, bi) => {
                  const def = BLOCK_TYPES[block.type] || { label: block.type, fields: [] };
                  return (
                    <div key={bi} className={`rounded-2xl border p-4 space-y-3 transition-opacity ${block.hidden ? 'border-dashed border-gray-300 bg-gray-100/70 opacity-75' : 'border-gray-200 bg-gray-50/70'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-charcoal uppercase bg-white border border-gray-200 rounded-lg px-2 py-1">
                            <Layers className="w-3 h-3 text-primary" /> {bi + 1}. {def.label}
                          </span>
                          {block.hidden && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-200 text-gray-600">
                              Hidden on site
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setBlockField(page, bi, 'hidden', !block.hidden)}
                            title={block.hidden ? 'Unhide block on site' : 'Hide block on site'}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                              block.hidden
                                ? 'bg-white text-gray-600 border-gray-200 hover:border-primary hover:text-primary'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {block.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            <span>{block.hidden ? 'Hidden' : 'Visible'}</span>
                          </button>
                          <button type="button" onClick={() => moveBlock(page, bi, -1)} title="Move up" className="p-1.5 text-gray-400 hover:text-primary"><ArrowUp className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => moveBlock(page, bi, 1)} title="Move down" className="p-1.5 text-gray-400 hover:text-primary"><ArrowDown className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => removeBlock(page, bi)} title="Remove block" className="p-1.5 text-gray-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {def.fields.map((f) => (
                          <Field key={f.key} f={f} value={block[f.key]} onChange={(v) => setBlockField(page, bi, f.key, v)} uploadProps={{ page, bi, arrKey: null, ii: null, k: `${page}:${bi}:${f.key}` }} />
                        ))}
                      </div>

                      {def.items && (
                        <div className="space-y-2 p-3 bg-white rounded-xl border border-gray-200">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-charcoal uppercase">{def.items.label} ({block[def.items.key]?.length || 0})</span>
                            <button type="button" onClick={() => setBlocks(page, blocks.map((b, i) => i === bi ? { ...b, [def.items.key]: [...(b[def.items.key] || []), { ...clone(def.items.blank) }] } : b))} className="inline-flex items-center gap-1 text-[11px] text-primary font-semibold hover:underline">
                              <Plus className="w-3 h-3" /> Add
                            </button>
                          </div>
                          {(block[def.items.key] || []).map((it, ii) => (
                            <div key={ii} className="p-3 rounded-xl border border-gray-200 bg-gray-50 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-semibold text-gray-400">#{ii + 1}</span>
                                <button type="button" onClick={() => setBlocks(page, blocks.map((b, i) => i === bi ? { ...b, [def.items.key]: b[def.items.key].filter((_, j) => j !== ii) } : b))} className="text-gray-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {def.items.fields.map((f) => (
                                  <Field key={f.key} f={f} value={it[f.key]} onChange={(v) => setItemField(page, bi, def.items.key, ii, f.key, v)} uploadProps={{ page, bi, arrKey: def.items.key, ii, k: `${page}:${bi}:${def.items.key}:${ii}:${f.key}` }} />
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="flex items-center gap-2 pt-2">
                  <select value={newType[page] || ''} onChange={(e) => setNewType((n) => ({ ...n, [page]: e.target.value }))} className="p-2 border rounded-lg text-xs bg-white">
                    <option value="">Choose block type…</option>
                    {Object.entries(BLOCK_TYPES).map(([t, def]) => <option key={t} value={t}>{def.label}</option>)}
                  </select>
                  <button type="button" onClick={() => addBlock(page)} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-dark">
                    <Plus className="w-3.5 h-3.5" /> Add Block
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* CREATE NEW PRODUCT SUBMENU PAGE MODAL */}
      {isProductsMode && createOpen && (
        <Portal>
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-200">
                <div>
                  <h3 className="font-bold text-base text-charcoal">Create Product Submenu Page</h3>
                  <p className="text-xs text-gray-500">Seeds default blocks (Hero, Advantages, Steps, FAQ, CTA) ready to edit.</p>
                </div>
                <button type="button" onClick={() => setCreateOpen(false)} className="text-gray-400 hover:text-charcoal">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateCustomPage} className="space-y-4">
                {categories.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Prefill from Category / Dosage Form (Optional)
                    </label>
                    <select
                      value={newPageForm.categoryId}
                      onChange={(e) => {
                        const cat = categories.find((c) => c._id === e.target.value);
                        if (!cat) {
                          setNewPageForm((p) => ({ ...p, categoryId: '' }));
                          return;
                        }
                        const slug = toUrlSlug(cat.slug || cat.name);
                        setNewPageForm((p) => ({
                          ...p,
                          categoryId: cat._id,
                          title: cat.name,
                          slug,
                          type: cat.type || 'dosage_form',
                        }));
                      }}
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-primary"
                    >
                      <option value="">-- Custom Page (Enter Manually) --</option>
                      {categories.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.name} ({c.type === 'dosage_form' ? 'Dosage Form' : 'Health Category'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Page Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Effervescent Tablets"
                    value={newPageForm.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      setNewPageForm((p) => ({
                        ...p,
                        title,
                        slug: p.categoryId ? p.slug : toUrlSlug(title),
                      }));
                    }}
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">URL Slug *</label>
                  <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden">
                    <span className="px-3 py-2 bg-gray-50 text-xs text-gray-500 border-r border-gray-200">/products/</span>
                    <input
                      type="text"
                      required
                      placeholder="effervescent-tablets"
                      value={newPageForm.slug}
                      onChange={(e) => setNewPageForm((p) => ({ ...p, slug: toUrlSlug(e.target.value) }))}
                      className="flex-1 px-3 py-2 text-xs font-mono focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPageForm.addToMenu}
                    onChange={(e) => setNewPageForm((p) => ({ ...p, addToMenu: e.target.checked }))}
                    className="rounded border-gray-300 text-primary"
                  />
                  <span>Also add to Header → Products submenu</span>
                </label>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-primary text-white hover:bg-primary-dark disabled:opacity-60"
                  >
                    {creating ? 'Creating...' : 'Create & Seed Page'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
};

export default ProductsCMS;
