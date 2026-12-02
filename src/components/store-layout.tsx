import { useLingui } from '@lingui/react/macro'
import { useQueryClient } from '@tanstack/react-query'
import { Boxes, ClipboardList, FolderTree, Layers, LogOut, Map, Menu, Percent, Receipt, ShieldCheck, Store, Table, Tags, Users, Wheat, X } from 'lucide-react'
import { useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { LanguageSwitcher } from '@/components/language-switcher'
import { useSessionGuard } from '@/hooks/use-session-guard'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/features/auth/hooks'
import { cn } from '@/lib/utils'

export function StoreLayout({ children, immersive = false }: { children: ReactNode; immersive?: boolean }) {
  const { t } = useLingui()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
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
    <div className={immersive ? 'flex h-dvh overflow-hidden bg-background' : 'min-h-svh bg-background md:flex'}>
      <aside className={immersive ? 'contents' : 'border-b bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:flex md:h-svh md:w-60 md:shrink-0 md:flex-col md:border-r md:border-b-0'}>
        <div className={immersive ? 'fixed top-[max(0.75rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] z-20' : 'flex min-h-16 items-center justify-between gap-3 px-4 md:px-5 md:py-5'}>
          <div className={immersive ? 'hidden' : 'flex items-center gap-3'}>
            <div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <Store aria-hidden="true" className="size-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">{t`Store`}</span>
          </div>
          <Dialog.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <Dialog.Trigger
              render={<Button variant={immersive ? 'outline' : 'ghost'} size="icon"
                className={cn('text-sidebar-foreground', immersive ? 'min-h-11 min-w-11 bg-background' : 'md:hidden')} />}
              aria-label={t`Open navigation`}
            >
              <Menu aria-hidden="true" />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className={cn('fixed inset-0 z-40 bg-black/50', !immersive && 'md:hidden')} />
              <Dialog.Popup className={cn('fixed inset-y-0 left-0 z-50 flex w-[min(18rem,calc(100%-2rem))] flex-col bg-sidebar text-sidebar-foreground shadow-xl outline-none', !immersive && 'md:hidden')}>
                <div className="flex min-h-16 items-center justify-between border-b border-sidebar-border px-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                      <Store aria-hidden="true" className="size-4" />
                    </div>
                    <Dialog.Title className="text-sm font-semibold tracking-tight">{t`Store`}</Dialog.Title>
                  </div>
                  <Dialog.Close render={<Button variant="ghost" size="icon" className="text-sidebar-foreground" />}
                    aria-label={t`Close navigation`}>
                    <X aria-hidden="true" />
                  </Dialog.Close>
                </div>
                <nav aria-label={t`Store`} className="flex-1 space-y-1 overflow-y-auto p-3">
                  {links.map(({ to, label, icon: Icon }) => (
                    <NavLink key={to} to={to} onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) => cn(
                        'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground',
                      )}>
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      {label}
                    </NavLink>
                  ))}
                </nav>
                <div className="flex flex-col gap-2 border-t border-sidebar-border p-3">
                  <LanguageSwitcher />
                  <Button variant="ghost" className="min-h-11 justify-start text-muted-foreground"
                    disabled={logoutMutation.isPending} onClick={() => logoutMutation.mutate()}>
                    <LogOut aria-hidden="true" className="size-4" />
                    {t`Sign out`}
                  </Button>
                  {logoutMutation.isError && (
                    <p role="alert" className="px-2 text-sm text-destructive">
                      {t`Could not sign out. Please try again.`}
                    </p>
                  )}
                </div>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
        <nav aria-label={t`Store`} className={cn('hidden gap-1 overflow-x-auto px-3 pb-3', !immersive && 'md:flex md:flex-col')}>
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => cn(
                'flex min-h-10 shrink-0 items-center gap-3 whitespace-nowrap rounded-md px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                isActive
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground',
              )}
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className={cn('hidden flex-1', !immersive && 'md:block')} />
        <div className={cn('hidden flex-wrap items-center gap-2 border-t border-sidebar-border px-3 py-3', !immersive && 'md:flex')}>
          <LanguageSwitcher />
          <Button
            variant="ghost"
            className="justify-start text-muted-foreground md:w-full"
            disabled={logoutMutation.isPending}
            onClick={() => logoutMutation.mutate()}
          >
            <LogOut aria-hidden="true" className="size-4" />
            {t`Sign out`}
          </Button>
          {logoutMutation.isError && (
            <p role="alert" className="px-2 text-sm text-destructive">
              {t`Could not sign out. Please try again.`}
            </p>
          )}
        </div>
      </aside>
      <main className={cn('min-w-0 flex-1 bg-muted/30', immersive && 'h-full overflow-hidden')}>
        {children}
      </main>
    </div>
  )
}
