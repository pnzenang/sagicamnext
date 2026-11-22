'use client'

import { useRef, useState, type FormEvent } from 'react'

import { useRouter } from 'next/navigation'

import { Loader } from 'lucide-react'
import { toast } from 'sonner'

import DocumentFileInput from '@/components/forms/DocumentFileInput'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { documentationFileTooLargeMessage, maxDocumentationFileSize } from '@/utils/document-upload'

type UploadTicket = {
  message: string
  upload?: {
    fields: Record<string, string>
    uploadUrl: string
  }
}

type SelectedFile = {
  fileName: string
  fileSize: number
  mimeType: string
}

type UploadedFile = SelectedFile & {
  publicId: string
  resourceType: string
  version: number
}

type CloudinaryUploadResponse = {
  error?: { message?: string }
  public_id?: string
  resource_type?: string
  version?: number
}

type DirectDocumentUploadFormProps = {
  accept: string
  className?: string
  complete: (file: UploadedFile) => Promise<{ message: string }>
  hint: string
  inputId: string
  label: string
  prepare: (file: SelectedFile) => Promise<UploadTicket>
  submitClassName?: string
  submitText: string
}

const uploadToCloudinary = (
  upload: NonNullable<UploadTicket['upload']>,
  file: File,
  onProgress: (percent: number) => void
) =>
  new Promise<CloudinaryUploadResponse>((resolve, reject) => {
    const body = new FormData()

    Object.entries(upload.fields).forEach(([key, value]) => body.append(key, value))
    body.append('file', file)

    const request = new XMLHttpRequest()

    request.open('POST', upload.uploadUrl)

    request.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }

    request.onload = () => {
      let response: CloudinaryUploadResponse = {}

      try {
        response = JSON.parse(request.responseText) as CloudinaryUploadResponse
      } catch {
        // Fall through to the generic message below.
      }

      if (request.status >= 200 && request.status < 300 && response.public_id) {
        resolve(response)

        return
      }

      reject(new Error(response.error?.message || 'The upload failed. Please try again.'))
    }

    request.onerror = () => reject(new Error('The upload failed. Check your internet connection and try again.'))
    request.send(body)
  })

// Uploads straight from the browser to Cloudinary (no Vercel size limit), then asks the server to save the record.
const DirectDocumentUploadForm = ({
  accept,
  className,
  complete,
  hint,
  inputId,
  label,
  prepare,
  submitClassName,
  submitText
}: DirectDocumentUploadFormProps) => {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const file = inputRef.current?.files?.[0]

    if (!file) {
      toast('Please choose a file to upload.')

      return
    }

    if (file.size > maxDocumentationFileSize) {
      toast(documentationFileTooLargeMessage)

      return
    }

    const selectedFile = { fileName: file.name, fileSize: file.size, mimeType: file.type }

    setIsUploading(true)
    setProgress(0)

    try {
      const ticket = await prepare(selectedFile)

      if (!ticket.upload) {
        toast(ticket.message || 'This file cannot be uploaded right now.')

        return
      }

      const uploaded = await uploadToCloudinary(ticket.upload, file, setProgress)

      const result = await complete({
        ...selectedFile,
        publicId: uploaded.public_id ?? '',
        resourceType: uploaded.resource_type ?? '',
        version: Number(uploaded.version ?? 0)
      })

      toast(result.message)
      formRef.current?.reset()
      router.refresh()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'The upload failed. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className={cn('grid gap-2', className)}>
      <Label htmlFor={inputId}>{label}</Label>
      <p className='text-muted-foreground text-xs'>{hint}</p>
      <DocumentFileInput ref={inputRef} id={inputId} name='documentFile' accept={accept} required disabled={isUploading} />
      {isUploading ? (
        <div className='grid gap-1' aria-live='polite'>
          <div
            className='bg-muted h-2 w-full overflow-hidden rounded-full'
            role='progressbar'
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label='Upload progress'
          >
            <div className='bg-primary h-full transition-[width]' style={{ width: `${progress}%` }} />
          </div>
          <p className='text-muted-foreground text-xs'>{progress < 100 ? `Uploading… ${progress}%` : 'Saving…'}</p>
        </div>
      ) : null}
      <Button type='submit' size='lg' disabled={isUploading} className={cn('normal-case', submitClassName)}>
        {isUploading ? (
          <>
            <Loader className='size-4 shrink-0 animate-spin' aria-hidden='true' />
            <span>Please wait...</span>
          </>
        ) : (
          submitText
        )}
      </Button>
    </form>
  )
}

export default DirectDocumentUploadForm
