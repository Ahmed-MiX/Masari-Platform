import { useLanguage } from '../hooks/useLanguage'

function AILoadingState() {
  const { t, isArabic } = useLanguage()
  
  const steps = [
    isArabic ? 'جاري تحليل الملفات...' : 'Analyzing files...',
    isArabic ? 'استخراج المقررات...' : 'Extracting courses...',
    isArabic ? 'إنشاء الخريطة المهنية...' : 'Generating roadmap...',
  ]
  
  return (
    <div className="rounded-2xl border border-masari-border bg-white p-8 text-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-masari-primary mx-auto" />
      <p className="mt-4 font-semibold text-lg text-slate-900">{steps[0]}</p>
      <div className="mt-2 space-y-1 text-sm text-gray-500">
        <p>{steps[1]}</p>
        <p>{steps[2]}</p>
      </div>
      <p className="mt-4 text-xs text-gray-400">
        {isArabic ? 'قد يستغرق هذا بضع دقائق' : 'This may take a few minutes'}
      </p>
    </div>
  )
}

export default AILoadingState
