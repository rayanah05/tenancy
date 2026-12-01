// Email texts in English and Arabic
const appUrl = () => (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '')

const verify = (user, token) => {
  const link = `${appUrl()}/verify-email?token=${token}`
  return user.language === 'ar'
    ? { subject: 'فعّل حسابك في Tenancy', text: `مرحباً ${user.name}،\n\nافتح هذا الرابط لتفعيل حسابك:\n${link}\n\nالرابط صالح لمدة 24 ساعة.` }
    : { subject: 'Verify your Tenancy account', text: `Hi ${user.name},\n\nOpen this link to verify your account:\n${link}\n\nThe link works for 24 hours.` }
}

const reset = (user, token) => {
  const link = `${appUrl()}/forgot-password?token=${token}`
  return user.language === 'ar'
    ? { subject: 'إعادة تعيين كلمة المرور', text: `مرحباً ${user.name}،\n\nافتح هذا الرابط لاختيار كلمة مرور جديدة:\n${link}\n\nالرابط صالح لمدة 30 دقيقة. إذا لم تطلب ذلك فتجاهل هذه الرسالة.` }
    : { subject: 'Reset your Tenancy password', text: `Hi ${user.name},\n\nOpen this link to choose a new password:\n${link}\n\nThe link works for 30 minutes. If you didn't ask for this, ignore this email.` }
}

module.exports = { verify, reset }
