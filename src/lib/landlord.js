// Landlord data: from the API, or from the sample data in prototype mode
import { api, apiEnabled } from './api'
import { adaptProperty } from './adapt'
import { findProperty, properties as sample } from '../data/mock'

export async function listProperties() {
  if (!apiEnabled) return sample
  const { properties } = await api('/api/properties')
  return properties.map(adaptProperty)
}

export async function getProperty(id) {
  if (!apiEnabled) return findProperty(id) || null
  try {
    return adaptProperty((await api(`/api/properties/${id}`)).property)
  } catch (err) {
    if (err.status === 404) return null
    throw err
  }
}

export async function addProperty(form) {
  if (!apiEnabled) return { id: 'flat-12' }
  return adaptProperty((await api('/api/properties', { method: 'POST', body: form })).property)
}

export async function listLeases(propertyId) {
  if (!apiEnabled) return null
  return (await api(`/api/properties/${propertyId}/leases`)).leases
}

// Sends the lease, the signed contract and (if chosen) the contract PDF in one form
export async function createLease(propertyId, form) {
  if (!apiEnabled) return null
  const fd = new FormData()
  const fields = { tenantEmail: form.email, tenantPhone: form.phone, start: form.start, end: form.end, rent: form.rent, dueDay: form.due,
    contractKind: form.kind, terms: form.kind === 'standard' ? form.terms : '', signMethod: form.signMethod, signature: form.signature, agree: String(form.agree) }
  for (const [k, v] of Object.entries(fields)) fd.append(k, v ?? '')
  if (form.kind === 'upload' && form.file) fd.append('contractFile', form.file)
  return api(`/api/properties/${propertyId}/leases`, { method: 'POST', body: fd })
}

export const withdrawInvite = (leaseId) => api(`/api/leases/${leaseId}/withdraw`, { method: 'POST' })
export const resendInvite = (leaseId) => api(`/api/leases/${leaseId}/invite`, { method: 'POST' })

export async function landlordSummary() {
  if (!apiEnabled) return null
  return api('/api/dashboard/landlord')
}
