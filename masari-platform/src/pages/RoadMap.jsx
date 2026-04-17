import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../hooks/useLanguage.jsx'
import { getCurrentUser } from '../services/auth'
import { guestDataService } from '../services/guestDataService'
import { fetchFields, fetchMajors, fetchRoadmapsForMajor, fetchCurriculumAnalysis } from '../services/roadmapDataService'
import { generateAIRoadmap, saveAiRoadmapToCache, getAiRoadmapFromCache } from '../services/aiRoadmapService'
import FileUpload from '../components/FileUpload'
import AILoadingState from '../components/AILoadingState'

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
  const { t, isArabic } = useLanguage()
  const authUser = getCurrentUser()
  const guestData = guestDataService.getGuestData()

  const [fields, setFields] = useState([])
  const [majors, setMajors] = useState([])
  const [selectedMajor, setSelectedMajor] = useState('')
  const [selectedField, setSelectedField] = useState(null)
  const [roadmaps, setRoadmaps] = useState([])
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
        
        // Load cached AI roadmap if exists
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

  useEffect(() => {
    if (!selectedMajor) return

    async function loadRoadmaps() {
      try {
        const roadmapData = await fetchRoadmapsForMajor(selectedMajor)
        setRoadmaps(roadmapData)
      } catch (err) {
        setError(err.message)
      }
    }
    loadRoadmaps()
  }, [selectedMajor])

  const handleSelectField = (roadmap) => {
    setSelectedField(roadmap)
    setPhase('majorSelect')
  }

  const handleBack = () => {
    setSelectedField(null)
    setCurriculumData(null)
    setAiRoadmap(null)
  }

  const handleBackToFields = () => {
    setSelectedField(null)
    setCurriculumData(null)
    setAiRoadmap(null)
    setPhase('fieldSelect')
  }

  const handleBackToMajor = () => {
    setSelectedMajor('')
    setRoadmaps([])
    setPhase('quizOffer')
    setQuizStep(0)
    setQuizAnswers({})
    setQuizSelectedOption('')
    setHasMajor(false)
    setUserMajor('')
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

  // Calculate field score based on quiz result and DB ratings
  const calculateFieldScore = (roadmap) => {
    const quizCategory = quizResult || guestData?.quiz?.result
    
    if (!quizCategory) {
      // No quiz taken, use DB ratings only
      return 0.5 * roadmap.alignment_rating + 0.5 * (1 - roadmap.gap_rating)
    }

    const fieldCategory = fieldToCategory[roadmap.field_name] || 'C'
    const quizScore = quizCategoryWeights[quizCategory]?.[fieldCategory] ?? 0.3
    const dbScore = 0.5 * roadmap.alignment_rating + 0.5 * (1 - roadmap.gap_rating)
    
    // Combined: 40% quiz + 60% DB
    return 0.4 * quizScore + 0.6 * dbScore
  }

  // Sort roadmaps by score
  const sortedRoadmaps = useMemo(() => {
    if (!roadmaps.length) return []
    
    const scored = roadmaps.map(roadmap => ({
      ...roadmap,
      score: calculateFieldScore(roadmap),
    }))
    
    return scored.sort((a, b) => b.score - a.score)
  }, [roadmaps, quizResult])

  // Show top 10 in career list
  const topRoadmaps = sortedRoadmaps.slice(0, 10)

  const getGapLabel = (gapRating) => {
    if (gapRating < 0.33) return t('roadmap.lowGap')
    if (gapRating < 0.66) return t('roadmap.mediumGap')
    return t('roadmap.highGap')
  }

  const getAlignmentLabel = (alignmentRating) => {
    if (alignmentRating < 0.33) return t('roadmap.lowAlignment')
    if (alignmentRating < 0.66) return t('roadmap.mediumAlignment')
    return t('roadmap.highAlignment')
  }

  const getGapColor = (gapRating) => {
    if (gapRating < 0.33) return 'text-emerald-600 bg-emerald-50'
    if (gapRating < 0.66) return 'text-amber-600 bg-amber-50'
    return 'text-rose-600 bg-rose-50'
  }

  const getAlignmentColor = (alignmentRating) => {
    if (alignmentRating > 0.66) return 'text-emerald-600 bg-emerald-50'
    if (alignmentRating > 0.33) return 'text-amber-600 bg-amber-50'
    return 'text-rose-600 bg-rose-50'
  }

  const getScoreColor = (score) => {
    if (score > 0.7) return 'text-emerald-600 bg-emerald-50'
    if (score > 0.4) return 'text-amber-600 bg-amber-50'
    return 'text-rose-600 bg-rose-50'
  }

  // Load precomputed roadmap for CS/CE
  const loadPrecomputedRoadmap = async (majorName) => {
    try {
      const majorOption = MAJOR_OPTIONS.find(m => m.value === majorName)
      if (!majorOption?.inDatabase) return
      
      const analysis = await fetchCurriculumAnalysis(selectedField.field_id, majorOption.dbId)
      setCurriculumData(analysis)
      setPhase('roadmapView')
    } catch (err) {
      setError(err.message)
    }
  }

  // Handle AI roadmap generation
  const handleAIRoadmapGeneration = async (files) => {
    setAiGenerating(true)
    setAiError('')
    setUploadedFiles(files)
    
    try {
      const majorOption = MAJOR_OPTIONS.find(m => m.value === userMajor)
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
        field: selectedField.field_name,
        major: userMajor,
        files,
        language: isArabic ? 'ar' : 'en'
      })
      
      // Save to cache
      saveAiRoadmapToCache(fieldId, userMajor, roadmap)
      guestDataService.saveAiRoadmap(fieldId, userMajor, roadmap)
      
      setAiRoadmap(roadmap)
      setPhase('roadmapView')
    } catch (error) {
      setAiError(error.message)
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
              <button
                onClick={() => setPhase('quizOffer')}
                className="rounded-lg border border-masari-accent px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
              >
                {t('roadmap.retakeQuiz')}
              </button>
            </div>

            {quizResult && (
              <div className="mb-4 rounded-xl bg-masari-primary/10 p-3 text-sm">
                <span className="font-semibold">{isArabic ? 'نتيجتك:' : 'Your result:'}</span> {answerToCategory[quizResult] || 'Mixed'}
                <span className="mx-2">•</span>
                <span className="font-semibold">{isArabic ? 'أفضل التطابقات:' : 'Top matches:'}</span>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {topRoadmaps.map((roadmap, index) => (
                <button
                  key={roadmap.id}
                  onClick={() => handleSelectField(roadmap)}
                  className="group masari-card p-5 cursor-pointer text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover animate-fadeUp"
                  style={{ animationDelay: `${(index + 2) * 80}ms` }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-bold text-slate-900 group-hover:text-masari-primary transition-colors">
                        {roadmap.field_name}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                        {roadmap.introduction}
                      </p>
                    </div>
                    <div className={`ml-3 rounded-full px-3 py-1 text-sm font-bold ${getScoreColor(roadmap.score)}`}>
                      {Math.round(roadmap.score * 100)}%
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${getGapColor(roadmap.gap_rating)}`}>
                      {getGapLabel(roadmap.gap_rating)}
                    </span>
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${getAlignmentColor(roadmap.alignment_rating)}`}>
                      {getAlignmentLabel(roadmap.alignment_rating)}
                    </span>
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
            <AILoadingState />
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
            {/* Back Button */}
            <button
              onClick={handleBack}
              className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-masari-primary"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
              </svg>
              {isArabic ? 'عودة' : 'Back'}
            </button>

            {/* Field Info */}
            <div className="rounded-2xl border border-masari-border bg-white p-6 mb-6">
              <h2 className="text-2xl font-bold text-slate-900">
                {curriculumData?.roadmap.field.name || aiRoadmap?.field?.name || selectedField?.field_name}
              </h2>
              <p className="mt-2 text-slate-600">
                <span className="font-semibold">{t('roadmap.fieldIntroduction')}:</span> {curriculumData?.roadmap.field.introduction || aiRoadmap?.field?.introduction || selectedField?.introduction}
              </p>
              <p className="mt-2 text-slate-600">
                <span className="font-semibold">{t('roadmap.whyImportant')}:</span> {curriculumData?.roadmap.field.whyImportant || aiRoadmap?.field?.whyImportant || selectedField?.why_important}
              </p>

              {/* Ratings */}
              <div className="mt-4 flex gap-4">
                <div className={`rounded-xl px-4 py-2 ${getGapColor(curriculumData?.roadmap.ratings.gap || aiRoadmap?.gap_rating || 0)}`}>
                  <p className="text-xs font-semibold">{t('roadmap.gapRating')}</p>
                  <p className="text-lg font-bold">{Math.round((curriculumData?.roadmap.ratings.gapPercent || aiRoadmap?.gap_rating * 100 || 0))}%</p>
                </div>
                <div className={`rounded-xl px-4 py-2 ${getAlignmentColor(curriculumData?.roadmap.ratings.alignment || aiRoadmap?.alignment_rating || 0)}`}>
                  <p className="text-xs font-semibold">{t('roadmap.alignmentRating')}</p>
                  <p className="text-lg font-bold">{Math.round((curriculumData?.roadmap.ratings.alignmentPercent || aiRoadmap?.alignment_rating * 100 || 0))}%</p>
                </div>
              </div>
            </div>

            {/* Courses */}
            <div className="rounded-2xl border border-masari-border bg-white p-6 mb-6">
              <h3 className="text-xl font-bold text-slate-900 mb-4">
                {t('roadmap.curriculumCourses')} ({curriculumData?.curriculum.totalCourses || aiRoadmap?.courses?.length || 0})
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {(curriculumData?.curriculum.courses || aiRoadmap?.courses || []).map((course, index) => (
                  <div key={course.id || index} className="rounded-xl border border-slate-200 p-4 hover:border-masari-primary transition-colors">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-bold text-slate-900">{course.code || `Course ${index + 1}`}</p>
                        <p className="text-sm text-slate-600">{course.name}</p>
                      </div>
                    </div>
                    {course.explanation && (
                      <p className="mt-2 text-xs text-slate-500">
                        {course.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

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
                          {resource.type}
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

        {/* Initial State - No Major Selected */}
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
