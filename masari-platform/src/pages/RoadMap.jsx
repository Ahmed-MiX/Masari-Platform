import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../hooks/useLanguage.jsx'
import { getCurrentUser } from '../services/auth'
import { guestDataService } from '../services/guestDataService'
import { fetchFields, fetchMajors, fetchCurriculumAnalysis } from '../services/roadmapDataService'
import { generateAIRoadmap, saveAiRoadmapToCache, getAiRoadmapFromCache } from '../services/aiRoadmapService'
import FileUpload from '../components/FileUpload'
import AILoadingState from '../components/AILoadingState'
import MajorRecommendation from '../components/MajorRecommendation'
import SemesterTree from '../components/SemesterTree'

// Quiz category mapping for each field
const fieldToCategory = {
  // Hardware/Computer Engineering (B)
  'Hardware Design Engineer': 'B',
  'Computer Architect': 'B',
  'Digital Logic Design Engineer': 'B',
  'FPGA/ASIC Developer': 'B',
  'Embedded Systems Engineer': 'B',
  'Firmware Engineer': 'B',
  'Microcontroller Programmer': 'B',
  'Systems Integration Engineer': 'B',
  'Robotics Engineer': 'B',
  'Automation Engineer': 'B',
  'Control Systems Engineer': 'B',
  'Industrial Network Engineer': 'B',
  'VLSI Design Engineer': 'B',
  'Integrated Circuit (IC) Designer': 'B',
  'Electronic Design Engineer': 'B',
  'Network Architect': 'B',
  'Telecommunications Engineer': 'B',
  'Network Infrastructure Engineer': 'B',
  'IoT Solutions Engineer': 'B',
  'Sensor Network Developer': 'B',
  
  // Software Engineering (C)
  'Software Engineer / Developer': 'C',
  'Web Developer (Front-End, Back-End, Full-Stack)': 'C',
  'Mobile App Developer (iOS / Android)': 'C',
  'Application Programmer': 'C',
  'Database Administrator (DBA)': 'C',
  'Data Engineer': 'C',
  'Search Engine / Information Retrieval Developer': 'C',
  'Systems Administrator': 'C',
  'Systems Programmer': 'C',
  'IT Operations Manager': 'C',
  'Distributed Systems Engineer': 'C',
  'High-Performance Computing (HPC) Engineer': 'C',
  'Simulation and Modeling Engineer': 'C',
  'Network Engineer': 'C',
  'Network Administrator': 'C',
  'Project Manager (IT/Software)': 'C',
  'Quality Assurance (QA) Engineer': 'C',
  
  // AI/Data Science (D)
  'Artificial Intelligence Engineer': 'D',
  'Machine Learning Engineer': 'D',
  'NLP Scientist / Engineer': 'D',
  'Data Scientist': 'D',
  'Computer Vision Engineer': 'D',
  'Image Processing Specialist': 'D',
  'Multimedia Developer': 'D',
  
  // Cybersecurity (E)
  'Cyber Security Analyst': 'E',
  'Digital Forensics Investigator': 'E',
  'Information Security Specialist': 'E',
  'Disaster Recovery Specialist': 'E',
  'Penetration Tester': 'E',
  'Network Security Engineer': 'E',
  'Security Systems Integrator': 'E',
}

// Quiz category weights (which categories are similar)
const quizCategoryWeights = {
  'B': { 'B': 1, 'C': 0.5, 'E': 0.4 },
  'C': { 'C': 1, 'B': 0.5, 'D': 0.6, 'E': 0.5 },
  'D': { 'D': 1, 'C': 0.7, 'B': 0.4 },
  'E': { 'E': 1, 'C': 0.5, 'B': 0.4 },
}

// Answer to category mapping
const answerToCategory = {
  'A': 'UX/Design',
  'B': 'Hardware',
  'C': 'Software',
  'D': 'AI/Data',
  'E': 'Cybersecurity',
}

