import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary'

type CloudinaryResourceType = 'image' | 'raw' | 'video' | 'auto'

type CloudinaryStoredDocument = {
  deliveryType: string
  format?: string | null
  publicId: string
  resourceType: string
  secureUrl?: string | null
  version?: number | null
}

let isCloudinaryConfigured = false

const getRequiredCloudinaryEnv = (key: 'CLOUDINARY_API_KEY' | 'CLOUDINARY_API_SECRET' | 'CLOUDINARY_CLOUD_NAME') => {
  const value = process.env[key]?.trim()

  if (!value) {
    throw new Error('Cloudinary is not configured. Add the Cloudinary environment variables before uploading files.')
  }

  return value
}

const getCloudinary = () => {
  if (!isCloudinaryConfigured) {
    cloudinary.config({
      api_key: getRequiredCloudinaryEnv('CLOUDINARY_API_KEY'),
      api_secret: getRequiredCloudinaryEnv('CLOUDINARY_API_SECRET'),
      cloud_name: getRequiredCloudinaryEnv('CLOUDINARY_CLOUD_NAME'),
      secure: true
    })

    isCloudinaryConfigured = true
  }

  return cloudinary
}

export type CloudinaryDirectUpload = {
  fields: Record<string, string>
  uploadUrl: string
}

export type VerifiedCloudinaryUpload = {
  bytes: number
  deliveryType: string
  format: string | null
  publicId: string
  resourceType: string
  secureUrl: string | null
  version: number | null
}

type DirectUploadTarget = {
  fileName: string
  folder: string
  publicId: string
}

const verifiableResourceTypes = new Set(['image', 'raw', 'video'])

// Both document kinds are stored privately ("authenticated") at a fixed path, replacing any earlier upload.
const getDirectUploadParams = ({ fileName, folder, publicId }: DirectUploadTarget) => ({
  access_mode: 'authenticated',
  filename_override: fileName,
  folder,
  invalidate: 'true',
  overwrite: 'true',
  public_id: publicId,
  type: 'authenticated',
  unique_filename: 'false',
  use_filename: 'false'
})

const createDirectUpload = (target: DirectUploadTarget): CloudinaryDirectUpload => {
  const client = getCloudinary()
  const apiSecret = getRequiredCloudinaryEnv('CLOUDINARY_API_SECRET')
  const params = { ...getDirectUploadParams(target), timestamp: String(Math.floor(Date.now() / 1000)) }

  return {
    fields: {
      ...params,
      api_key: getRequiredCloudinaryEnv('CLOUDINARY_API_KEY'),
      signature: client.utils.api_sign_request(params, apiSecret)
    },
    uploadUrl: `https://api.cloudinary.com/v1_1/${getRequiredCloudinaryEnv('CLOUDINARY_CLOUD_NAME')}/auto/upload`
  }
}

// Confirms with Cloudinary that the browser really uploaded to the expected private path.
const verifyDirectUpload = async ({
  expectedPublicId,
  publicId,
  resourceType,
  version
}: {
  expectedPublicId: string
  publicId: string
  resourceType: string
  version: number
}): Promise<VerifiedCloudinaryUpload> => {
  if (publicId !== expectedPublicId || !verifiableResourceTypes.has(resourceType)) {
    throw new Error('The uploaded file does not match this document. Please upload it again.')
  }

  const resource = (await getCloudinary()
    .api.resource(publicId, { resource_type: resourceType, type: 'authenticated' })
    .catch(() => null)) as UploadApiResponse | null

  if (!resource || Number(resource.version) !== Number(version)) {
    throw new Error('The upload could not be confirmed. Please upload the file again.')
  }

  return {
    bytes: Number(resource.bytes ?? 0),
    deliveryType: resource.type || 'authenticated',
    format: resource.format || null,
    publicId: resource.public_id,
    resourceType: resource.resource_type,
    secureUrl: resource.secure_url || null,
    version: resource.version || null
  }
}

const getDeathDocumentationTarget = ({
  deceasedMemberId,
  documentType,
  fileName,
  sponsorCode
}: {
  deceasedMemberId: string
  documentType: string
  fileName: string
  sponsorCode: string
}): DirectUploadTarget => ({
  fileName,
  folder: `sagicam/death-documentations/${sponsorCode}/${deceasedMemberId}`,
  publicId: documentType
})

const getNameChangeDocumentationTarget = ({
  fileName,
  requestId,
  sponsorCode
}: {
  fileName: string
  requestId: string
  sponsorCode: string
}): DirectUploadTarget => ({
  fileName,
  folder: `sagicam/name-change-documentations/${sponsorCode}/${requestId}`,
  publicId: 'official_name_change_document'
})

const getTargetPublicId = (target: DirectUploadTarget) => `${target.folder}/${target.publicId}`

export const createDeathDocumentationDirectUpload = (input: Parameters<typeof getDeathDocumentationTarget>[0]) =>
  createDirectUpload(getDeathDocumentationTarget(input))

export const verifyDeathDocumentationDirectUpload = (
  input: Parameters<typeof getDeathDocumentationTarget>[0] & { publicId: string; resourceType: string; version: number }
) =>
  verifyDirectUpload({
    expectedPublicId: getTargetPublicId(getDeathDocumentationTarget(input)),
    publicId: input.publicId,
    resourceType: input.resourceType,
    version: input.version
  })

export const createNameChangeDocumentationDirectUpload = (input: Parameters<typeof getNameChangeDocumentationTarget>[0]) =>
  createDirectUpload(getNameChangeDocumentationTarget(input))

export const verifyNameChangeDocumentationDirectUpload = (
  input: Parameters<typeof getNameChangeDocumentationTarget>[0] & {
    publicId: string
    resourceType: string
    version: number
  }
) =>
  verifyDirectUpload({
    expectedPublicId: getTargetPublicId(getNameChangeDocumentationTarget(input)),
    publicId: input.publicId,
    resourceType: input.resourceType,
    version: input.version
  })

export const deleteDeathDocumentationFromCloudinary = async (document?: CloudinaryStoredDocument | null) => {
  if (!document?.publicId) return

  await getCloudinary().uploader.destroy(document.publicId, {
    invalidate: true,
    resource_type: document.resourceType as CloudinaryResourceType,
    type: document.deliveryType
  })
}

export const getDeathDocumentationSignedDownloadUrl = (document: CloudinaryStoredDocument) => {
  const expiresAt = Math.floor(Date.now() / 1000) + 5 * 60

  return getCloudinary().utils.private_download_url(document.publicId, document.format ?? '', {
    attachment: true,
    expires_at: expiresAt,
    resource_type: document.resourceType as CloudinaryResourceType,
    type: document.deliveryType
  })
}

export const isSameCloudinaryDocument = (
  first?: CloudinaryStoredDocument | null,
  second?: CloudinaryStoredDocument | null
) =>
  Boolean(
    first?.publicId &&
      second?.publicId &&
      first.publicId === second.publicId &&
      first.resourceType === second.resourceType &&
      first.deliveryType === second.deliveryType
  )
