import { useLocation, useNavigate } from 'react-router-dom'
import { majors } from '../data/careerData'
import { useLanguage } from '../hooks/useLanguage.jsx'

const majorIcons = {
  'Computer Science': 'M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  'Information Systems & IT Management': 'M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4',
  'Computer Engineering': 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
  'Artificial intelligence': 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
}

function Fields() {
  const navigate = useNavigate()
  const location = useLocation()
  const { t, isArabic, tMajor } = useLanguage()
  const suggestions = location.state?.suggestions || []

  const handleSelectMajor = (major) => {
    navigate(`/roadmap?major=${major}`)
  }

  return (
    <div className="min-h-screen px-6 py-10 md:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="animate-fadeUp">
          <span className="masari-chip mb-4">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
            {isArabic ? 'اختيار التخصص' : 'Specialization'}
          </span>
          <h1 className="font-display text-3xl font-bold text-slate-900 md:text-4xl">
            {isArabic ? 'اختر التخصص' : 'Choose a Specialization'}
          </h1>
          <p className="mt-3 text-slate-500 max-w-xl">
            {isArabic ? 'اختر التخصص لعرض الخريطة المهنية الأساسية.' : 'Select a field to see the general roadmap for basics.'}
          </p>
        </div>

        {/* Suggestions */}
        {suggestions.length > 0 && (
          <div className="mt-8 animate-fadeUp [animation-delay:80ms]">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3c7974" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              {isArabic ? 'مقترح لك:' : 'Suggested for you:'}
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {suggestions.map((sugg, index) => (
                <div
                  key={sugg}
                  className={`group cursor-pointer rounded-2xl border-2 p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover ${
                    index === 0 ? 'border-emerald-300 bg-emerald-50' :
                    index === 1 ? 'border-amber-300 bg-amber-50' :
                    'border-rose-300 bg-rose-50'
                  }`}
                  onClick={() => handleSelectMajor(sugg)}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-900">{tMajor(sugg)}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      index === 0 ? 'bg-emerald-200 text-emerald-800' :
                      index === 1 ? 'bg-amber-200 text-amber-800' :
                      'bg-rose-200 text-rose-800'
                    }`}>
                      #{index + 1}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* All Majors */}
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-2 animate-fadeUp [animation-delay:160ms]">
          {majors.map((major, index) => {
            const iconPath = majorIcons[major] || 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253'
            return (
              <div
                key={major}
                className="group masari-card p-5 cursor-pointer flex items-center gap-4 animate-fadeUp hover:-translate-y-1"
                style={{ animationDelay: `${(index + 2) * 80}ms` }}
                onClick={() => handleSelectMajor(major)}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-masari-primary/10 text-masari-primary transition-all duration-300 group-hover:bg-masari-primary group-hover:text-white group-hover:scale-110">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={iconPath}/></svg>
                </div>
                <div className="flex-1">
                  <p className="font-bold text-slate-900 group-hover:text-masari-primary transition-colors">{tMajor(major)}</p>
                  <p className="mt-0.5 text-sm text-slate-500">{isArabic ? 'اضغط للمتابعة' : 'Click to view roadmap'}</p>
                </div>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-300 group-hover:text-masari-primary transition-all group-hover:translate-x-1"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default Fields