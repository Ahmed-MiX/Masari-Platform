import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractTextFromCourseFile } from './courseFileParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = process.env.STATIC_DIR || path.resolve(__dirname, '../../static');

const CURRICULUM_FILES = {
  'Computer Science': 'computer-science-curriculum.pdf',
  'Computer Engineering': 'computer-engineering-curriculum.pdf',
};

export async function loadCurriculumForMajor(majorName) {
  const fileName = CURRICULUM_FILES[majorName];
  
  if (!fileName) {
    throw new Error(`No curriculum file found for major: ${majorName}`);
  }
  
  const filePath = path.join(STATIC_DIR, fileName);
  
  if (!fs.existsSync(filePath)) {
    throw new Error(`Curriculum file not found: ${filePath}`);
  }
  
  const buffer = fs.readFileSync(filePath);
  const text = await extractTextFromCourseFile({
    buffer,
    mimetype: 'application/pdf',
    originalname: fileName,
  });
  
  return {
    major: majorName,
    fileName,
    filePath,
    text,
    sizeBytes: buffer.length,
  };
}

export function getAvailableCurriculumFiles() {
  return Object.keys(CURRICULUM_FILES).map(major => ({
    major,
    fileName: CURRICULUM_FILES[major],
  }));
}

export function hasCurriculumFile(majorName) {
  const fileName = CURRICULUM_FILES[majorName];
  if (!fileName) return false;
  
  const filePath = path.join(STATIC_DIR, fileName);
  return fs.existsSync(filePath);
}