// Major options
const MAJOR_OPTIONS = [
  { value: 'Computer Science', label_en: 'Computer Science', label_ar: 'علوم الحاسب', inDatabase: true, dbId: 1 },
  { value: 'Computer Engineering', label_en: 'Computer Engineering', label_ar: 'هندسة الحاسب', inDatabase: true, dbId: 2 },
  { value: 'Software Engineering', label_en: 'Software Engineering', label_ar: 'هندسة البرمجيات', inDatabase: false },
  { value: 'Information Systems', label_en: 'Information Systems', label_ar: 'نظم المعلومات', inDatabase: false },
  { value: 'Other', label_en: 'Other (upload curriculum)', label_ar: 'أخرى (رفع المنهج)', inDatabase: false },
]

function RoadMap() {
  const navigate = useNavigate()
  const { t, isArabic, tField, tMajor, tFieldIntro, tFieldWhy } = useLanguage()
  const authUser = getCurrentUser()
  const guestData = guestDataService.getGuestData()

  const [fields, setFields] = useState([])
  const [majors, setMajors] = useState([])
  const [selectedMajor, setSelectedMajor] = useState('')
  const [selectedField, setSelectedField] = useState(null)
  const [curriculumData, setCurriculumData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Quiz state
  const [phase, setPhase] = useState('quizOffer') // quizOffer, quiz, fieldSelect, majorSelect, upload, aiLoading, roadmapView
  const [quizStep, setQuizStep] = useState(0)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [quizSelectedOption, setQuizSelectedOption] = useState('')
  const [quizResult, setQuizResult] = useState('')
  const [sortBy, setSortBy] = useState('overall')
  
  // AI generation state
  const [hasMajor, setHasMajor] = useState(false)
  const [userMajor, setUserMajor] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [aiGenerating, setAiGenerating] = useState(false)
  const [aiRoadmap, setAiRoadmap] = useState(null)
  const [aiError, setAiError] = useState('')
  const [showRecommendation, setShowRecommendation] = useState(false)
  const [loadingMode, setLoadingMode] = useState('files')
  const [showAllFields, setShowAllFields] = useState(false)
  const [collapsedSemesters, setCollapsedSemesters] = useState([])

  // Get questions from translations
  const questions = useMemo(() => {
    return Array.from({ length: 20 }, (_, i) => ({
      text: t(`quiz.q${i + 1}`),
      options: {
        A: t(`quiz.q${i + 1}a`),
        B: t(`quiz.q${i + 1}b`),
        C: t(`quiz.q${i + 1}c`),
        D: t(`quiz.q${i + 1}d`),
        E: t(`quiz.q${i + 1}e`),
      }
    }))
  }, [t])

  const userProfile = {
    major: authUser?.profile?.major || guestData?.profile?.major || '',
  }

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true)
        const [fieldsData, majorsData] = await Promise.all([
          fetchFields(),
          fetchMajors(),
        ])
        setFields(fieldsData)
        setMajors(majorsData)
        
        // Load cached quiz result if exists
        const cachedQuizResult = guestData?.quiz?.result
        if (cachedQuizResult) {
          setQuizResult(cachedQuizResult)
        }
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const handleSelectField = (field) => {
    setSelectedField(field)
    // Check if user has a major from profile
    if (userProfile.major) {
      setHasMajor(true)
      setUserMajor(userProfile.major)
      // Auto-load if it's CS or CE
      const majorOption = MAJOR_OPTIONS.find(m => m.value === userProfile.major)
      if (majorOption?.inDatabase) {
        loadPrecomputedRoadmap(userProfile.major, field)
      } else {
        setPhase('upload')
      }
    } else {
      // No major - show recommendation first
      setShowRecommendation(true)
      setPhase('majorSelect')
    }
  }

  const handleBack = () => {
    setSelectedField(null)
    setCurriculumData(null)
    setAiRoadmap(null)
  }

  const handleRegenerateWithAI = async () => {
    if (!selectedField || !userMajor) return;
    
    setAiGenerating(true)
    setPhase('aiLoading')
    
    try {
      // Clear cache first
      await fetch(`/api/roadmaps/clear-cache`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fieldId: selectedField.id,
          majorName: userMajor,
          language: isArabic ? 'ar' : 'en',
        }),
      });
      
      // Regenerate with AI
      const analysis = await fetchCurriculumAnalysis(
        selectedField.id,
        MAJOR_OPTIONS.find(m => m.value === userMajor)?.dbId || 1,
        {
          fieldName: selectedField.name,
          majorName: userMajor,
          language: isArabic ? 'ar' : 'en',
        }
      );
      
      setCurriculumData(analysis)
      setPhase('roadmapView')
    } catch (err) {
      setAiError(err.message)
      setPhase('roadmapView')
    } finally {
      setAiGenerating(false)
    }
  }

  const handleBackToFields = () => {
    setSelectedField(null)
    setCurriculumData(null)
    setAiRoadmap(null)
    setPhase('fieldSelect')
  }

  const handleToggleSemester = (semester) => {
    setCollapsedSemesters(prev => 
      prev.includes(semester) 
        ? prev.filter(s => s !== semester)
        : [...prev, semester]
    )
  }

  const handleBackToStart = () => {
    setSelectedField(null)
    setCurriculumData(null)
    setAiRoadmap(null)
    setHasMajor(false)
    setUserMajor('')
    setShowRecommendation(false)
    setPhase('quizOffer')
  }

  // Submit quiz answer
  const submitQuiz = (step, option) => {
    const newAnswers = { ...quizAnswers, [step]: option }
    setQuizAnswers(newAnswers)

    if (step + 1 >= questions.length) {
      // Calculate dominant category
      const computed = Object.entries(newAnswers).reduce((acc, [, value]) => {
        acc[value] = (acc[value] || 0) + 1
        return acc
      }, {})
      const maxOption = Object.entries(computed).sort((a, b) => b[1] - a[1])[0]
      const category = maxOption ? maxOption[0] : 'C'
      
      setQuizResult(category)
      guestDataService.saveQuizResult(category)
      
      setPhase('fieldSelect')
      setQuizStep(0)
      setQuizSelectedOption('')
      setSortBy('quiz')
      return
    }

    setQuizStep(step + 1)
    setQuizSelectedOption(newAnswers[step + 1] || '')
  }

  // Calculate field score based on quiz result
  const calculateFieldScore = (field) => {
    const quizCategory = quizResult || guestData?.quiz?.result
    
    if (!quizCategory) {
      // No quiz taken, return neutral score
      return 0.5
    }

    const fieldCategory = fieldToCategory[field.name] || 'C'
    const quizScore = quizCategoryWeights[quizCategory]?.[fieldCategory] ?? 0.3
    
    return quizScore
  }

  // Sort fields by score
  const sortedFields = useMemo(() => {
    if (!fields.length) return []
    
    const scored = fields.map(field => ({
      ...field,
      score: calculateFieldScore(field),
    }))
    
    return scored.sort((a, b) => b.score - a.score)
  }, [fields, quizResult])

  // Show top 10 or all fields based on user choice
  const topFields = sortedFields.slice(0, 10)
  const displayedFields = quizResult || showAllFields ? sortedFields : topFields

  // Load roadmap with AI-first approach (database fallback)
  const loadPrecomputedRoadmap = async (majorName, currentField = selectedField) => {
    try {
      const majorOption = MAJOR_OPTIONS.find(m => m.value === majorName)
      if (!majorOption?.inDatabase) {
        setPhase('upload')
        return
      }
      
      setLoadingMode('curriculum')
      setPhase('aiLoading')
      
      const analysis = await fetchCurriculumAnalysis(
        currentField.id, 
        majorOption.dbId,
        {
          fieldName: currentField.name,
          majorName: majorOption.value,
          language: isArabic ? 'ar' : 'en',
        }
      )
      
      console.log(`[RoadMap] Loaded roadmap from ${analysis.source || 'database'}`)
      setCurriculumData(analysis)
      setPhase('roadmapView')
    } catch (err) {
      setAiError(err.message)
      setPhase('upload')
    }
  }

  // Handle AI roadmap generation
  const handleAIRoadmapGeneration = async (files) => {
    setAiGenerating(true)
    setLoadingMode('files')
    setPhase('aiLoading')
    setAiError('')
    setUploadedFiles(files)
    
    try {
      const fieldId = selectedField.id
      
      // Check cache first
      const cached = getAiRoadmapFromCache(fieldId, userMajor)
      if (cached) {
        setAiRoadmap(cached)
        setPhase('roadmapView')
        return
      }
      
      // Generate new roadmap
      const roadmap = await generateAIRoadmap({
        field: selectedField.name,
        major: userMajor,
        files,
        language: isArabic ? 'ar' : 'en'
      })
      
      // Save to cache (Layer 1: localStorage via aiRoadmapService)
      // [PATCH-004] Removed redundant guestDataService.saveAiRoadmap()
      // — write-only, never read. Layer 3 (SQLite) handles server-side caching.
      saveAiRoadmapToCache(fieldId, userMajor, roadmap)
      
      setAiRoadmap(roadmap)
      setPhase('roadmapView')
    } catch (error) {
      setAiError(error.message)
      setPhase('upload')
    } finally {
      setAiGenerating(false)
    }
  }

  const handleMajorSelection = (majorValue) => {
    setUserMajor(majorValue)
    const majorOption = MAJOR_OPTIONS.find(m => m.value === majorValue)
    
    if (majorOption?.inDatabase) {
      setSelectedMajor(String(majorOption.dbId))
      loadPrecomputedRoadmap(majorValue)
    } else {
      setPhase('upload')
    }
  }

  const handleAcceptRecommendation = (recommendedMajor) => {
    setHasMajor(true)
    setUserMajor(recommendedMajor)
    setShowRecommendation(false)
    const majorOption = MAJOR_OPTIONS.find(m => m.value === recommendedMajor)
    if (majorOption?.inDatabase) {
      setSelectedMajor(String(majorOption.dbId))
      loadPrecomputedRoadmap(recommendedMajor)
    }
  }

  const handleDeclineRecommendation = () => {
    setShowRecommendation(false)
  }

  const handleBackToMajor = () => {
    setUserMajor('')
    setUploadedFiles([])
    setAiError('')
    setShowRecommendation(false)
    setPhase('majorSelect')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-masari-primary mx-auto"></div>
          <p className="mt-4 text-slate-600">{isArabic ? 'جاري التحميل...' : 'Loading...'}</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen px-6 py-10">
        <div className="mx-auto max-w-2xl rounded-2xl border border-rose-300 bg-rose-50 p-6 text-center">
          <h1 className="text-2xl font-bold text-rose-900">{isArabic ? 'حدث خطأ' : 'Error'}</h1>
          <p className="mt-2 text-rose-700">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-white hover:bg-rose-500"
          >
            {isArabic ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div dir={isArabic ? 'rtl' : 'ltr'} className="min-h-screen bg-masari-deep px-6 py-10 md:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="animate-fadeUp mb-8">
          <h1 className="font-display text-3xl font-bold text-slate-900 md:text-4xl">
            {t('roadmap.curriculumTitle')}
          </h1>
          <p className="mt-3 text-slate-500 max-w-xl">
            {t('roadmap.curriculumSubtitle')}
          </p>
        </div>

        {/* Quiz Offer */}
        {phase === 'quizOffer' && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-masari-border bg-white p-6 mb-6">
            <h2 className="text-xl font-bold text-slate-900">{t('roadmap.quizOfferText')}</h2>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                onClick={() => {
                  setPhase('quiz')
                  setQuizStep(0)
                }}
                className="rounded-xl bg-masari-primary px-5 py-2 font-bold text-white hover:bg-masari-accent"
              >
                {t('roadmap.yesStartQuiz')}
              </button>
              <button
                onClick={() => setPhase('fieldSelect')}
                className="rounded-xl border border-masari-accent px-5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('roadmap.noSkipQuiz')}
              </button>
            </div>
          </div>
        )}

        {/* Quiz */}
        {phase === 'quiz' && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-masari-border bg-white p-6 mb-6">
            <h2 className="text-xl font-bold text-slate-900 mb-2">{t('roadmap.quizTitle')}</h2>
            <p className="text-slate-600 mb-4">{t('roadmap.questionOf', { current: quizStep + 1, total: questions.length })}</p>
            
            <p className="text-slate-800 font-medium">{questions[quizStep].text}</p>
            
            <div className="mt-4 grid gap-2 md:grid-cols-2">
              {Object.entries(questions[quizStep].options).map(([key, value]) => (
                <button
                  key={key}
                  onClick={() => setQuizSelectedOption(key)}
                  className={`rounded-xl border px-4 py-3 text-left transition ${
                    quizSelectedOption === key
                      ? 'border-masari-primary bg-masari-primary/20 text-slate-900'
                      : 'border-masari-accent bg-white text-slate-700 hover:border-masari-primary'
                  }`}
                >
                  <span className="font-bold text-masari-primary">{key}.</span> {value}
                </button>
              ))}
            </div>

            <div className="mt-6 flex items-center gap-3">
              <button
                onClick={() => {
                  if (quizStep === 0) {
                    setPhase('quizOffer')
                    return
                  }
                  const previous = quizStep - 1
                  setQuizStep(previous)
                  setQuizSelectedOption(quizAnswers[previous] || '')
                }}
                className="rounded-xl border border-masari-accent px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('roadmap.back')}
              </button>
              <button
                onClick={() => {
                  if (!quizSelectedOption) return
                  submitQuiz(quizStep, quizSelectedOption)
                }}
                disabled={!quizSelectedOption}
                className="rounded-xl bg-masari-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50 hover:bg-masari-accent"
              >
                {quizStep === questions.length - 1 ? t('roadmap.submit') : t('roadmap.next')}
              </button>
            </div>
          </div>
        )}

        {/* Field Select */}
        {phase === 'fieldSelect' && (
          <div className="animate-fadeUp [animation-delay:160ms]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-xl font-bold text-slate-900">
                {quizResult ? t('roadmap.closestCareers') : t('roadmap.selectField')}
              </h2>
              <div className="flex gap-2">
                {!quizResult && sortedFields.length > 10 && (
                  <button
                    onClick={() => setShowAllFields(!showAllFields)}
                    className="rounded-lg border border-masari-accent px-3 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {showAllFields 
                      ? (isArabic ? 'عرض الأفضل ١٠' : 'Show Top 10') 
                      : (isArabic ? 'عرض الكل' : 'Show All Fields')}
                  </button>
                )}
                <button
                  onClick={() => setPhase('quizOffer')}
                  className="rounded-lg border border-masari-accent px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
                >
                  {t('roadmap.retakeQuiz')}
                </button>
              </div>
            </div>

            {quizResult && (
              <div className="mb-4 rounded-xl bg-masari-primary/10 p-3 text-sm">
                <span className="font-semibold">{isArabic ? 'نتيجتك:' : 'Your result:'}</span> {answerToCategory[quizResult] || (isArabic ? 'متنوع' : 'Mixed')}
                <span className="mx-2">•</span>
                <span className="font-semibold">{isArabic ? 'أفضل التطابقات:' : 'Top matches:'}</span>
              </div>
            )}

            {!quizResult && !showAllFields && (
              <div className="mb-4 rounded-xl bg-blue-50 border border-blue-200 p-3 text-sm text-blue-800">
                <span className="font-semibold">💡</span> {isArabic ? 'عرض أفضل ١٠ مجالات. اضغط على "عرض الكل" لرؤية جميع المجالات.' : `Showing top 10 fields. Click "Show All Fields" to see all ${sortedFields.length} career fields.`}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {displayedFields.map((field, index) => (
                <button
                  key={field.id}
                  onClick={() => handleSelectField(field)}
                  className="group masari-card p-5 cursor-pointer text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover animate-fadeUp"
                  style={{ animationDelay: `${(index + 2) * 80}ms` }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-bold text-slate-900 group-hover:text-masari-primary transition-colors">
                        {tField(field.name)}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                        {tFieldIntro(field.name, field.introduction)}
                      </p>
                    </div>
                    {quizResult && (
                      <div className={`ml-3 rounded-full px-3 py-1 text-sm font-bold ${
                        field.score > 0.7 ? 'text-emerald-600 bg-emerald-50' :
                        field.score > 0.4 ? 'text-amber-600 bg-amber-50' :
                        'text-rose-600 bg-rose-50'
                      }`}>
                        {Math.round(field.score * 100)}%
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Major Selection */}
        {phase === 'majorSelect' && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-masari-border bg-white p-6 mb-6">
            <button
              onClick={handleBackToFields}
              className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-masari-primary"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
              </svg>
              {isArabic ? 'عودة' : 'Back'}
            </button>

            {!userProfile.major ? (
              <>
                {showRecommendation ? (
                  <>
                    <h2 className="text-xl font-bold text-slate-900 mb-4">{t('roadmap.recommendedMajorForYou')}</h2>
                    <MajorRecommendation
                      fieldId={selectedField.id}
                      onAccept={handleAcceptRecommendation}
                      onDecline={handleDeclineRecommendation}
                    />
                  </>
                ) : (
                  <>
                    <h2 className="text-xl font-bold text-slate-900 mb-4">{t('roadmap.selectYourMajor')}</h2>
                    <div className="mt-4">
                      <label className="block text-sm font-semibold text-slate-700 mb-2">
                        {t('roadmap.selectMajor')}
                      </label>
                      <select
                        onChange={(e) => handleMajorSelection(e.target.value)}
                        value={userMajor}
                        className="w-full max-w-md rounded-xl border border-masari-border bg-white px-4 py-2.5 text-slate-900 focus:border-masari-primary focus:outline-none focus:ring-2 focus:ring-masari-primary/20"
                      >
                        <option value="">{isArabic ? 'اختر التخصص' : 'Select your major'}</option>
                        {MAJOR_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {isArabic ? option.label_ar : option.label_en}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <h2 className="text-xl font-bold text-slate-900">{t('roadmap.hasMajor')}</h2>
                
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    onClick={() => setHasMajor(true)}
                    className={`rounded-xl px-5 py-2 font-semibold transition ${
                      hasMajor === true
                        ? 'bg-masari-primary text-white'
                        : 'border border-masari-accent text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t('roadmap.yesHasMajor')}
                  </button>
                  <button
                    onClick={() => setHasMajor(false)}
                    className={`rounded-xl px-5 py-2 font-semibold transition ${
                      hasMajor === false
                        ? 'bg-masari-primary text-white'
                        : 'border border-masari-accent text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t('roadmap.noMajor')}
                  </button>
                </div>

                {hasMajor && (
                  <div className="mt-4">
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      {t('roadmap.selectMajor')}
                    </label>
                    <select
                      onChange={(e) => handleMajorSelection(e.target.value)}
                      value={userMajor}
                      className="w-full max-w-md rounded-xl border border-masari-border bg-white px-4 py-2.5 text-slate-900 focus:border-masari-primary focus:outline-none focus:ring-2 focus:ring-masari-primary/20"
                    >
                      <option value="">{isArabic ? 'اختر التخصص' : 'Select your major'}</option>
                      {MAJOR_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {isArabic ? option.label_ar : option.label_en}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* File Upload */}
        {phase === 'upload' && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-masari-border bg-white p-6 mb-6">
            <button
              onClick={handleBackToMajor}
              className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-masari-primary"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
              </svg>
              {isArabic ? 'عودة' : 'Back'}
            </button>

            <h2 className="text-xl font-bold text-slate-900 mb-2">{t('roadmap.uploadCurriculum')}</h2>
            <p className="text-slate-600 mb-4">{t('roadmap.uploadCurriculumDesc')}</p>
            
            <FileUpload onUpload={handleAIRoadmapGeneration} />
          </div>
        )}

        {/* AI Loading State */}
        {phase === 'aiLoading' && (
          <div className="animate-fadeUp [animation-delay:160ms]">
            <AILoadingState mode={loadingMode} />
          </div>
        )}

        {/* AI Error State */}
        {aiError && phase !== 'upload' && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-rose-300 bg-rose-50 p-6 mb-6">
            <div className="flex items-start gap-3">
              <svg className="h-6 w-6 text-rose-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1">
                <h3 className="font-bold text-rose-900">{t('roadmap.generationFailed')}</h3>
                <p className="mt-1 text-sm text-rose-700">{aiError}</p>
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={() => handleAIRoadmapGeneration(uploadedFiles)}
                    className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
                  >
                    {t('roadmap.retryGeneration')}
                  </button>
                  <a
                    href="mailto:support@masari.edu.sa?subject=AI Roadmap Generation Failed"
                    className="rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    {t('roadmap.contactSupport')}
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Curriculum View or AI Roadmap View */}
        {(phase === 'roadmapView') && (curriculumData || aiRoadmap) && (
          <div className="animate-fadeUp [animation-delay:160ms]">
            {/* Header with Back and Regenerate Buttons */}
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={handleBack}
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-masari-primary"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 12H5M12 19l-7-7 7-7"/>
                </svg>
                {isArabic ? 'عودة' : 'Back'}
              </button>
              
              {/* Regenerate with AI Button */}
              {curriculumData?.source === 'ai-cache' && (
                <button
                  onClick={handleRegenerateWithAI}
                  disabled={aiGenerating}
                  className="inline-flex items-center gap-2 rounded-xl bg-masari-primary/10 px-4 py-2 text-sm font-semibold text-masari-primary hover:bg-masari-primary/20 disabled:opacity-50"
                >
                  <svg className={`h-4 w-4 ${aiGenerating ? 'animate-spin' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
                  </svg>
                  {isArabic ? 'إعادة التوليد بالذكاء الاصطناعي' : 'Regenerate with AI'}
                </button>
              )}
            </div>

            {/* Field Info */}
            <div className="rounded-2xl border border-masari-border bg-white p-6 mb-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h2 className="text-2xl font-bold text-slate-900">
                    {tField(curriculumData?.roadmap.field.name || aiRoadmap?.field?.name || selectedField?.name)}
                  </h2>
                  <p className="mt-2 text-slate-600">
                    <span className="font-semibold">{t('roadmap.fieldIntroduction')}:</span> {tFieldIntro(curriculumData?.roadmap.field.name || aiRoadmap?.field?.name || selectedField?.name, curriculumData?.roadmap.field.introduction || aiRoadmap?.field?.introduction || selectedField?.introduction)}
                  </p>
                  <p className="mt-2 text-slate-600">
                    <span className="font-semibold">{t('roadmap.whyImportant')}:</span> {tFieldWhy(curriculumData?.roadmap.field.name || aiRoadmap?.field?.name || selectedField?.name, curriculumData?.roadmap.field.whyImportant || aiRoadmap?.field?.whyImportant || selectedField?.why_important)}
                  </p>
                </div>
                
                {/* Source Badge */}
                {curriculumData?.source && (
                  <div className={`ml-4 rounded-full px-3 py-1 text-xs font-semibold ${
                    curriculumData.source === 'ai-generated' ? 'bg-emerald-100 text-emerald-700' :
                    curriculumData.source === 'ai-cache' ? 'bg-blue-100 text-blue-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {curriculumData.source === 'ai-generated' ? (isArabic ? '✨ مُنشأ بالذكاء الاصطناعي' : '✨ AI Generated') :
                     curriculumData.source === 'ai-cache' ? (isArabic ? '⚡ محفوظ مسبقاً' : '⚡ AI Cached') :
                     (isArabic ? '💾 قاعدة البيانات' : '💾 Database')}
                  </div>
                )}
              </div>

              {/* Ratings */}
              <div className="mt-4 flex gap-4">
                <div className={`rounded-xl px-4 py-2 ${
                  (curriculumData?.roadmap.ratings.gap || aiRoadmap?.gap_rating || 0) < 0.33 ? 'text-emerald-600 bg-emerald-50' :
                  (curriculumData?.roadmap.ratings.gap || aiRoadmap?.gap_rating || 0) < 0.66 ? 'text-amber-600 bg-amber-50' :
                  'text-rose-600 bg-rose-50'
                }`}>
                  <p className="text-xs font-semibold">{t('roadmap.gapRating')}</p>
                  <p className="text-lg font-bold">{Math.round((curriculumData?.roadmap.ratings.gapPercent || aiRoadmap?.gap_rating * 100 || 0))}%</p>
                </div>
                <div className={`rounded-xl px-4 py-2 ${
                  (curriculumData?.roadmap.ratings.alignment || aiRoadmap?.alignment_rating || 0) > 0.66 ? 'text-emerald-600 bg-emerald-50' :
                  (curriculumData?.roadmap.ratings.alignment || aiRoadmap?.alignment_rating || 0) > 0.33 ? 'text-amber-600 bg-amber-50' :
                  'text-rose-600 bg-rose-50'
                }`}>
                  <p className="text-xs font-semibold">{t('roadmap.alignmentRating')}</p>
                  <p className="text-lg font-bold">{Math.round((curriculumData?.roadmap.ratings.alignmentPercent || aiRoadmap?.alignment_rating * 100 || 0))}%</p>
                </div>
              </div>
            </div>

            {/* Semester Tree */}
            <SemesterTree
              courses={curriculumData?.curriculum.courses || aiRoadmap?.courses || []}
              collapsedSemesters={collapsedSemesters}
              onToggleSemester={handleToggleSemester}
              onCourseClick={(course) => console.log('Course clicked:', course)}
              isArabic={isArabic}
              t={t}
            />

            {/* External Resources */}
            {(curriculumData?.externals.total || aiRoadmap?.externals?.length) > 0 && (
              <div className="rounded-2xl border border-masari-border bg-white p-6">
                <h3 className="text-xl font-bold text-slate-900 mb-4">
                  {t('roadmap.externalResources')} ({curriculumData?.externals.total || aiRoadmap?.externals?.length || 0})
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {(curriculumData?.externals.resources || aiRoadmap?.externals || []).map((resource, index) => (
                    <div key={resource.id || index} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          resource.type === 'certification' ? 'bg-emerald-100 text-emerald-800' :
                          resource.type === 'course' ? 'bg-blue-100 text-blue-800' :
                          'bg-purple-100 text-purple-800'
                        }`}>
                          {resource.type === 'certification' ? (isArabic ? 'شهادة' : 'certification') :
                           resource.type === 'course' ? (isArabic ? 'دورة' : 'course') :
                           (isArabic ? 'مشروع' : resource.type)}
                        </span>
                        <p className="font-semibold text-slate-900">{resource.name}</p>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">
                        {resource.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {(curriculumData?.recommendations || aiRoadmap?.recommendations) && (curriculumData?.recommendations || aiRoadmap?.recommendations).length > 0 && (
              <div className="rounded-2xl border border-masari-primary/30 bg-masari-primary/5 p-6 mt-6">
                <h3 className="text-xl font-bold text-slate-900 mb-4">
                  {t('roadmap.recommendations')}
                </h3>
                <div className="space-y-3">
                  {(curriculumData?.recommendations || aiRoadmap?.recommendations || []).map((rec, index) => (
                    <div key={index} className="flex items-start gap-3">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-masari-primary mt-0.5 shrink-0">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <p className="text-slate-700">{rec.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Disclaimer */}
            {aiRoadmap && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 mt-6">
                <p className="text-sm text-amber-800">
                  <span className="font-semibold">⚠️</span> {t('roadmap.aiRoadmapDisclaimer')}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Initial State - Quiz Offer */}
        {phase === 'quizOffer' && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-masari-border bg-white p-8 text-center">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto text-slate-400 mb-4">
              <circle cx="12" cy="12" r="10"/>
              <path d="M12 6v6l4 2"/>
            </svg>
            <h3 className="text-lg font-bold text-slate-900">
              {isArabic ? 'ابدأ باختبار المهنة لاكتشاف المجالات المناسبة لك' : 'Start with the career quiz to discover fields that match your interests'}
            </h3>
            <p className="mt-2 text-slate-600">
              {isArabic ? 'أو اختر تخطي الاختبار واستعراض المجالات مباشرة' : 'Or skip the quiz and browse fields directly'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default RoadMap
