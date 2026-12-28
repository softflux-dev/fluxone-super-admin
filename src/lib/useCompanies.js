import { useFetch } from '@/lib/api'

// Real B2B companies from the API. Plans and invoices link to these ids.
export function useCompanies() {
  const { data } = useFetch('/super-admin/companies?page=1&limit=100')
  return data?.items ?? []
}
