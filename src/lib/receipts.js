// Receipts from the API (live mode). In prototype mode the screens use the sample list in data/mock.js.
import { api } from './api'

// Every receipt on a lease, newest first
export const listReceipts = (leaseId) => api(`/api/leases/${leaseId}/receipts`).then((d) => d.receipts)