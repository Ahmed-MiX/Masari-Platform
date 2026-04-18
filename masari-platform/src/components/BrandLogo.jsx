import { Link } from 'react-router-dom'
import { useLanguage } from '../hooks/useLanguage'
import logoImage from '../assets/Logo.jpeg'

function BrandLogo({ compact = false, withSubtitle = true, className = '', to = '/home' }) {
  const { isArabic } = useLanguage()
  const sizeClass = compact ? 'h-10' : 'h-14'

  return (
    <Link to={to} className={`inline-flex items-center gap-3 transition-all duration-200 hover:opacity-90 ${className}`}>
      <img src={logoImage} alt="Masari" className={`${sizeClass} w-auto object-contain rounded-xl shadow-sm`} />
      
      {withSubtitle && (
        <span className="hidden sm:block leading-tight border-s-2 border-masari-primary/30 ps-3 py-1">
          <span className="block text-xs font-semibold text-slate-500 leading-relaxed">
            {isArabic ? <>منصة التوجيه المهني<br/>جامعة الأمير سطام</> : <>PSAU Career Guidance<br/>Platform</>}
          </span>
        </span>
      )}
    </Link>
  )
}

export default BrandLogo
