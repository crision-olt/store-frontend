import { RequireAuth } from '@/components/auth/require-auth'
import { ZoneMapContent } from '@/components/restaurant/zone-map-editor/zone-map-content'
import { StoreLayout } from '@/components/store-layout'

export function ZoneMapPage() {
  return (
    <RequireAuth>
      <StoreLayout>
        <ZoneMapContent />
      </StoreLayout>
    </RequireAuth>
  )
}
