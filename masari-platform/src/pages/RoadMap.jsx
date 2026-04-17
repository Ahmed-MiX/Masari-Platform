import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../hooks/useLanguage.jsx'
import { getCurrentUser } from '../services/auth'
import { guestDataService } from '../services/guestDataService'
import { fetchFields, fetchMajors, fetchRoadmapsForMajor, fetchCurriculumAnalysis } from '../services/roadmapDataService'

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
        {!selectedField && (
          <div className="animate-fadeUp [animation-delay:80ms] mb-8">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              {t('roadmap.selectMajor')}
            </label>
            <select
              value={selectedMajor}
              onChange={(e) => setSelectedMajor(e.target.value)}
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

        {/* Field List */}
        {!selectedField && selectedMajor && roadmaps.length > 0 && (
          <div className="animate-fadeUp [animation-delay:160ms]">
            <h2 className="text-xl font-bold text-slate-900 mb-4">
              {t('roadmap.selectField')}
            </h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {roadmaps.map((roadmap, index) => (
                <button
                  key={roadmap.id}
                  onClick={() => handleSelectField(roadmap)}
                  className="group masari-card p-5 cursor-pointer text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover animate-fadeUp"
                  style={{ animationDelay: `${(index + 2) * 80}ms` }}
                >
                  <h3 className="font-bold text-slate-900 group-hover:text-masari-primary transition-colors">
                    {roadmap.field_name}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 line-clamp-2">
                    {roadmap.introduction}
                  </p>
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
