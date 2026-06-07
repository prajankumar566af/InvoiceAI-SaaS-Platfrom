import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { clientAPI } from '../services/api';

export function useClients(params?: Record<string, any>) {
  return useQuery({
    queryKey: ['clients', params],
    queryFn: () => clientAPI.list(params).then((r: any) => r.data),
  });
}

export function useClient(id: string) {
  return useQuery({
    queryKey: ['client', id],
    queryFn: () => clientAPI.get(id).then((r: any) => r.data),
    enabled: !!id,
  });
}

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => clientAPI.create(data),
    onSuccess: () => {
      toast.success('Client added!');
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.error || 'Failed to add client'),
  });
}

export function useUpdateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => clientAPI.update(id, data),
    onSuccess: (_, { id }) => {
      toast.success('Client updated!');
      qc.invalidateQueries({ queryKey: ['client', id] });
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}

