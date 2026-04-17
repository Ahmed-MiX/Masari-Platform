import { Link } from 'react-router-dom'
import { useLanguage } from '../hooks/useLanguage'
import logoImage from '../assets/Logo.jpeg'

function BrandLogo({ compact = false, withSubtitle = true, className = '', to = '/home' }) {
  const { isArabic } = useLanguage()
  const sizeClass = compact ? 'h-10' : 'h-16'

  return (
    <Link to={to} className={`inline-flex items-center gap-3 transition-opacity hover:opacity-90 ${className}`}>
      <img src={logoImage} alt="Masari" className={`${sizeClass} w-auto object-contain rounded-xl drop-shadow-sm`} />
      
      {withSubtitle && (
        <span className="hidden sm:block leading-tight border-s-2 border-emerald-300/50 ps-3 py-1">
          <span className="block text-xs font-semibold text-emerald-900 leading-relaxed">
            PSAU Career Guidance<br/>Platform
          </span>
        </span>
      )}
    </Link>
  )
}

export default BrandLogo
