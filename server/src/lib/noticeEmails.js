// Emails for a few notifications (optional in the brief): the same news by email, in the user's language,
// with the app's email layout from emails.js. Only sent when the user keeps email reminders on (see notify.js).
const { html, appUrl } = require('./emails')

// '2027-01' reads as "January 2027" or "يناير ٢٠٢٧"
const monthName = (m, ar) => (/^\d{4}-\d{2}$/.test(m || '')
  ? new Date(`${m}-01T00:00:00Z`).toLocaleDateString(ar ? 'ar-BH' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  : m || '')

const STATUS = {
  en: { new: 'New', accepted: 'Accepted', inProgress: 'In progress', fixed: 'Fixed' },
  ar: { new: 'جديد', accepted: 'مقبول', inProgress: 'قيد التنفيذ', fixed: 'تم الإصلاح' },
}

// The subject, the main sentence and the button text of each email, in English and Arabic.
// d holds the notification's values (month and status already in words); p is the property name.
const TEXTS = {
  invite_accepted: {
    en: (d, p) => ({ subject: `${d.name} signed the lease for ${p}`, intro: `${d.name} signed the lease for ${p}. The lease is now active.`, button: 'Open the lease' }),
    ar: (d, p) => ({ subject: `وقّع ${d.name} عقد ${p}`, intro: `وقّع ${d.name} عقد ${p}، وأصبح العقد سارياً.`, button: 'فتح العقد' }),
  },
  rent_confirmed: {
    en: (d, p) => ({ subject: `Rent for ${d.month} confirmed`, intro: `Your landlord confirmed your rent for ${d.month} (${p}). Receipt ${d.receiptNo} is ready.`, button: 'View receipt' }),
    ar: (d, p) => ({ subject: `تم تأكيد إيجار ${d.month}`, intro: `أكّد المؤجر إيجار ${d.month} (${p}). الإيصال رقم ${d.receiptNo} جاهز.`, button: 'عرض الإيصال' }),
  },
  rent_rejected: {
    en: (d, p) => ({ subject: `Your payment proof for ${d.month} was rejected`, intro: `Your landlord could not accept the payment proof for ${d.month} (${p}). Reason: ${d.reason}. Please upload it again.`, button: 'Upload again' }),
    ar: (d, p) => ({ subject: `رُفض إثبات دفع ${d.month}`, intro: `لم يقبل المؤجر إثبات دفع ${d.month} (${p}). السبب: ${d.reason}. يرجى رفعه مرة أخرى.`, button: 'رفع الإثبات مجدداً' }),
  },
  request_updated: {
    en: (d, p) => ({ subject: `Repair request updated: ${d.title}`, intro: `Your repair request "${d.title}" (${p}) is now: ${d.status}.`, button: 'View request' }),
    ar: (d, p) => ({ subject: `تحديث طلب الصيانة: ${d.title}`, intro: `طلب الصيانة "${d.title}" (${p}) حالته الآن: ${d.status}.`, button: 'عرض الطلب' }),
  },
}

const NOTE = {
  en: 'You get these emails because email reminders are on. You can turn them off in Settings.',
  ar: 'تصلك هذه الرسائل لأن تذكيرات البريد مفعّلة. يمكنك إيقافها من الإعدادات.',
}

// The email for one notification, or null for kinds that are not emailed
function noticeEmail(kind, user, data, propertyName, link) {
  const make = TEXTS[kind]
  if (!make) return null
  const ar = user.language === 'ar'
  const lang = ar ? 'ar' : 'en'
  const d = { ...data, month: monthName(data.month, ar), status: STATUS[lang][data.status] || data.status || '' }
  const t = make[lang](d, propertyName || '')
  const url = `${appUrl()}${link || ''}`
  const hello = ar ? `مرحباً ${user.name}،` : `Hi ${user.name},`
  return {
    subject: t.subject,
    text: `${hello}\n\n${t.intro}\n\n${url}\n\n${NOTE[lang]}`,
    html: html({ ar, hello, intro: t.intro, button: t.button, link: url, note: NOTE[lang] }),
  }
}

module.exports = { noticeEmail, EMAIL_KINDS: Object.keys(TEXTS) }