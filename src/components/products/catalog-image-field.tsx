import { useLingui } from '@lingui/react/macro'
import { useEffect, useRef, useState } from 'react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getProductErrorStatus } from '@/features/products/application/error-status'
import { isImageUrl } from '@/lib/image-url'
import { uploadCatalogImage } from '@/lib/products-api'

export function CatalogImageField({
  id,
  label,
  value,
  onChange,
  disabled = false,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const { t } = useLingui()
  const [previewUrl, setPreviewUrl] = useState(value.trim())
  const [failedUrl, setFailedUrl] = useState<string>()
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string>()
  const urlInput = useRef<HTMLInputElement>(null)
  const activeUpload = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      activeUpload.current?.abort()
      activeUpload.current = null
    },
    [],
  )
  const showPreview = previewUrl === value.trim() && isImageUrl(previewUrl)
  const failed = showPreview && failedUrl === previewUrl

  async function upload(file: File) {
    const controller = new AbortController()
    activeUpload.current?.abort()
    activeUpload.current = controller
    setUploading(true)
    setUploadError(undefined)
    urlInput.current?.setCustomValidity(t`Wait for the image upload to finish.`)
    try {
      const url = await uploadCatalogImage(file, controller.signal)
      if (activeUpload.current !== controller) return
      onChange(url)
      setPreviewUrl(url)
      urlInput.current?.setCustomValidity('')
    } catch (error) {
      if (controller.signal.aborted) return
      console.error('Image upload failed:', error)
      const message =
        getProductErrorStatus(error) === 507
          ? t`Image storage is full. Contact an administrator.`
          : t`Could not upload image. Please try again or change the URL.`
      setUploadError(message)
      urlInput.current?.setCustomValidity(message)
    } finally {
      if (activeUpload.current === controller) {
        activeUpload.current = null
        setUploading(false)
      }
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={`${id}-upload`}>{t`Upload image`}</Label>
      <Input
        id={`${id}-upload`}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || uploading}
        onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void upload(file)
        }}
      />
      {uploading && <p role="status">{t`Uploading image…`}</p>}
      {uploadError && (
        <p
          role="alert"
          className="text-destructive text-sm"
        >
          {uploadError}
        </p>
      )}
      <Label htmlFor={id}>{label}</Label>
      <Input
        ref={urlInput}
        id={id}
        type="url"
        maxLength={2048}
        value={value}
        pattern="[hH][tT][tT][pP][sS]?://.*"
        aria-describedby={`${id}-help`}
        onChange={event => {
          activeUpload.current?.abort()
          activeUpload.current = null
          setUploading(false)
          setUploadError(undefined)
          event.currentTarget.setCustomValidity('')
          onChange(event.target.value)
        }}
        onBlur={() => setPreviewUrl(value.trim())}
      />
      <p
        id={`${id}-help`}
        className="text-muted-foreground text-sm"
      >
        {t`Use a public HTTP or HTTPS image URL. Leave blank to remove the image.`}
      </p>
      {failed ? (
        <p
          role="alert"
          className="text-destructive text-sm"
        >
          {t`Could not load this image. Check that the URL is public and points to an image.`}
        </p>
      ) : (
        showPreview && (
          <img
            src={previewUrl}
            alt={t`Image preview`}
            className="bg-muted h-28 w-full rounded-md object-cover"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedUrl(previewUrl)}
          />
        )
      )}
    </div>
  )
}
