import { Dialog } from '@base-ui/react/dialog'
import { useLingui } from '@lingui/react/macro'
import { useQueryClient } from '@tanstack/react-query'
import {
  Boxes,
  ClipboardList,
  FolderTree,
  Layers,
  LogOut,
  Map,
  Menu,
  Percent,
  Receipt,
  ShieldCheck,
  Store,
  Table,
  Tags,
  Users,
  Wheat,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { lazy, Suspense } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'

import { ServiceStatus } from '@/components/service-status'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/features/auth/hooks'
import { useSessionGuard } from '@/hooks/use-session-guard'
import { cn } from '@/lib/utils'

const LanguageSwitcher = lazy(() =>
  import('@/components/language-switcher').then(module => ({ default: module.LanguageSwitcher })),
)

function requestOrderingFullscreen() {
  const root = document.documentElement
  if (document.fullscreenElement || !root.requestFullscreen) return
  void root.requestFullscreen({ navigationUI: 'hide' }).catch((error: unknown) => {
    console.error('Could not enter browser fullscreen from store navigation.', error)
  })
}

export function StoreLayout({
  children,
  immersive = false,
  fullscreenControl,
}: {
  children: ReactNode
  immersive?: boolean
  fullscreenControl?: ReactNode
}) {
  const { t } = useLingui()
  const [navigationOpen, setNavigationOpen] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  useSessionGuard()
  const logoutMutation = useLogout({
    onSuccess: () => {
      queryClient.clear()
      navigate('/login')
    },
  })

  const links = [
    { to: '/ordering', label: t`Table ordering`, icon: ClipboardList },
    { to: '/invoices', label: t`Invoices`, icon: Receipt },
    { to: '/products', label: t`Products`, icon: Boxes },
    { to: '/categories', label: t`Categories`, icon: FolderTree },
    { to: '/allergens', label: t`Allergens`, icon: Wheat },
    { to: '/offers', label: t`Menus and promotions`, icon: Tags },
    { to: '/discounts', label: t`Discounts`, icon: Percent },
    { to: '/tables', label: t`Tables`, icon: Table },
    { to: '/zones', label: t`Zones`, icon: Layers },
    { to: '/zone-maps', label: t`Zone maps`, icon: Map },
    { to: '/users', label: t`Users`, icon: Users },
    { to: '/access', label: t`Roles and permissions`, icon: ShieldCheck },
  ]

  return (
    <div className={cn('flex min-h-svh bg-background', immersive && 'h-dvh overflow-hidden')}>
      <aside className="contents">
        <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] z-20 flex items-center gap-2">
          <Dialog.Root
            open={navigationOpen}
            onOpenChange={setNavigationOpen}
          >
            <Dialog.Trigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  className="bg-background text-sidebar-foreground min-h-11 min-w-11"
                />
              }
              aria-label={t`Open navigation`}
            >
              <Menu aria-hidden="true" />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
              <Dialog.Popup className="bg-sidebar text-sidebar-foreground fixed inset-y-0 left-0 z-50 flex w-[min(18rem,calc(100%-2rem))] flex-col shadow-xl outline-none">
                <div className="border-sidebar-border flex min-h-16 items-center justify-between border-b px-4">
                  <div className="flex items-center gap-3">
                    <div className="bg-sidebar-primary text-sidebar-primary-foreground flex size-8 items-center justify-center rounded-lg">
                      <Store
                        aria-hidden="true"
                        className="size-4"
                      />
                    </div>
                    <Dialog.Title className="text-sm font-semibold tracking-tight">{t`Store`}</Dialog.Title>
                  </div>
                  <Dialog.Close
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-sidebar-foreground"
                      />
                    }
                    aria-label={t`Close navigation`}
                  >
                    <X aria-hidden="true" />
                  </Dialog.Close>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto p-3">
                  <nav
                    aria-label={t`Store`}
                    className="space-y-1"
                  >
                    {links.map(({ to, label, icon: Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        onClick={event => {
                          if (
                            event.button === 0 &&
                            !event.metaKey &&
                            !event.ctrlKey &&
                            !event.shiftKey &&
                            to === '/ordering'
                          ) {
                            requestOrderingFullscreen()
                          }
                          setNavigationOpen(false)
                        }}
                        className={({ isActive }) =>
                          cn(
                            'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                            isActive
                              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                              : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground',
                          )
                        }
                      >
                        <Icon
                          aria-hidden="true"
                          className="size-4 shrink-0"
                        />
                        {label}
                      </NavLink>
                    ))}
                  </nav>
                </div>
                <div className="border-sidebar-border flex flex-col gap-2 border-t p-3">
                  <section
                    aria-label={t`Service status`}
                    className="px-2"
                  >
                    <ServiceStatus compact />
                  </section>
                  <Suspense fallback={null}>
                    <LanguageSwitcher />
                  </Suspense>
                  <Button
                    variant="ghost"
                    className="text-muted-foreground min-h-11 justify-start"
                    disabled={logoutMutation.isPending}
                    onClick={() => logoutMutation.mutate()}
                  >
                    <LogOut
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t`Sign out`}
                  </Button>
                  {logoutMutation.isError && (
                    <p
                      role="alert"
                      className="text-destructive px-2 text-sm"
                    >
                      {t`Could not sign out. Please try again.`}
                    </p>
                  )}
                </div>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
          {immersive && fullscreenControl}
        </div>
      </aside>
      <main
        className={cn(
          'min-w-0 flex-1 bg-muted/30',
          immersive
            ? 'h-full overflow-hidden'
            : 'pt-[max(4rem,calc(env(safe-area-inset-top)+3.25rem))]',
        )}
      >
        {children}
      </main>
    </div>
  )
}
