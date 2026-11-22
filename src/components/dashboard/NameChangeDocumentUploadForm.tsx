'use client'

import DirectDocumentUploadForm from '@/components/forms/DirectDocumentUploadForm'
import {
  completeNameChangeDocumentationUploadAction,
  prepareNameChangeDocumentationUploadAction
} from '@/utils/actions'
import { maxDocumentationFileSizeMb } from '@/utils/document-upload'

const documentAccept = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/*'

const NameChangeDocumentUploadForm = ({ requestId }: { requestId: string }) => (
  <DirectDocumentUploadForm
    accept={documentAccept}
    className='bg-background/70 rounded-md border p-3'
    complete={file => completeNameChangeDocumentationUploadAction({ ...file, requestId })}
    hint={`PDF or image, up to ${maxDocumentationFileSizeMb} MB.`}
    inputId={`${requestId}-document`}
    label='Upload requested documentation'
    prepare={file => prepareNameChangeDocumentationUploadAction({ ...file, requestId })}
    submitClassName='h-8 w-full text-xs sm:w-fit'
    submitText='Upload documentation'
  />
)

export default NameChangeDocumentUploadForm
