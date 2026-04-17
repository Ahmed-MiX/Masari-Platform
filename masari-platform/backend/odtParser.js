import JSZip from 'jszip'

export async function extractTextFromODT(buffer) {
  try {
    const zip = await JSZip.loadAsync(buffer)
    
    // ODT files contain content.xml with the main text
    if (!zip.files['content.xml']) {
      throw new Error('Invalid ODT file: missing content.xml')
    }
    
    const contentXml = await zip.file('content.xml').async('string')
    
    // Extract text from XML tags
    // ODT uses <text:p> for paragraphs and <text:h> for headings
    const textContent = []
    
    // Match paragraph and heading tags
    const paragraphRegex = /<text:p[^>]*>(.*?)<\/text:p>/gs
    const headingRegex = /<text:h[^>]*>(.*?)<\/text:h>/gs
    
    let match
    
    while ((match = paragraphRegex.exec(contentXml)) !== null) {
      // Remove inner XML tags, keep only text
      const text = match[1].replace(/<[^>]+>/g, ' ')
      if (text.trim()) {
        textContent.push(text.trim())
      }
    }
    
    while ((match = headingRegex.exec(contentXml)) !== null) {
      const text = match[1].replace(/<[^>]+>/g, ' ')
      if (text.trim()) {
        textContent.push(text.trim())
      }
    }
    
    return textContent.join('\n') || ''
  } catch (error) {
    console.error('ODT extraction error:', error.message)
    throw new Error(`Failed to extract text from ODT: ${error.message}`)
  }
}

export function validateODTFile(buffer) {
  try {
    // ODT files are ZIP archives, check for ZIP signature
    const signature = buffer.slice(0, 4)
    const isZip = signature[0] === 0x50 && signature[1] === 0x4b && 
                  signature[2] === 0x03 && signature[3] === 0x04
    
    if (!isZip) {
      return false
    }
    
    return true
  } catch {
    return false
  }
}
