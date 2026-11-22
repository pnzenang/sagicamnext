// Documents upload straight from the browser to Cloudinary, so Vercel's 4.5 MB request limit no longer applies.
// Cloudinary's Free plan caps images and PDFs at 10 MB each; raise this only after upgrading the Cloudinary plan.
export const maxDocumentationFileSizeMb = 10
export const maxDocumentationFileSize = maxDocumentationFileSizeMb * 1024 * 1024
export const documentationFileTooLargeMessage = `The file is too large. Please upload a file that is ${maxDocumentationFileSizeMb} MB or smaller.`
