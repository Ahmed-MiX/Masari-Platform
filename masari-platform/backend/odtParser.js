import odt from 'odt'

export async function extractTextFromODT(buffer) {
  try {
    // Convert buffer to string for odt package
    const odtString = buffer.toString('latin1')
    
    // Create odt document from buffer
    const doc = await odt.loadFromString(odtString)
    
    // Extract text content
    const text = await doc.getText()
    
    return text || ''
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
    
    // Try to load as ODT
    odt.loadFromString(buffer.toString('latin1'))
    return true
  } catch {
    return false
  }
}
