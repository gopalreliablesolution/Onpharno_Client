import { useQuery } from '@tanstack/react-query';
import apiClient from '../api/client';

// Flat CMS labels for the product catalog + detail pages loaded 100% from DB.
const useProductLabels = () => {
  const { data } = useQuery({
    queryKey: ['prod-labels'],
    queryFn: async () => {
      try {
        const res = await apiClient.get('/pages/products/sections?includeHidden=true');
        return res.data || [];
      } catch { return []; }
    },
  });
  const rec = (data || []).find((s) => s && s.key === 'prod_detail_labels' && s.visible !== false);
  const saved = rec?.content || {};
  const txt = (v) => (v ?? '').toString().trim();
  const labels = {};
  for (const [k, val] of Object.entries(saved)) {
    labels[k] = val !== undefined && val !== null ? txt(val) : '';
  }
  return labels;
};

export default useProductLabels;
