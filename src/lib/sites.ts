import { useQuery } from '@tanstack/react-query';

import { useApi } from './use-api';

export type SiteSummary = {
  id: string;
  name: string;
  client: string;
  address: { line1: string; city: string; region?: string };
  lastInspection: { submittedAt: string; score: { passed: number; total: number } } | null;
};

export type SiteDetail = SiteSummary & {
  templates: { id: string; name: string; version: number; sections: number; items: number }[];
};

export function useSites(query: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['sites', query],
    queryFn: () => api<{ count: number; sites: SiteSummary[] }>(`/api/sites${query ? `?q=${encodeURIComponent(query)}` : ''}`),
    select: (data) => data.sites,
  });
}

export function useSite(id: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['site', id],
    enabled: Boolean(id),
    queryFn: () => api<SiteDetail>(`/api/sites/${id}`),
  });
}
