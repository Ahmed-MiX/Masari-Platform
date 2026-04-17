import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../hooks/useLanguage.jsx'
import { getCurrentUser } from '../services/auth'
import { guestDataService } from '../services/guestDataService'
import { fetchFields, fetchMajors, fetchRoadmapsForMajor, fetchCurriculumAnalysis } from '../services/roadmapDataService'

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
  const [phase, setPhase] = useState('askKnown')
  const [quizStep, setQuizStep] = useState(0)
  const [quizAnswers, setQuizAnswers] = useState({})
  const [quizSelectedOption, setQuizSelectedOption] = useState('')
  const [quizResult, setQuizResult] = useState('')
  const [sortBy, setSortBy] = useState('overall')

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
        
        if (userProfile.major) {
          const major = majorsData.find(m => m.name === userProfile.major)
          if (major) {
            setSelectedMajor(String(major.id))
          }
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

  const handleSelectField = async (roadmap) => {
    try {
      setSelectedField(roadmap)
      const analysis = await fetchCurriculumAnalysis(roadmap.field_id, roadmap.major_id)
      setCurriculumData(analysis)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleBack = () => {
    setSelectedField(null)
    setCurriculumData(null)
  }

  const handleBackToMajor = () => {
    setSelectedMajor('')
    setRoadmaps([])
    setPhase('askKnown')
    setQuizStep(0)
    setQuizAnswers({})
    setQuizSelectedOption('')
    setQuizResult('')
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
      
      setPhase('careerList')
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

        {/* Major Selection */}
        {!selectedMajor && (
          <div className="animate-fadeUp [animation-delay:80ms] mb-8">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              {t('roadmap.selectMajor')}
            </label>
            <select
              value={selectedMajor}
              onChange={(e) => {
                setSelectedMajor(e.target.value)
                setPhase('askKnown')
              }}
              className="w-full max-w-md rounded-xl border border-masari-border bg-white px-4 py-2.5 text-slate-900 focus:border-masari-primary focus:outline-none focus:ring-2 focus:ring-masari-primary/20"
            >
              <option value="">{isArabic ? 'اختر التخصص' : 'Select a major'}</option>
              {majors.map((major) => (
                <option key={major.id} value={major.id}>
                  {major.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Ask Known */}
        {selectedMajor && phase === 'askKnown' && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-masari-border bg-white p-6 mb-6">
            <h2 className="text-xl font-bold text-slate-900">{t('roadmap.askKnownQuestion')}</h2>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                onClick={() => setPhase('fieldSelect')}
                className="rounded-xl bg-masari-primary px-5 py-2 font-bold text-white hover:bg-masari-accent"
              >
                {t('roadmap.yes')}
              </button>
              <button
                onClick={() => setPhase('quizOffer')}
                className="rounded-xl border border-masari-accent px-5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('roadmap.no')}
              </button>
            </div>
          </div>
        )}

        {/* Quiz Offer */}
        {selectedMajor && phase === 'quizOffer' && (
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
                onClick={() => setPhase('careerList')}
                className="rounded-xl border border-masari-accent px-5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('roadmap.noSkipQuiz')}
              </button>
            </div>
          </div>
        )}

        {/* Quiz */}
        {selectedMajor && phase === 'quiz' && (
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
        {selectedMajor && phase === 'fieldSelect' && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-masari-border bg-white p-6 mb-6">
            <h2 className="text-xl font-bold text-slate-900 mb-2">{t('roadmap.fieldQuestion')}</h2>
            <p className="text-slate-600 mb-4">{t('roadmap.pickField')}</p>
            
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {roadmaps.map((roadmap) => (
                <button
                  key={roadmap.id}
                  onClick={() => {
                    handleSelectField(roadmap)
                    setPhase('careerList')
                  }}
                  className="rounded-xl border border-masari-accent bg-white px-4 py-3 text-left transition hover:border-masari-primary"
                >
                  <p className="font-semibold text-slate-900">{roadmap.field_name}</p>
                </button>
              ))}
            </div>

            <div className="mt-5">
              <button
                onClick={() => setPhase('careerList')}
                className="rounded-xl bg-masari-primary px-5 py-2 font-bold text-white hover:bg-masari-accent"
              >
                {t('roadmap.continueToCareers')}
              </button>
            </div>
          </div>
        )}

        {/* Career List */}
        {selectedMajor && phase === 'careerList' && !selectedField && (
          <div className="animate-fadeUp [animation-delay:160ms]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-xl font-bold text-slate-900">
                {quizResult ? t('roadmap.closestCareers') : t('roadmap.selectField')}
              </h2>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleBackToMajor}
                  className="rounded-lg border border-masari-accent px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
                >
                  {t('roadmap.backToStepOne')}
                </button>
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

        {/* Curriculum View */}
        {selectedField && curriculumData && (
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
                {curriculumData.roadmap.field.name}
              </h2>
              <p className="mt-2 text-slate-600">
                <span className="font-semibold">{t('roadmap.fieldIntroduction')}:</span> {curriculumData.roadmap.field.introduction}
              </p>
              <p className="mt-2 text-slate-600">
                <span className="font-semibold">{t('roadmap.whyImportant')}:</span> {curriculumData.roadmap.field.whyImportant}
              </p>

              {/* Ratings */}
              <div className="mt-4 flex gap-4">
                <div className={`rounded-xl px-4 py-2 ${getGapColor(curriculumData.roadmap.ratings.gap)}`}>
                  <p className="text-xs font-semibold">{t('roadmap.gapRating')}</p>
                  <p className="text-lg font-bold">{curriculumData.roadmap.ratings.gapPercent}%</p>
                </div>
                <div className={`rounded-xl px-4 py-2 ${getAlignmentColor(curriculumData.roadmap.ratings.alignment)}`}>
                  <p className="text-xs font-semibold">{t('roadmap.alignmentRating')}</p>
                  <p className="text-lg font-bold">{curriculumData.roadmap.ratings.alignmentPercent}%</p>
                </div>
              </div>
            </div>

            {/* Curriculum Courses */}
            <div className="rounded-2xl border border-masari-border bg-white p-6 mb-6">
              <h3 className="text-xl font-bold text-slate-900 mb-4">
                {t('roadmap.curriculumCourses')} ({curriculumData.curriculum.totalCourses})
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {curriculumData.curriculum.courses.map((course) => (
                  <div key={course.id} className="rounded-xl border border-slate-200 p-4 hover:border-masari-primary transition-colors">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-bold text-slate-900">{course.code}</p>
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
            {curriculumData.externals.total > 0 && (
              <div className="rounded-2xl border border-masari-border bg-white p-6">
                <h3 className="text-xl font-bold text-slate-900 mb-4">
                  {t('roadmap.externalResources')} ({curriculumData.externals.total})
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {curriculumData.externals.resources.map((resource) => (
                    <div key={resource.id} className="rounded-xl border border-slate-200 p-4">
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
            {curriculumData.recommendations && curriculumData.recommendations.length > 0 && (
              <div className="rounded-2xl border border-masari-primary/30 bg-masari-primary/5 p-6 mt-6">
                <h3 className="text-xl font-bold text-slate-900 mb-4">
                  {t('roadmap.recommendations')}
                </h3>
                <div className="space-y-3">
                  {curriculumData.recommendations.map((rec, index) => (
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
          </div>
        )}

        {!selectedMajor && (
          <div className="animate-fadeUp [animation-delay:160ms] rounded-2xl border border-masari-border bg-white p-8 text-center">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto text-slate-400 mb-4">
              <circle cx="12" cy="12" r="10"/>
              <path d="M12 6v6l4 2"/>
            </svg>
            <h3 className="text-lg font-bold text-slate-900">
              {isArabic ? 'اختر التخصص للبدء' : 'Select a major to get started'}
            </h3>
            <p className="mt-2 text-slate-600">
              {isArabic ? 'اختر تخصصك من القائمة بالأعلى لعرض المجالات المهنية المتاحة' : 'Choose your major from the dropdown above to see available career fields'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default RoadMap
