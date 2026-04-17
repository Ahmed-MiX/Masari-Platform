import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../hooks/useLanguage.jsx'
import { demoCredentials, getCurrentUser, loginWithDummyData } from '../services/auth'
import BrandLogo from '../components/BrandLogo'

function Login() {
  const navigate = useNavigate()
  const { t, isArabic } = useLanguage()
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    email: '',
    password: '',
  })

  useEffect(() => {
    if (getCurrentUser()) {
      navigate('/dashboard', { replace: true })
    }
  }, [navigate])

  const updateField = (field) => (event) => {
    setForm((previous) => ({ ...previous, [field]: event.target.value }))
  }

  const handleContinue = () => {
    if (!form.email.trim() || !form.password.trim()) {
      setError(t('login.requiredError'))
      return
    }

    const result = loginWithDummyData(form.email, form.password)
    if (!result.ok) {
      setError(
        result.errorCode === 'invalid_domain'
          ? t('login.invalidDomain')
          : t('login.invalidCredentials')
      )
      return
    }

    setError('')
    navigate('/dashboard')
  }

  return (
    <div className="min-h-screen masari-gradient-hero px-5 py-10 md:px-10">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 md:grid-cols-2">
        {/* Left - Branding */}
        <section className="space-y-6 animate-fadeUp">
          <div className="masari-card p-5 inline-block">
            <BrandLogo compact={false} withSubtitle to="/home" />
          </div>
          
          <span className="masari-chip">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            {t('login.badge')}
          </span>
          
          <h1 className="font-display text-4xl font-extrabold leading-tight text-slate-900 md:text-5xl">
            {t('login.heading')}
          </h1>
          
          <p className="max-w-xl text-base text-slate-500 md:text-lg">{t('login.subtitle')}</p>
          
          <div className="rounded-xl border border-masari-primary/20 bg-masari-primary/5 px-4 py-3">
            <p className="text-sm font-medium text-masari-primary">{t('login.welcomePrompt')}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 masari-card p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-masari-primary/10 text-masari-primary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
              </span>
              <p className="text-sm font-semibold text-slate-700">{t('login.featureOne')}</p>
            </div>
            <div className="flex items-start gap-3 masari-card p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-masari-secondary/15 text-masari-primary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
              </span>
              <p className="text-sm font-semibold text-slate-700">{t('login.featureTwo')}</p>
            </div>
          </div>
        </section>

        {/* Right - Login Form */}
        <section className="animate-fadeUp [animation-delay:120ms] rounded-3xl border border-masari-border bg-white p-7 shadow-elevated md:p-9">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-masari-primary/10 text-masari-primary">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">{t('login.cardTitle')}</h2>
              <p className="text-sm text-slate-500">{t('login.subtitle')}</p>
            </div>
          </div>

          <div className="rounded-xl border border-masari-accent/60 bg-masari-accent/15 px-4 py-3 mb-4">
            <p className="text-xs text-slate-600">
              {t('login.allowedEmail')} <span className="font-bold text-masari-primary">name@std.psau.edu.sa</span>
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 mb-5">
            <p className="text-xs text-amber-800">
              {t('login.dummyAccounts')} <span className="font-bold">{demoCredentials.map((item) => item.email).join(' , ')}</span>
              {' | '}{t('login.passwordHint')} <span className="font-bold">psau1234</span>
            </p>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
              <p className="text-sm font-medium text-red-700">{error}</p>
            </div>
          )}

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              handleContinue()
            }}
          >
            <div>
              <label htmlFor="email" className={`mb-1.5 block text-sm font-semibold text-slate-700 ${isArabic ? 'text-right' : ''}`}>
                {t('login.email')}
              </label>
              <input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={updateField('email')}
                placeholder={t('login.emailPlaceholder')}
                className="w-full rounded-xl border border-masari-border bg-masari-deep px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all duration-200 focus:border-masari-primary focus:ring-2 focus:ring-masari-primary/20"
              />
            </div>

            <div>
              <label htmlFor="password" className={`mb-1.5 block text-sm font-semibold text-slate-700 ${isArabic ? 'text-right' : ''}`}>
                {t('login.password')}
              </label>
              <input
                id="password"
                type="password"
                required
                value={form.password}
                onChange={updateField('password')}
                placeholder={t('login.passwordPlaceholder')}
                className="w-full rounded-xl border border-masari-border bg-masari-deep px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all duration-200 focus:border-masari-primary focus:ring-2 focus:ring-masari-primary/20"
              />
            </div>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <button
                type="submit"
                className="masari-btn-primary py-3"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
                {t('login.login')}
              </button>
              <button
                type="button"
                onClick={handleContinue}
                className="masari-btn-outline py-3"
              >
                {t('login.signUp')}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  )
}

export default Login
