import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isImageUrl } from '@/lib/image-url'

export function CatalogImageField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useLingui()
  const [previewUrl, setPreviewUrl] = useState(value.trim())
  const [failedUrl, setFailedUrl] = useState<string>()
  const showPreview = previewUrl === value.trim() && isImageUrl(previewUrl)
  const failed = showPreview && failedUrl === previewUrl

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="url"
        maxLength={2048}
        value={value}
        pattern="[hH][tT][tT][pP][sS]?://.*"
        aria-describedby={`${id}-help`}
        onChange={event => onChange(event.target.value)}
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
