import { useState, useEffect } from 'react'
import { useLanguage } from '../hooks/useLanguage'

function AILoadingState({ mode = 'files' }) {
  const { t, isArabic } = useLanguage()
  const [currentStep, setCurrentStep] = useState(0)
  
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStep(prev => {
        const next = prev + 1
        return next >= (mode === 'curriculum' ? 4 : 3) ? 0 : next
      })
    }, 2000)
    
    return () => clearInterval(interval)
  }, [mode])
  
  const curriculumSteps = [
    { text: isArabic ? 'جاري التحقق من الذاكرة المؤقتة...' : 'Checking cache...', icon: '⚡' },
    { text: isArabic ? 'جاري تحميل المنهج الدراسي...' : 'Loading curriculum...', icon: '📖' },
    { text: isArabic ? 'جاري التحليل بالذكاء الاصطناعي...' : 'Analyzing with AI...', icon: '🤖' },
    { text: isArabic ? 'جاري إنشاء الخريطة المهنية...' : 'Generating roadmap...', icon: '🗺️' },
  ]
  
  const fileSteps = [
    { text: isArabic ? 'جاري تحليل الملفات...' : 'Analyzing files...', icon: '📄' },
    { text: isArabic ? 'استخراج المقررات...' : 'Extracting courses...', icon: '📚' },
    { text: isArabic ? 'إنشاء الخريطة المهنية...' : 'Generating roadmap...', icon: '🗺️' },
  ]
  
  const steps = mode === 'curriculum' ? curriculumSteps : fileSteps
  
  return (
    <div className="rounded-2xl border border-masari-border bg-white p-8 text-center">
      <div className="relative mx-auto mb-4">
        <div className="animate-spin rounded-full h-16 w-16 border-4 border-masari-primary/20 border-t-masari-primary" />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-2xl">{steps[currentStep].icon}</span>
        </div>
      </div>
      
      <p className="font-semibold text-lg text-slate-900 transition-all duration-300">
        {steps[currentStep].text}
      </p>
      
      <div className="mt-3 space-y-1 text-sm text-gray-500">
        {steps.map((step, index) => (
          <p 
            key={index} 
            className={`transition-all duration-300 flex items-center justify-center gap-2 ${
              index === currentStep 
                ? 'text-masari-primary font-semibold' 
                : index < currentStep 
                ? 'text-emerald-600' 
                : 'text-gray-400'
            }`}
          >
            {index < currentStep && (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
            {index === currentStep && (
              <svg className="h-4 w-4 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            )}
            {step.text}
          </p>
        ))}
      </div>
      
      <p className="mt-4 text-xs text-gray-400">
        {mode === 'curriculum' 
          ? (isArabic ? 'قد يستغرق هذا ٣٠-٦٠ ثانية' : 'This may take 30-60 seconds')
          : (isArabic ? 'قد يستغرق هذا ٢٠-٤٠ ثانية' : 'This may take 20-40 seconds')
        }
      </p>
      
      <div className="mt-6 flex justify-center gap-2">
        {steps.map((_, index) => (
          <div
            key={index}
            className={`h-2 rounded-full transition-all duration-300 ${
              index === currentStep
                ? 'w-8 bg-masari-primary'
                : index < currentStep
                ? 'w-4 bg-emerald-500'
                : 'w-2 bg-gray-300'
            }`}
          />
        ))}
      </div>
    </div>
  )
}

export default AILoadingState
