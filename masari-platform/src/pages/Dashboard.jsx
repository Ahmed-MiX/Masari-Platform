/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { buildCareerRoadmap, getCareerById, getCurriculumForMajor, getLocalizedCourseTitle, getMajorLabel, getRecommendedCareers, majors } from '../data/careerData'
import { useLanguage } from '../hooks/useLanguage.jsx'
import { getCurrentUser } from '../services/auth'
import { guestDataService } from '../services/guestDataService'
import { listRoadmapProgressForOwner, upsertRoadmapCourseProgress } from '../services/roadmapProgress'

function formatUpdatedAt(isoDate, isArabic) {
  if (!isoDate) {
    return '-'
  }

  try {
    return new Intl.DateTimeFormat(isArabic ? 'ar-SA' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoDate))
  } catch {
    return isoDate
  }
}

/* Reusable icon components */
const IconUser = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
)
const IconMap = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/></svg>
)
const IconBriefcase = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16"/></svg>
)

function Dashboard() {
  const navigate = useNavigate()
  const { t, isArabic, tField, tMajor, tProfile } = useLanguage()
  const authUser = useMemo(() => getCurrentUser(), [])
  const guestData = useMemo(() => (authUser ? null : guestDataService.getGuestData()), [authUser])
  const [selectedRoadmapKey, setSelectedRoadmapKey] = useState('')
  const [activeTab, setActiveTab] = useState('profile')
  const [completedCourseQuery, setCompletedCourseQuery] = useState('')
  const [jobFilter, setJobFilter] = useState('all')
  const [roadmapRefreshTick, setRoadmapRefreshTick] = useState(0)
  const [favoriteRoadmaps] = useState(guestDataService.getFavoriteRoadmaps())
  const [defaultRoadmapCareerId] = useState(guestDataService.getDefaultRoadmap())
  const isGuest = !authUser
  const isLoggedIn = !!authUser

  // Determine profile data source
  const profile = useMemo(() => {
    return isLoggedIn ? authUser?.profile : guestData?.profile || {}
  }, [isLoggedIn, authUser, guestData])

  const university = useMemo(() => tProfile(profile.university ?? 'N/A'), [profile, tProfile])
  const college = useMemo(() => tProfile(profile.college ?? 'N/A'), [profile, tProfile])
  const majorCandidate = useMemo(() => profile.major ?? '', [profile])
  const major = useMemo(() => majors.includes(majorCandidate) ? majorCandidate : 'N/A', [majorCandidate])
  const collegeYear = useMemo(() => tProfile(profile.collegeYear ?? 'N/A'), [profile, tProfile])
  const semesterYear = useMemo(() => tProfile(profile.semesterYear ?? 'N/A'), [profile, tProfile])
  const studentId = useMemo(() => profile.studentId ?? 'N/A', [profile])
  const gpa = useMemo(() => profile.gpa ?? 'N/A', [profile])
  const fullName = useMemo(() => tProfile(profile.fullName ?? (isGuest ? t('dashboard.guestUser') : 'Student')), [profile, isGuest, t, tProfile])

  const recommendedJobs = useMemo(() => {
    return getRecommendedCareers(college, major)
  }, [college, major])

  const defaultRoadmapCareer = useMemo(() => {
    return defaultRoadmapCareerId ? getRecommendedCareers(college, major).find((c) => c.id === defaultRoadmapCareerId) : null
  }, [defaultRoadmapCareerId, college, major])

  const favoriteRoadmapCareers = useMemo(() => {
    if (!favoriteRoadmaps.length) return []
    const allCareers = getRecommendedCareers(college, major)
    return favoriteRoadmaps
      .map((id) => allCareers.find((career) => career.id === id) || getRecommendedCareers(college, major).find((career) => career.id === id))
      .filter(Boolean)
  }, [favoriteRoadmaps, college, major])

  const roadmapOwnerId = isLoggedIn ? authUser.email : 'guest'

  // Load roadmap progress for the current owner, including guest users
  const roadmapProgress = useMemo(() => {
    return listRoadmapProgressForOwner(roadmapOwnerId)
  }, [roadmapOwnerId, roadmapRefreshTick])

  useEffect(() => {
    if (!roadmapProgress.length) {
      setSelectedRoadmapKey('')
      return
    }

    if (!selectedRoadmapKey || !roadmapProgress.some((item) => item.roadmapKey === selectedRoadmapKey)) {
      setSelectedRoadmapKey(roadmapProgress[0].roadmapKey)
    }
  }, [roadmapProgress, selectedRoadmapKey])

  const selectedProgress = useMemo(() => {
    return roadmapProgress.find((item) => item.roadmapKey === selectedRoadmapKey) ?? roadmapProgress[0] ?? null
  }, [roadmapProgress, selectedRoadmapKey])

  const selectedCompletionPercent = useMemo(() => {
    if (!selectedProgress) {
      return 0
    }

    return selectedProgress.completionPercent ?? 0
  }, [selectedProgress])

  const overallCompletion = useMemo(() => {
    const total = roadmapProgress.reduce((sum, item) => sum + (item.totalCourses ?? 0), 0)
    const completed = roadmapProgress.reduce(
      (sum, item) => sum + (item.completedTokens?.length ?? 0),
      0
    )

    if (!total) {
      return 0
    }

    return Math.round((completed / total) * 100)
  }, [roadmapProgress])

  const selectedCompletedCourses = useMemo(() => {
    if (!selectedProgress) {
      return []
    }

    return (selectedProgress.completedTokens ?? []).map((token) => {
      const savedCourse = selectedProgress.courses?.[token]
      if (savedCourse) {
        return savedCourse
      }

      const codeFromToken = token.split(':').pop() || token
      return {
        code: codeFromToken,
        title: codeFromToken,
        titleAr: codeFromToken,
        semesterLabel: '-',
      }
    })
  }, [selectedProgress])

  const roadmapDisplayName = tField(selectedProgress?.careerTitle || selectedProgress?.careerId || '-')
  const roadmapMajor = tMajor(selectedProgress?.major || '-')
  const roadmapUpdatedAt = formatUpdatedAt(selectedProgress?.updatedAt, isArabic)
  const selectedCurriculum = useMemo(() => {
    if (!selectedProgress?.major) {
      return []
    }

    return getCurriculumForMajor(selectedProgress.major)
  }, [selectedProgress?.major])

  const selectedCompletedTokens = useMemo(() => {
    return new Set(selectedProgress?.completedTokens ?? [])
  }, [selectedProgress])

  const selectedCareerDetails = useMemo(() => {
    if (!selectedProgress?.careerId) {
      return null
    }

    return getCareerById(selectedProgress.careerId)
  }, [selectedProgress?.careerId])

  const selectedRoadmapPlan = useMemo(() => {
    if (!selectedProgress || !selectedCareerDetails) {
      return null
    }

    return buildCareerRoadmap(
      {
        major: selectedProgress.major,
        collegeYear: profile.collegeYear,
        semesterYear: profile.semesterYear,
      },
      selectedCareerDetails
    )
  }, [profile.collegeYear, profile.semesterYear, selectedCareerDetails, selectedProgress])

  const gapResourceCourses = useMemo(() => {
    const semesters = selectedRoadmapPlan?.semesters ?? []

    return semesters
      .flatMap((semester) => semester.courses.map((course) => ({
        ...course,
        semesterLabel: semester.label,
      })))
      .filter((course) => course.gapSkills?.length > 0)
      .slice(0, 5)
  }, [selectedRoadmapPlan])

  const selectedCurriculumSemesters = useMemo(() => {
    const grouped = selectedCurriculum.reduce((acc, course) => {
      const key = course.semester ?? 0
      if (!acc[key]) {
        acc[key] = []
      }
      acc[key].push(course)
      return acc
    }, {})

    return Object.entries(grouped)
      .map(([semester, courses]) => ({ semester: Number(semester), courses }))
      .sort((a, b) => a.semester - b.semester)
  }, [selectedCurriculum])

  const handleToggleDashboardCourse = (course) => {
    if (!selectedProgress?.roadmapKey) {
      return
    }

    const courseToken = course.code
    const completed = !selectedCompletedTokens.has(courseToken)

    upsertRoadmapCourseProgress({
      roadmapKey: selectedProgress.roadmapKey,
      ownerId: selectedProgress.ownerId || roadmapOwnerId,
      major: selectedProgress.major,
      careerId: selectedProgress.careerId,
      careerTitle: selectedProgress.careerTitle,
      totalCourses: selectedProgress.totalCourses,
      courseToken,
      courseInfo: {
        code: course.code,
        title: course.title,
        titleAr: course.titleAr,
        semester: course.semester,
        semesterLabel: `Semester ${course.semester}`,
        skills: course.skills || [],
      },
      completed,
    })

    setRoadmapRefreshTick((value) => value + 1)
  }

  const filteredSelectedCompletedCourses = useMemo(() => {
    if (!completedCourseQuery.trim()) {
      return selectedCompletedCourses
    }

    const query = completedCourseQuery.trim().toLowerCase()
    return selectedCompletedCourses.filter((course) => {
      const title = (isArabic ? course.titleAr || course.title : course.title) ?? ''
      const code = course.code ?? ''
      return title.toLowerCase().includes(query) || code.toLowerCase().includes(query)
    })
  }, [completedCourseQuery, isArabic, selectedCompletedCourses])

  // For guests: show a simple welcome message if no saved data
  if (isGuest && !guestData) {
    return (
      <div className="min-h-screen px-6 py-12 md:px-10">
        <div className="mx-auto max-w-6xl">
          <header className="masari-card p-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-masari-primary/10 text-masari-primary">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
            </div>
            <h1 className="font-display text-3xl font-bold text-slate-900 md:text-4xl">
              {t('dashboard.welcomeGuest')}
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-slate-500">
              {t('dashboard.guestIntro')}
            </p>
            <Link to="/craft-roadmap" className="masari-btn-primary mt-6 px-8 py-3.5 text-base">
              {t('dashboard.startCrafting')}
            </Link>
          </header>
        </div>
      </div>
    )
  }

  const openSelectedRoadmap = () => {
    if (!selectedProgress?.careerId) {
      return
    }

    const params = new URLSearchParams({
      major: selectedProgress.major || major,
      college,
      collegeYear,
      semesterYear,
      name: fullName,
      openRoadmap: '1',
      fromDashboard: '1',
    })

    navigate(`/roadmap/${selectedProgress.careerId}?${params.toString()}`)
  }

  const openRoadmapDetailsFromItem = (item) => {
    if (!item?.careerId) {
      return
    }

    const params = new URLSearchParams({
      major: item.major || major,
      college,
      collegeYear,
      semesterYear,
      name: fullName,
      openRoadmap: '1',
      fromDashboard: '1',
    })

    navigate(`/roadmap/${item.careerId}?${params.toString()}`)
  }

  const profileFields = [
    { label: t('dashboard.university'), value: university, icon: '🏛️' },
    { label: t('dashboard.college'), value: college || '-', icon: '🎓' },
    { label: t('dashboard.major'), value: tMajor(major), icon: '📚' },
    { label: t('dashboard.collegeYear'), value: collegeYear, icon: '📅' },
    { label: t('dashboard.semester'), value: semesterYear, icon: '📆' },
    { label: t('dashboard.studentId'), value: studentId, icon: '🪪' },
  ]

  const tabs = [
    { key: 'progress', label: t('dashboard.tabProgress'), icon: <IconMap /> },
    { key: 'careers', label: t('dashboard.tabCareers'), icon: <IconBriefcase /> },
  ]

  return (
    <div className="min-h-screen px-6 py-8 md:px-10">
      <div className="mx-auto max-w-6xl space-y-6">

        {/* ─── Header Card ─── */}
        <header className="masari-card p-6 animate-fadeUp">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="masari-chip mb-3">
                <IconUser />
                {t('dashboard.badge')}
              </span>
              <h1 className="font-display text-3xl font-bold text-slate-900 md:text-4xl">
                {t('dashboard.title')}
              </h1>
              <p className="mt-2 max-w-2xl text-slate-500">
                {t('dashboard.subtitle', { name: fullName })}
              </p>
            </div>
          </div>

          {/* Default Roadmap */}
          {defaultRoadmapCareer && (
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-masari-primary/20 bg-masari-primary/5 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-masari-primary/15 text-masari-primary">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              </div>
              <div>
                <p className="text-sm font-bold text-masari-primary">{t('roadmap.defaultRoadmap')}</p>
                <p className="text-sm text-slate-700">{isArabic && defaultRoadmapCareer.arTitle ? defaultRoadmapCareer.arTitle : defaultRoadmapCareer.title}</p>
                <p className="text-xs text-slate-500">{defaultRoadmapCareer.category}</p>
              </div>
            </div>
          )}

          {/* Favorites */}
          {favoriteRoadmapCareers.length > 0 && (
            <div className="mt-4 rounded-xl border border-masari-border bg-masari-deep p-4">
              <p className="text-sm font-bold text-slate-700">{t('roadmap.favoriteRoadmaps')}</p>
              <ul className="mt-2 space-y-1 text-sm text-slate-500">
                {favoriteRoadmapCareers.map((career) => (
                  <li key={career.id}>• {isArabic && career.arTitle ? career.arTitle : career.title} ({tMajor(career.major)})</li>
                ))}
              </ul>
            </div>
          )}

          {/* Profile Grid */}
          <div className="mt-6 grid gap-2.5 text-sm md:grid-cols-2 xl:grid-cols-3">
            {profileFields.map((field) => (
              <div key={field.label} className="flex items-center gap-3 rounded-xl border border-masari-border bg-masari-deep px-4 py-3 transition-colors hover:border-masari-accent">
                <span className="text-base">{field.icon}</span>
                <div>
                  <p className="text-xs font-semibold text-slate-400">{field.label}</p>
                  <p className="text-sm font-bold text-slate-800">{field.value}</p>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-3 rounded-xl border border-masari-border bg-masari-deep px-4 py-3 md:col-span-2 xl:col-span-3">
              <span className="text-base">📊</span>
              <div className="flex flex-wrap gap-6">
                <div>
                  <p className="text-xs font-semibold text-slate-400">{t('dashboard.gpa')}</p>
                  <p className="text-sm font-bold text-slate-800">{gpa}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-400">{t('dashboard.careerGoal')}</p>
                  <p className="text-sm font-bold text-slate-800">{tProfile(profile.careerGoal || '-')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Roadmap Completion */}
          <div className="mt-5 rounded-xl border border-masari-primary/20 bg-gradient-to-r from-masari-primary/5 to-masari-secondary/5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-masari-primary/15 text-masari-primary">
                  <IconMap />
                </div>
                <p className="text-sm font-bold text-slate-800">{t('dashboard.roadmapCompletion')}</p>
              </div>
              {roadmapProgress.length > 0 && (
                <select
                  value={selectedRoadmapKey}
                  onChange={(event) => setSelectedRoadmapKey(event.target.value)}
                  className="rounded-lg border border-masari-border bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none transition focus:border-masari-primary focus:ring-2 focus:ring-masari-primary/20"
                >
                  {roadmapProgress.map((item) => (
                    <option key={item.roadmapKey} value={item.roadmapKey}>
                      {tField(item.careerTitle || item.careerId || t('dashboard.unnamedRoadmap')) + ` - ${item.completionPercent ?? 0}%`}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {roadmapProgress.length > 0 && (
              <div className="mt-4 rounded-xl border border-masari-border bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-masari-primary">{t('dashboard.savedRoadmaps')}</p>
                <ul className="mt-3 space-y-2">
                  {roadmapProgress.map((item) => {
                    const isCurrent = item.roadmapKey === selectedRoadmapKey
                    return (
                      <li key={item.roadmapKey} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 transition-all ${isCurrent ? 'border-masari-primary/30 bg-masari-primary/5' : 'border-masari-border bg-white hover:border-masari-accent'}`}>
                        <div>
                          <p className={`text-sm font-semibold ${isCurrent ? 'text-masari-primary' : 'text-slate-800'}`}>
                            {tField(item.careerTitle || item.careerId || t('dashboard.unnamedRoadmap'))}
                          </p>
                          <p className="text-xs text-slate-500">{item.completionPercent ?? 0}%</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openRoadmapDetailsFromItem(item)}
                          className="masari-btn-outline px-3 py-1.5 text-xs"
                        >
                          {t('dashboard.openRoadmapDetails')}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            {selectedProgress ? (
              <>
                <div className="mt-4 grid gap-2 text-xs md:grid-cols-3">
                  <div className="rounded-lg border border-masari-border bg-white px-3 py-2">
                    <span className="font-semibold text-slate-500">{t('dashboard.roadmapName')}:</span>
                    <span className="ms-1 font-bold text-slate-800">{roadmapDisplayName}</span>
                  </div>
                  <div className="rounded-lg border border-masari-border bg-white px-3 py-2">
                    <span className="font-semibold text-slate-500">{t('dashboard.roadmapMajor')}:</span>
                    <span className="ms-1 font-bold text-slate-800">{roadmapMajor}</span>
                  </div>
                  <div className="rounded-lg border border-masari-border bg-white px-3 py-2">
                    <span className="font-semibold text-slate-500">{t('dashboard.roadmapLastUpdate')}:</span>
                    <span className="ms-1 font-bold text-slate-800">{roadmapUpdatedAt}</span>
                  </div>
                </div>

                <p className="mt-4 text-sm font-bold text-slate-700">
                  {(selectedProgress.completedTokens?.length ?? 0)}/{selectedProgress.totalCourses ?? 0} — {selectedCompletionPercent}%
                </p>
                <div className="masari-progress mt-2">
                  <div className="masari-progress-bar" style={{ width: `${selectedCompletionPercent}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {t('dashboard.roadmapCompletionHint')}
                  {overallCompletion > 0 ? ` (${t('dashboard.overallCompletion')}: ${overallCompletion}%)` : ''}
                </p>

                {/* Completed courses list */}
                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-masari-primary">{t('dashboard.completedCoursesList')}</p>
                  {selectedCompletedCourses.length > 0 ? (
                    <ul className="mt-2 grid gap-1 text-xs text-slate-600 md:grid-cols-2">
                      {selectedCompletedCourses.map((course) => (
                        <li key={`${course.code}-${course.semesterLabel}`} className="flex items-center gap-2 rounded-lg border border-masari-border bg-white px-3 py-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-emerald-100 text-emerald-600 text-[10px]">✓</span>
                          <span><span className="font-semibold text-slate-800">{course.code}</span> • {isArabic ? course.titleAr || course.title : course.title}{course.semesterLabel ? ` (${course.semesterLabel})` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">{t('dashboard.noCompletedCoursesYet')}</p>
                  )}
                </div>

                {/* Full roadmap courses */}
                <div className="mt-5 masari-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-masari-primary">
                        {isArabic ? 'الخريطة الكاملة للمقررات' : 'Full roadmap courses'}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {isArabic ? 'يمكنك تحديد كل مقرر كمنجز من هنا.' : 'Mark each course to update completion.'}
                      </p>
                    </div>
                    <span className="masari-chip">{selectedCurriculum.length} {isArabic ? 'مقرر' : 'courses'}</span>
                  </div>

                  {selectedCurriculumSemesters.length > 0 ? (
                    <div className="mt-5 space-y-4">
                      {selectedCurriculumSemesters.map((semesterGroup) => (
                        <div key={semesterGroup.semester} className="rounded-xl border border-masari-border bg-masari-deep p-4">
                          <h4 className="text-sm font-bold text-slate-800">
                            {isArabic ? `الفصل ${semesterGroup.semester}` : `Semester ${semesterGroup.semester}`}
                          </h4>
                          <ul className="mt-3 space-y-2">
                            {semesterGroup.courses.map((course) => {
                              const completed = selectedCompletedTokens.has(course.code)
                              return (
                                <li key={course.code} className={`flex items-start gap-3 rounded-xl border px-4 py-3 transition-all ${completed ? 'border-emerald-200 bg-emerald-50/50' : 'border-masari-border bg-white hover:border-masari-accent'}`}>
                                  <input
                                    type="checkbox"
                                    checked={completed}
                                    onChange={() => handleToggleDashboardCourse(course)}
                                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-masari-primary focus:ring-masari-primary/30 cursor-pointer"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className={`text-sm font-semibold ${completed ? 'text-emerald-700 line-through' : 'text-slate-800'}`}>
                                      {course.code} — {getLocalizedCourseTitle(course, isArabic)}
                                    </p>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                      {course.skills?.length ? course.skills.join(' • ') : isArabic ? 'لا توجد مهارات مضافة' : 'No skills listed'}
                                    </p>
                                  </div>
                                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${completed ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                    {completed ? (isArabic ? 'مكتمل' : 'Done') : (isArabic ? 'مفتوح' : 'Open')}
                                  </span>
                                </li>
                              )
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-slate-500">
                      {isArabic ? 'لا توجد خريطة جاهزة لهذا التخصص بعد.' : 'No curriculum available for this major yet.'}
                    </p>
                  )}
                </div>

                {/* Gap Resources */}
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/50 p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-amber-800">{t('dashboard.gapResourcesTitle')}</p>
                      <p className="text-xs text-amber-700">{t('dashboard.gapResourcesHint')}</p>
                    </div>
                  </div>

                  {gapResourceCourses.length > 0 ? (
                    <div className="space-y-3">
                      {gapResourceCourses.map((course) => (
                        <div key={`${course.code}-${course.semester}`} className="rounded-xl border border-amber-200 bg-white p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-slate-800">{course.code} — {getLocalizedCourseTitle(course, isArabic)}</p>
                              <p className="text-xs text-slate-500">{course.semesterLabel}</p>
                            </div>
                            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-700">
                              {t('dashboard.gapMissingSkills')}: {course.gapSkills.join(' • ')}
                            </span>
                          </div>
                          <div className="mt-3">
                            <p className="text-xs font-semibold text-slate-600">{isArabic ? 'الموارد المقترحة' : 'Suggested resources'}</p>
                            {Array.isArray(course.supplemental) && course.supplemental.length > 0 ? (
                              <ul className="mt-2 flex flex-wrap gap-2">
                                {course.supplemental.map((resource) => (
                                  <li key={resource} className="masari-chip text-[11px]">{resource}</li>
                                ))}
                              </ul>
                            ) : (
                              <p className="mt-1 text-xs text-slate-500">{t('dashboard.gapNoResources')}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-amber-700">
                      {isArabic ? 'لا توجد فجوات واضحة الآن.' : 'No clear gaps detected.'}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <p className="mt-4 text-sm font-semibold text-slate-500">{t('dashboard.noRoadmapProgress')}</p>
            )}
          </div>
        </header>

        {/* ─── Tab Navigation ─── */}
        <nav className="flex gap-2 animate-fadeUp [animation-delay:120ms]">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition-all duration-200 ${
                activeTab === tab.key
                  ? 'border-masari-primary bg-masari-primary text-white shadow-md shadow-masari-primary/20'
                  : 'border-masari-border bg-white text-slate-600 hover:border-masari-accent hover:text-masari-primary'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </nav>

        {/* ─── Progress Tab ─── */}
        {activeTab === 'progress' && (
          <section className="masari-card p-6 animate-scaleIn">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">{t('dashboard.progressSectionTitle')}</h2>
                <p className="mt-1 text-sm text-slate-500">{t('dashboard.progressSectionHint')}</p>
              </div>
              <button
                type="button"
                onClick={openSelectedRoadmap}
                disabled={!selectedProgress?.careerId}
                className="masari-btn-primary px-5 py-2.5 text-sm disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0"
              >
                <IconMap />
                {t('dashboard.continueRoadmap')}
              </button>
            </div>

            <div className="mt-5">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                {t('dashboard.completedCoursesList')}
              </label>
              <input
                type="text"
                value={completedCourseQuery}
                onChange={(event) => setCompletedCourseQuery(event.target.value)}
                placeholder={t('dashboard.completedSearchPlaceholder')}
                className="w-full rounded-xl border border-masari-border bg-masari-deep px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-masari-primary focus:ring-2 focus:ring-masari-primary/20"
              />
            </div>

            <div className="mt-4">
              {selectedProgress ? (
                filteredSelectedCompletedCourses.length > 0 ? (
                  <ul className="grid gap-2 text-sm text-slate-700 md:grid-cols-2">
                    {filteredSelectedCompletedCourses.map((course) => (
                      <li key={`${course.code}-${course.semesterLabel}`} className="flex items-center gap-2 rounded-xl border border-masari-border bg-masari-deep px-4 py-3 transition hover:border-masari-accent">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 text-xs">✓</span>
                        <div>
                          <span className="font-semibold text-slate-800">{course.code}</span> — {isArabic ? course.titleAr || course.title : course.title}
                          {course.semesterLabel ? <span className="text-xs text-slate-400 ms-1">({course.semesterLabel})</span> : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">
                    {completedCourseQuery.trim()
                      ? t('dashboard.noCoursesMatchSearch')
                      : t('dashboard.noCompletedCoursesYet')}
                  </p>
                )
              ) : (
                <p className="text-sm text-slate-500">{t('dashboard.noRoadmapProgress')}</p>
              )}
            </div>
          </section>
        )}

        {/* ─── Careers Tab ─── */}
        {activeTab === 'careers' && (
          <>
            <section className="masari-card p-6 animate-scaleIn">
              <h2 className="font-display text-xl font-bold text-slate-900">{t('dashboard.careersSectionTitle')}</h2>
              <p className="mt-2 text-sm text-slate-500">{t('dashboard.careersSectionHint')}</p>
              <div className="mt-4">
                <select
                  value={jobFilter}
                  onChange={(e) => setJobFilter(e.target.value)}
                  className="rounded-xl border border-masari-border bg-masari-deep px-4 py-2.5 text-sm text-slate-700 outline-none transition focus:border-masari-primary focus:ring-2 focus:ring-masari-primary/20"
                >
                  <option value="all">{isArabic ? 'جميع الوظائف' : 'All Jobs'}</option>
                  <option value="major">{isArabic ? 'حسب التخصص' : 'By Specialization'}</option>
                  <option value="interests">{isArabic ? 'حسب الاهتمامات' : 'By Interests'}</option>
                </select>
              </div>
            </section>

            <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 animate-fadeUp [animation-delay:80ms]">
              {recommendedJobs
                .filter((job) => {
                  if (jobFilter === 'major') return job.major === major
                  // For interests, assume some logic, for now show all
                  return true
                })
                .map((job, index) => (
                <article
                  key={job.id}
                  className="group masari-card p-5 animate-fadeUp"
                  style={{ animationDelay: `${index * 60}ms` }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900 group-hover:text-masari-primary transition-colors">{isArabic && job.arTitle ? job.arTitle : job.title}</h2>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-masari-primary/10 text-masari-primary group-hover:bg-masari-primary group-hover:text-white transition-all">
                      <IconBriefcase />
                    </div>
                  </div>
                  
                  {job.priority && (
                    <p className="mt-3 masari-chip">
                      {t('dashboard.applicationPriority')}: {job.priority}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {job.requiredSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg border border-masari-border bg-masari-deep px-2.5 py-1 text-[11px] font-medium text-slate-600"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const params = new URLSearchParams({
                        college,
                        major,
                        university,
                        year: collegeYear,
                      })
                      navigate(`/job/${job.id}?${params.toString()}`)
                    }}
                    className="masari-btn-primary mt-5 w-full py-2.5"
                  >
                    {t('dashboard.applyCareer')}
                  </button>
                </article>
              ))}
            </section>

            {recommendedJobs.length === 0 && (
              <div className="masari-card p-8 text-center">
                <p className="text-slate-500">{t('dashboard.noCareers')}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default Dashboard
