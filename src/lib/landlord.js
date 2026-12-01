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

export async function createLease(propertyId, form) {
  if (!apiEnabled) return null
  return (await api(`/api/properties/${propertyId}/leases`, {
    method: 'POST',
    body: { tenantEmail: form.email, start: form.start, end: form.end, rent: Number(form.rent), dueDay: Number(form.due) },
  })).lease
}

export async function landlordSummary() {
  if (!apiEnabled) return null
  return api('/api/dashboard/landlord')
}
