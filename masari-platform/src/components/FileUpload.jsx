import { useState } from 'react'
import { useLanguage } from '../hooks/useLanguage'

function FileUpload({ onUpload, maxFiles = 10, maxSize = 20 * 1024 * 1024 }) {
  const { t, isArabic } = useLanguage()
  const [dragActive, setDragActive] = useState(false)
  const [selectedFiles, setSelectedFiles] = useState([])
  
  const handleDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    
    const files = Array.from(e.dataTransfer.files)
    const validFiles = files.filter(file => {
      const ext = file.name.split('.').pop().toLowerCase()
      const validExts = ['pdf', 'doc', 'docx', 'odt']
      return validExts.includes(ext) && file.size <= maxSize
    })
    
    if (validFiles.length !== files.length) {
      const rejected = files.length - validFiles.length
      alert(
        isArabic 
          ? `تم رفض ${rejected} ملف. الصيغ المدعومة: PDF, DOC, DOCX, ODT (الحد الأقصى 20MB)`
          : `${rejected} file(s) were rejected. Supported: PDF, DOC, DOCX, ODT (max 20MB)`
      )
    }
    
    setSelectedFiles(prev => [...prev, ...validFiles].slice(0, maxFiles))
  }
  
  const handleFileInput = (e) => {
    const files = Array.from(e.target.files)
    setSelectedFiles(prev => [...prev, ...files].slice(0, maxFiles))
  }
  
  const removeFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index))
  }
  
  return (
    <div className="space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
        onDragLeave={() => setDragActive(false)}
        className={`border-2 border-dashed rounded-xl p-8 text-center transition ${
          dragActive 
            ? 'border-masari-primary bg-masari-primary/5' 
            : 'border-gray-300 hover:border-gray-400'
        }`}
      >
        <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <p className="mt-2 font-semibold text-slate-900">
          {isArabic ? 'اسحب وأفلت ملفات المنهج' : 'Drag & drop curriculum files'}
        </p>
        <p className="text-sm text-gray-500">
          {t('roadmap.supportedFormats')} • {t('roadmap.maxFiles')}
        </p>
        <input
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.odt"
          onChange={handleFileInput}
          className="mt-4 text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-masari-primary/10 file:text-masari-primary hover:file:bg-masari-primary/20"
        />
      </div>
      
      {selectedFiles.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-700">
            {isArabic ? `الملفات المحددة (${selectedFiles.length}/${maxFiles}):` : `Selected files (${selectedFiles.length}/${maxFiles}):`}
          </p>
          <ul className="space-y-2">
            {selectedFiles.map((file, index) => (
              <li key={index} className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 p-2">
                <div className="flex items-center gap-2 overflow-hidden">
                  <span className="text-lg">📄</span>
                  <span className="text-sm text-gray-700 truncate">{file.name}</span>
                  <span className="text-xs text-gray-500">({(file.size / 1024 / 1024).toFixed(1)} MB)</span>
                </div>
                <button
                  onClick={() => removeFile(index)}
                  className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-red-500"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      
      <button
        onClick={() => onUpload(selectedFiles)}
        disabled={selectedFiles.length === 0}
        className="w-full rounded-xl bg-masari-primary px-4 py-2 font-bold text-white transition hover:bg-masari-accent disabled:opacity-50"
      >
        {t('roadmap.generateWithAI')}
      </button>
    </div>
  )
}

export default FileUpload
