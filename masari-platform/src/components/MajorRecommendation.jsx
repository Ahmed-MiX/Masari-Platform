import { useEffect, useState } from 'react'
import { useLanguage } from '../hooks/useLanguage'
import { fetchMajorRecommendation } from '../services/aiRoadmapService'

function MajorRecommendation({ fieldId, onAccept, onDecline }) {
  const { t, isArabic, tMajor } = useLanguage()
  const [recommendation, setRecommendation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadRecommendation() {
      try {
        setLoading(true)
        const rec = await fetchMajorRecommendation(fieldId)
        setRecommendation(rec)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    loadRecommendation()
  }, [fieldId])

  if (loading) {
    return (
      <div className="rounded-2xl border border-masari-border bg-white p-6 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-masari-primary mx-auto"></div>
        <p className="mt-3 text-slate-600">{isArabic ? 'جاري التحليل...' : 'Analyzing...'}</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4">
        <p className="text-rose-700">{error}</p>
        <button
          onClick={onDecline}
          className="mt-3 text-sm font-semibold text-rose-600 hover:underline"
        >
          {isArabic ? 'اختر تخصص يدوياً' : 'Choose major manually'}
        </button>
      </div>
    )
  }

  if (!recommendation) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
        <p className="text-amber-800">{isArabic ? 'لا يوجد توصية متاحة' : 'No recommendation available'}</p>
        <button
          onClick={onDecline}
          className="mt-3 text-sm font-semibold text-amber-600 hover:underline"
        >
          {isArabic ? 'اختر تخصص يدوياً' : 'Choose major manually'}
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-masari-primary/30 bg-gradient-to-br from-masari-primary/5 to-white p-6">
      <div className="flex items-start gap-3 mb-4">
        <div className="rounded-full bg-masari-primary/20 p-2">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-masari-primary">
            <path d="M12 2L2 7l10 5 10-5-10-5z"/>
            <path d="M2 17l10 5 10-5"/>
            <path d="M2 12l10 5 10-5"/>
          </svg>
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">{t('roadmap.recommendedMajor')}</h3>
          <p className="text-sm text-slate-600">{isArabic && recommendation.reason_ar ? recommendation.reason_ar : recommendation.reason}</p>
        </div>
      </div>

      {/* Recommended Major Card */}
      <div className="rounded-xl border-2 border-masari-primary bg-white p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xl font-bold text-slate-900">{tMajor(recommendation.recommended.major)}</h4>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700">
            {Math.round(recommendation.recommended.score * 100)}% {isArabic ? 'تطابق' : 'match'}
          </span>
        </div>
        
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500 mb-1">{t('roadmap.alignmentRating')}</p>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${Math.round(recommendation.recommended.alignment * 100)}%` }}
                />
              </div>
              <span className="text-sm font-bold text-slate-900">
                {Math.round(recommendation.recommended.alignment * 100)}%
              </span>
            </div>
          </div>
          
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500 mb-1">{t('roadmap.gapRating')}</p>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-rose-500 rounded-full"
                  style={{ width: `${Math.round(recommendation.recommended.gap * 100)}%` }}
                />
              </div>
              <span className="text-sm font-bold text-slate-900">
                {Math.round(recommendation.recommended.gap * 100)}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Alternative Major (if available) */}
      {recommendation.alternative && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 mb-1">{t('roadmap.alternativeMajor')}</p>
              <h4 className="font-semibold text-slate-900">{tMajor(recommendation.alternative.major)}</h4>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-700">
              {Math.round(recommendation.alternative.score * 100)}% {isArabic ? 'تطابق' : 'match'}
            </span>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => onAccept(recommendation.recommended.major)}
          className="flex-1 rounded-xl bg-masari-primary px-4 py-2 font-bold text-white transition hover:bg-masari-accent"
        >
          {t('roadmap.useRecommendedMajor')}
        </button>
        <button
          onClick={onDecline}
          className="rounded-xl border border-masari-accent px-4 py-2 font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {t('roadmap.chooseDifferentMajor')}
        </button>
      </div>
    </div>
  )
}

export default MajorRecommendation
