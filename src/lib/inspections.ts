import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApi } from './use-api';

export type Answer = { itemKey: string; result?: 'pass' | 'fail' | 'na'; note?: string; photoUrls?: string[] };

export type TemplateItem = { key: string; label: string; type: 'pass_fail' | 'pass_fail_note' | 'photo'; required?: boolean; hint?: string };
export type TemplateSection = { key: string; title: string; items: TemplateItem[] };

export type Inspection = {
  id: string;
  status: 'draft' | 'submitted';
  siteName: string;
  templateName: string;
  startedAt: string;
  submittedAt: string | null;
  responses: Answer[];
  score: { passed: number; failed: number; na: number; total: number } | null;
  sections: TemplateSection[];
};

export type InspectionSummary = {
  id: string;
  siteId: string;
  siteName: string;
  templateName: string;
  status: 'draft' | 'submitted';
  startedAt: string;
  submittedAt: string | null;
  score: { passed: number; failed: number; na: number; total: number } | null;
  photoCount: number;
  firstPhotoUrl: string | null;
};

/** The inspector's own work, newest first. The tab that shows this used to be a hardcoded lie. */
export function useInspections() {
  const api = useApi();
  return useQuery({
    queryKey: ['inspections'],
    queryFn: () => api<{ count: number; inspections: InspectionSummary[] }>('/api/inspections'),
    select: (data) => data.inspections,
  });
}

export function useDiscardInspection(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ ok: boolean }>(`/api/inspections/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['inspections'] });
      void queryClient.invalidateQueries({ queryKey: ['inspection', id] });
    },
  });
}

export function useInspection(id: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['inspection', id],
    enabled: Boolean(id),
    queryFn: () => api<Inspection>(`/api/inspections/${id}`),
    staleTime: 0,
  });
}

export function useStartInspection() {
  const api = useApi();
  return useMutation({
    mutationFn: (input: { siteId: string; templateId: string }) =>
      api<{ id: string; status: string; resumed: boolean }>('/api/inspections', {
        method: 'POST',
        body: {
          ...input,
          // A retried tap resumes the same draft instead of starting a second one.
          clientRef: `${input.siteId}-${input.templateId}-${new Date().toISOString().slice(0, 10)}`,
        },
      }),
  });
}

export function useSaveAnswers(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (responses: Answer[]) =>
      api<{ ok: boolean }>(`/api/inspections/${id}`, { method: 'PATCH', body: { responses } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['inspection', id] });
    },
  });
}

export function useSubmitInspection(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<{ ok: boolean; submittedAt: string; score: { passed: number; failed: number; na: number; total: number } }>(
        `/api/inspections/${id}?action=submit`,
        { method: 'POST' },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['inspection', id] });
      void queryClient.invalidateQueries({ queryKey: ['sites'] });
      void queryClient.invalidateQueries({ queryKey: ['site'] });
      void queryClient.invalidateQueries({ queryKey: ['inspections'] });
    },
  });
}
