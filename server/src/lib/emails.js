// Email texts in English and Arabic. Each email has a plain text version and an HTML version
// with a button, so the link is easy to tap in any mail app.
const appUrl = () => (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// A simple, mail-safe layout: table based, inline styles, one blue button
function html({ ar, hello, intro, button, link, note }) {
  const dir = ar ? 'rtl' : 'ltr'
  const align = ar ? 'right' : 'left'
  const font = ar ? "Tahoma,'Segoe UI',Arial,sans-serif" : "'Segoe UI',Arial,sans-serif"
  const fallback = ar ? 'إذا لم يعمل الزر، انسخ هذا الرابط في المتصفح:' : "If the button doesn't work, copy this link into your browser:"
  return `<!DOCTYPE html><html lang="${ar ? 'ar' : 'en'}" dir="${dir}"><body style="margin:0;padding:0;background:#F3F6FB">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F6FB;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px;font-family:${font};color:#1B2230;text-align:${align}" dir="${dir}">
<tr><td style="font-size:26px;font-weight:800;color:#1B2230;padding-bottom:24px">Tenancy</td></tr>
<tr><td style="font-size:16px;line-height:1.6;padding-bottom:8px">${escape(hello)}</td></tr>
<tr><td style="font-size:16px;line-height:1.6;padding-bottom:24px">${escape(intro)}</td></tr>
<tr><td style="padding-bottom:24px"><a href="${escape(link)}" style="display:inline-block;background:#2C4F9E;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:12px">${escape(button)}</a></td></tr>
<tr><td style="font-size:14px;line-height:1.6;color:#5B6577;padding-bottom:16px">${escape(note)}</td></tr>
<tr><td style="font-size:12px;line-height:1.6;color:#5B6577;border-top:1px solid #E3E9F3;padding-top:16px">${fallback}<br><a href="${escape(link)}" style="color:#2C4F9E;word-break:break-all">${escape(link)}</a></td></tr>
</table></td></tr></table></body></html>`
}

const verify = (user, token) => {
  const link = `${appUrl()}/verify-email?token=${token}`
  if (user.language === 'ar') {
    const parts = { ar: true, hello: `مرحباً ${user.name}،`, intro: 'اضغط الزر أدناه لتفعيل حسابك في Tenancy.', button: 'تفعيل حسابي', link, note: 'الرابط صالح لمدة 24 ساعة.' }
    return { subject: 'فعّل حسابك في Tenancy', text: `مرحباً ${user.name}،\n\nافتح هذا الرابط لتفعيل حسابك:\n${link}\n\nالرابط صالح لمدة 24 ساعة.`, html: html(parts) }
  }
  const parts = { ar: false, hello: `Hi ${user.name},`, intro: 'Press the button below to verify your Tenancy account.', button: 'Verify my account', link, note: 'The link works for 24 hours.' }
  return { subject: 'Verify your Tenancy account', text: `Hi ${user.name},\n\nOpen this link to verify your account:\n${link}\n\nThe link works for 24 hours.`, html: html(parts) }
}

const reset = (user, token) => {
  const link = `${appUrl()}/forgot-password?token=${token}`
  if (user.language === 'ar') {
    const parts = { ar: true, hello: `مرحباً ${user.name}،`, intro: 'اضغط الزر أدناه لاختيار كلمة مرور جديدة.', button: 'اختيار كلمة مرور جديدة', link, note: 'الرابط صالح لمدة 30 دقيقة. إذا لم تطلب ذلك فتجاهل هذه الرسالة.' }
    return { subject: 'إعادة تعيين كلمة المرور', text: `مرحباً ${user.name}،\n\nافتح هذا الرابط لاختيار كلمة مرور جديدة:\n${link}\n\nالرابط صالح لمدة 30 دقيقة. إذا لم تطلب ذلك فتجاهل هذه الرسالة.`, html: html(parts) }
  }
  const parts = { ar: false, hello: `Hi ${user.name},`, intro: 'Press the button below to choose a new password.', button: 'Choose a new password', link, note: "The link works for 30 minutes. If you didn't ask for this, ignore this email." }
  return { subject: 'Reset your Tenancy password', text: `Hi ${user.name},\n\nOpen this link to choose a new password:\n${link}\n\nThe link works for 30 minutes. If you didn't ask for this, ignore this email.`, html: html(parts) }
}

module.exports = { verify, reset, html, appUrl }
