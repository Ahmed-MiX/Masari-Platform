import { useMemo, useState } from 'react'

function SemesterTree({ courses, collapsedSemesters = [], onToggleSemester, onCourseClick, isArabic, t }) {
  // Group courses by semester
  const coursesBySemester = useMemo(() => {
    const grouped = {}
    courses.forEach(course => {
      const semester = course.semester || 1
      if (!grouped[semester]) grouped[semester] = []
      grouped[semester].push(course)
    })
    return grouped
  }, [courses])

  // Get semester level info
  const getSemesterLevel = (semester) => {
    if (semester <= 2) return {
      name: t('roadmap.foundationLevel'),
      bg: 'bg-masari-primary/10',
      border: 'border-masari-primary/30',
      badge: 'bg-masari-primary/20 text-masari-primary',
    }
    if (semester <= 4) return {
      name: t('roadmap.coreSkillsLevel'),
      bg: 'bg-masari-primary/20',
      border: 'border-masari-primary/50',
      badge: 'bg-masari-primary/40 text-masari-primary',
    }
    if (semester <= 6) return {
      name: t('roadmap.intermediateLevel'),
      bg: 'bg-masari-primary/30',
      border: 'border-masari-primary/70',
      badge: 'bg-masari-primary/60 text-white',
    }
    return {
      name: semester === 8 ? t('roadmap.capstoneLevel') : t('roadmap.advancedLevel'),
      bg: 'bg-masari-primary/40',
      border: 'border-masari-primary/90',
      badge: 'bg-masari-primary text-white',
    }
  }

  const semesters = Object.keys(coursesBySemester).map(Number).sort((a, b) => a - b)

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
      <div className={`flex ${isArabic ? 'flex-col' : 'flex-col'} gap-0`}>
        {semesters.map((semester, index) => {
          const isCollapsed = collapsedSemesters.includes(semester)
          const level = getSemesterLevel(semester)
          const courseCount = coursesBySemester[semester].length

          return (
            <div key={semester} className="relative">
              {/* Semester Card */}
              <div
                className={`rounded-xl border-2 p-5 transition-all duration-150 ${level.bg} ${level.border}`}
              >
                {/* Semester Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`rounded-full px-3 py-1 text-sm font-bold ${level.badge}`}>
                      {t('roadmap.semester')} {semester}
                    </div>
                    <span className="text-sm font-medium text-slate-600">
                      {level.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      • {t('roadmap.coursesInSemester', { count: courseCount })}
                    </span>
                  </div>
                  <button
                    onClick={() => onToggleSemester?.(semester)}
                    className="rounded-lg px-3 py-1 text-sm font-semibold text-masari-primary hover:bg-masari-primary/10 transition-colors"
                    aria-label={isCollapsed ? t('roadmap.expandSemester') : t('roadmap.collapseSemester')}
                  >
                    {isCollapsed ? t('roadmap.expandSemester') : t('roadmap.collapseSemester')}
                  </button>
                </div>

                {/* Course Grid - Collapsible */}
                <div
                  className={`grid gap-3 transition-all duration-150 ${
                    isCollapsed ? 'max-h-0 opacity-0 overflow-hidden' : 'max-h-[2000px] opacity-100'
                  }`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {coursesBySemester[semester].map((course, courseIndex) => (
                      <CourseCard
                        key={course.id || courseIndex}
                        course={course}
                        onClick={() => onCourseClick?.(course)}
                        isArabic={isArabic}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Connector Arrow (except last semester) */}
              {index < semesters.length - 1 && (
                <div className="flex justify-center py-2">
                  <SemesterConnector isArabic={isArabic} />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function CourseCard({ course, onClick, isArabic }) {
  return (
    <div
      onClick={onClick}
      className="rounded-lg border border-slate-200 bg-white p-4 hover:shadow-lg hover:border-masari-primary/50 transition-all duration-200 cursor-pointer group"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          onClick?.()
        }
      }}
    >
      {/* Course Code & Name */}
      <div className="mb-3">
        <p className="font-bold text-masari-primary text-sm mb-1">
          {course.code}
        </p>
        <p className="font-semibold text-slate-900 text-base leading-tight">
          {course.name}
        </p>
      </div>

      {/* Explanation */}
      {course.explanation && (
        <p className="text-sm text-slate-600 mb-3 leading-relaxed">
          {course.explanation}
        </p>
      )}

      {/* Skills */}
      {course.skills && course.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {course.skills.slice(0, 5).map((skill, index) => (
            <span
              key={index}
              className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700"
            >
              {skill}
            </span>
          ))}
          {course.skills.length > 5 && (
            <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-500">
              +{course.skills.length - 5}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

function SemesterConnector({ isArabic }) {
  return (
    <svg
      viewBox="0 0 100 60"
      className="w-full h-16 max-w-[200px]"
      style={{ transform: isArabic ? 'scaleX(-1)' : 'none' }}
    >
      {/* Curved dashed line */}
      <path
        d="M50 5 Q50 20 50 35 Q50 45 50 55"
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
        strokeDasharray="4 4"
        className="text-masari-primary/40"
      />
      
      {/* Arrow head */}
      <path
        d="M45 50 L50 58 L55 50"
        fill="currentColor"
        className="text-masari-primary"
      />
      
      {/* Decorative dots along the path */}
      <circle cx="50" cy="15" r="2" className="text-masari-primary/30 fill-current" />
      <circle cx="50" cy="30" r="2" className="text-masari-primary/30 fill-current" />
    </svg>
  )
}

export default SemesterTree
