import { useLanguage } from '../hooks/useLanguage.jsx'
import { Link } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'

function Landing() {
  const { t } = useLanguage()

  return (
    <div className="relative overflow-hidden">
      {/* Decorative background shapes */}
      <div className="pointer-events-none absolute -left-32 top-20 h-80 w-80 animate-floaty rounded-full bg-masari-primary/8 blur-3xl" />
      <div className="pointer-events-none absolute -right-28 top-48 h-96 w-96 animate-floaty rounded-full bg-masari-secondary/10 blur-3xl [animation-delay:1.2s]" />
      <div className="pointer-events-none absolute left-1/2 bottom-20 h-64 w-64 animate-floaty rounded-full bg-masari-accent/15 blur-3xl [animation-delay:2.4s]" />

      {/* Hero Section */}
      <section className="masari-gradient-hero">
        <div className="mx-auto max-w-6xl px-6 pb-20 pt-10 md:px-10">

          {/* Welcome Banner */}
          <div className="mb-10 animate-fadeUp rounded-2xl border border-masari-accent/60 bg-white/70 p-5 backdrop-blur-sm shadow-card">
            <p className="text-sm font-bold text-masari-primary md:text-base">{t('landing.welcomeHeadline')}</p>
            <p className="mt-1.5 text-sm text-slate-500">{t('landing.welcomeSubline')}</p>
          </div>

          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            {/* Left Content */}
            <div className="max-w-2xl space-y-7 animate-fadeUp">
              <span className="masari-chip">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                {t('landing.badge')}
              </span>

              <h1 className="font-display text-4xl font-extrabold leading-[1.12] text-slate-900 md:text-5xl lg:text-6xl">
                {t('landing.title')}
              </h1>

              <p className="max-w-xl text-lg leading-relaxed text-slate-500">
                {t('landing.subtitle')}
              </p>

              <div className="rounded-2xl border border-masari-primary/20 bg-masari-primary/5 px-5 py-4">
                <p className="text-sm leading-relaxed text-masari-primary font-medium">
                  {t('landing.introMessage')}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-xl border border-masari-border bg-white p-4 shadow-card">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-masari-primary/10 text-masari-primary">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
                  </span>
                  <p className="text-sm font-semibold text-slate-700">{t('landing.welcomeLineOne')}</p>
                </div>
                <div className="flex items-start gap-3 rounded-xl border border-masari-border bg-white p-4 shadow-card">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-masari-secondary/15 text-masari-primary">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                  </span>
                  <p className="text-sm font-semibold text-slate-700">{t('landing.welcomeLineTwo')}</p>
                </div>
              </div>

              <div className="flex flex-col items-center gap-4 pt-2 sm:flex-row sm:justify-start sm:gap-5">
                <Link to="/login" className="masari-btn-primary text-base px-8 py-4 shadow-lg shadow-masari-primary/25">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
                  {t('landing.signInBest')}
                </Link>
                <Link to="/craft-roadmap" className="masari-btn-outline text-base px-8 py-4">
                  {t('landing.primary')}
                </Link>
              </div>

              {/* Stats */}
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { value: '4', label: t('landing.statMajors'), icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' },
                  { value: '12+', label: t('landing.statCareers'), icon: 'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' },
                  { value: '1:1', label: t('landing.statRoadmap'), icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7' },
                ].map((stat) => (
                  <article key={stat.value} className="group rounded-2xl border border-masari-border bg-white p-4 text-center transition-all duration-300 hover:border-masari-accent hover:shadow-card-hover">
                    <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-masari-primary/10 text-masari-primary transition-colors group-hover:bg-masari-primary group-hover:text-white">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={stat.icon}/></svg>
                    </div>
                    <p className="text-2xl font-extrabold text-slate-900">{stat.value}</p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">{stat.label}</p>
                  </article>
                ))}
              </div>
            </div>

            {/* Right — Preview Card */}
            <div className="animate-fadeUp [animation-delay:160ms] lg:pt-3">
              <div className="mx-auto w-full max-w-xl rounded-3xl border border-masari-border bg-white p-6 shadow-elevated">
                <div className="mb-5 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-masari-primary to-[#2d5f5b] p-4">
                  <BrandLogo compact={false} withSubtitle={false} to="/home" />
                  <div className="flex-1" />
                  <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white">{t('landing.preview')}</span>
                </div>
                <p className="text-sm font-semibold text-slate-500">{t('landing.semester')}</p>
                <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
                  {t('landing.course')}
                </h2>
                <div className="mt-5 grid gap-3">
                  <div className="rounded-xl border border-masari-primary/20 bg-masari-primary/5 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-masari-primary">
                      {t('landing.suggestedRole')}
                    </p>
                    <p className="mt-1.5 text-lg font-bold text-slate-900">
                      {t('landing.role')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-masari-secondary/30 bg-masari-secondary/8 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-masari-secondary">
                      {t('landing.gapTitle')}
                    </p>
                    <p className="mt-1.5 font-semibold text-slate-700">
                      {t('landing.gap')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <h3 className="masari-section-title text-center">
            {t('landing.why')}
          </h3>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { title: t('landing.featureOneTitle'), desc: t('landing.featureOneDesc'), icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01', color: 'masari-primary' },
              { title: t('landing.featureTwoTitle'), desc: t('landing.featureTwoDesc'), icon: 'M13 10V3L4 14h7v7l9-11h-7z', color: 'amber-500' },
              { title: t('landing.featureThreeTitle'), desc: t('landing.featureThreeDesc'), icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', color: 'emerald-500' },
            ].map((feature) => (
              <article key={feature.title} className="group masari-card p-6">
                <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-${feature.color}/10 text-${feature.color} transition-transform duration-300 group-hover:scale-110`}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={feature.icon}/></svg>
                </div>
                <h4 className="text-lg font-bold text-slate-900">
                  {feature.title}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {feature.desc}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-gradient-to-br from-masari-primary to-[#2d5f5b] py-16">
        <div className="mx-auto max-w-4xl px-6 text-center md:px-10">
          <h4 className="font-display text-3xl font-bold text-white md:text-4xl">
            {t('landing.ctaTitle')}
          </h4>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/70">
            {t('landing.ctaDesc')}
          </p>
          <Link to="/login" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-8 py-4 font-bold text-masari-primary shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            {t('landing.signInBest')}
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-masari-border bg-white px-6 py-8 md:px-10">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 text-sm text-slate-500 md:flex-row">
          <p>{t('landing.footerOne')}</p>
          <p>{t('landing.footerTwo')}</p>
        </div>
      </footer>
    </div>
  )
}

export default Landing
