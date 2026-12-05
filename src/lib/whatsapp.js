// WhatsApp buttons: open WhatsApp (app or web) with a ready message. No account or API needed.
// With a phone number the chat opens with that person; without one, WhatsApp asks who to send it to.
export function waLink(phone, text) {
  const digits = String(phone || '').replace(/[^0-9]/g, '')
  // Bahrain numbers saved without the country code (8 digits) get +973
  const intl = digits.length === 8 ? `973${digits}` : digits
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`
}
