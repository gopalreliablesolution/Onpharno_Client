import apiClient from '../api/client';

export const toUrlSlug = (str = '') =>
  String(str)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const toSectionKeySuffix = (str = '') =>
  toUrlSlug(str).replace(/-/g, '_');

export const buildDefaultProductPageBlocks = (title, type = 'dosage_form', slug = '') => {
  const cleanTitle = String(title || 'Custom Formulation').trim();
  const cleanSlug = slug || toUrlSlug(cleanTitle);
  const catalogLink =
    type === 'health_category'
      ? `/products?category=${encodeURIComponent(cleanTitle)}`
      : `/products?dosage=${encodeURIComponent(cleanTitle)}`;
  const typeLabel =
    type === 'health_category' ? 'Therapeutic Health Category' : 'Dosage Form Capability';

  return [
    {
      type: 'hero',
      hidden: false,
      eyebrow: typeLabel,
      title: cleanTitle,
      subtitle: `Explore ONPHARNO's science-led ${cleanTitle.toLowerCase()} development, private-label, and contract manufacturing solutions tailored for modern healthcare brands.`,
      anchor: 'overview',
      image: '/images/hero-banner-1.jpg',
      ctaText: 'Browse Matching Formulations',
      ctaLink: catalogLink,
    },
    {
      type: 'text',
      hidden: false,
      eyebrow: 'Format Overview',
      title: `Understanding ${cleanTitle}`,
      subtitle: `Designed for modern pharmaceutical and nutraceutical brand requirements.`,
      anchor: 'about-format',
      body: `${cleanTitle} offers a versatile delivery pathway for healthcare brands seeking strong consumer compliance, reliable active stability, and scalable commercial manufacturing under cGMP standards.`,
    },
    {
      type: 'iconGrid',
      hidden: false,
      eyebrow: 'Key Advantages',
      title: `Why Choose ${cleanTitle}?`,
      subtitle: 'Built around formulation stability, consumer compliance, and scalable commercial execution.',
      anchor: 'advantages',
      cols: 4,
      items: [
        {
          num: '01',
          icon: 'fa-solid fa-flask',
          title: 'Science-Led Formulation',
          desc: 'Developed with validated active compatibility and bioavailability focus.',
        },
        {
          num: '02',
          icon: 'fa-solid fa-shield-halved',
          title: 'Quality-Focused Process',
          desc: 'Structured cGMP manufacturing controls from raw material intake to release.',
        },
        {
          num: '03',
          icon: 'fa-solid fa-box-open',
          title: 'Flexible Packaging',
          desc: 'Blisters, HDPE bottles, sachets, and export-ready secondary cartons.',
        },
        {
          num: '04',
          icon: 'fa-solid fa-globe',
          title: 'Commercial Scalability',
          desc: 'Pilot batches to full-scale commercial supply for domestic and export markets.',
        },
      ],
    },
    {
      type: 'steps',
      hidden: false,
      eyebrow: 'Development Pathway',
      title: 'How We Build Your Product',
      subtitle: 'A structured 4-stage execution model from concept to market delivery.',
      anchor: 'pathway',
      variant: 'flow',
      cols: 4,
      items: [
        { num: '01', icon: 'fa-solid fa-magnifying-glass', image: '', title: 'Requirement & Brief', desc: 'Align target audience, active ingredients, and regulatory market.' },
        { num: '02', icon: 'fa-solid fa-vial', image: '', title: 'Formulation Trial', desc: 'Evaluate excipient compatibility, stability, and sensory profile.' },
        { num: '03', icon: 'fa-solid fa-industry', image: '', title: 'cGMP Production', desc: 'Execute commercial manufacturing under strict quality documentation.' },
        { num: '04', icon: 'fa-solid fa-truck-fast', image: '', title: 'Packaging & Dispatch', desc: 'Deliver finished, market-ready packs with Certificate of Analysis.' },
      ],
    },
    {
      type: 'imageCards',
      hidden: false,
      eyebrow: 'Applications & Categories',
      title: 'Where Could This Format Fit?',
      subtitle: `Explore commercial opportunities for ${cleanTitle} across key wellness and therapeutic segments.`,
      anchor: 'applications',
      cols: 3,
      dark: false,
      items: [
        {
          image: '/images/cat-multivitamins.jpg',
          icon: 'fa-solid fa-capsules',
          subtitle: 'Core Wellness',
          title: 'Daily Multivitamins & Immunity',
          desc: 'Targeted micronutrient blends for everyday preventive healthcare.',
          cta: 'View Catalog',
          link: catalogLink,
        },
        {
          image: '/images/cat-women.jpg',
          icon: 'fa-solid fa-heart-pulse',
          subtitle: 'Specialty Care',
          title: "Women's & Healthy Ageing",
          desc: 'Tailored formulations supporting hormonal balance, bone, and cellular health.',
          cta: 'View Catalog',
          link: catalogLink,
        },
        {
          image: '/images/cat-sports.jpg',
          icon: 'fa-solid fa-bolt',
          subtitle: 'Active Nutrition',
          title: 'Sports & Energy Support',
          desc: 'High-compliance formats engineered for active lifestyle brands.',
          cta: 'View Catalog',
          link: catalogLink,
        },
      ],
    },
    {
      type: 'comparison',
      hidden: false,
      eyebrow: 'Technical Comparison',
      title: `${cleanTitle} vs. Conventional Formats`,
      subtitle: 'Key operational and positioning considerations for product teams.',
      anchor: 'comparison',
      labelHeader: 'Parameter',
      leftLabel: cleanTitle,
      rightLabel: 'Conventional Format',
      rows: [
        { label: 'Formulation Flexibility', left: 'Supports customized active combinations', right: 'Standard dry-blend limitations' },
        { label: 'Brand Differentiation', left: 'High shelf appeal and premium positioning', right: 'Standard commodity presentation' },
        { label: 'Packaging Compatibility', left: 'Blister, bottle, or specialty pack options', right: 'Conventional blister / bottle' },
      ],
    },
    {
      type: 'faq',
      hidden: false,
      eyebrow: 'Technical Questions',
      title: 'Frequently Asked Questions',
      subtitle: '',
      anchor: 'faq',
      items: [
        {
          q: `Can ONPHARNO customize ${cleanTitle} formulations for our brand?`,
          a: 'Yes. We support both market-ready formulations and custom product development aligned with your target market specifications.',
        },
        {
          q: 'What is the typical minimum order quantity (MOQ)?',
          a: 'MOQs depend on format and packaging configuration. Contact our commercial team for batch-size details.',
        },
      ],
    },
    {
      type: 'ctaBanner',
      hidden: false,
      title: `Ready to Launch ${cleanTitle}?`,
      subtitle: 'Connect with our formulation and B2B partnership team to discuss specifications, MOQs, and timelines.',
      image: '',
      ctaText: 'Start a Project',
      ctaLink: `/contact?topic=${encodeURIComponent(cleanSlug)}`,
    },
  ];
};

export const syncProductSubmenuItem = async (title, url, description = '') => {
  const res = await apiClient.get('/admin/menus');
  const menus = res?.data || [];
  const productsMenu = menus.find(
    (m) => m.location === 'header' && (m.url === '/products' || /^products$/i.test(m.title || ''))
  );
  if (!productsMenu) return false;

  const existingItems = Array.isArray(productsMenu.items) ? productsMenu.items : [];
  if (existingItems.some((item) => item.url === url)) return true;

  const updatedItems = [
    ...existingItems,
    {
      title,
      url,
      description: description || `Explore ${title} solutions`,
      order: existingItems.length + 1,
    },
  ];

  await apiClient.put(`/admin/menus/${productsMenu._id}`, {
    location: productsMenu.location,
    title: productsMenu.title,
    url: productsMenu.url,
    order: productsMenu.order,
    active: productsMenu.active,
    items: updatedItems,
  });
  return true;
};
