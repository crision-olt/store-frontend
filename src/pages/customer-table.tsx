import { Dialog } from '@base-ui/react/dialog'
import { useLingui } from '@lingui/react/macro'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Coffee, UtensilsCrossed } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useParams } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { customerApi, CustomerApiError, loadCustomerMenu } from '@/features/customer/customer-api'
import type { MenuProduct } from '@/features/customer/customer-api'
import { GoogleSignIn } from '@/features/customer/google-sign-in'
import { useOrderFormatting } from '@/hooks/use-order-formatting'
import { localizedName } from '@/lib/localized-name'

function ReviewForm({
  number,
  token,
  productId,
}: {
  number: number
  token: string
  productId: number | null
}) {
  const { t } = useLingui()
  const [stars, setStars] = useState('')
  const [reason, setReason] = useState('')
  const review = useMutation({
    mutationFn: () => customerApi.review(number, token, productId, Number(stars), reason),
    onSuccess: () => {
      setStars('')
      setReason('')
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    review.mutate()
  }

  return (
    <details className="mt-4 border-t border-stone-200 pt-3">
      <summary className="cursor-pointer text-sm font-semibold text-amber-800">{t`Leave a review`}</summary>
      <form
        className="mt-3 space-y-3"
        onSubmit={submit}
      >
        <label className="block text-sm font-medium">
          {t`Rating`}
          <select
            className="mt-1 block w-full rounded-lg border border-stone-300 bg-white p-2 text-stone-950"
            value={stars}
            onChange={event => setStars(event.target.value)}
            required
          >
            <option value="">{t`Choose a rating`}</option>
            {[1, 2, 3, 4, 5].map(star => (
              <option
                key={star}
                value={star}
              >
                {star} / 5
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          {t`Why?`}
          <textarea
            className="mt-1 block min-h-20 w-full rounded-lg border border-stone-300 bg-white p-2 text-stone-950"
            value={reason}
            onChange={event => setReason(event.target.value)}
            required
            maxLength={2000}
          />
        </label>
        <Button
          type="submit"
          size="sm"
          disabled={review.isPending}
        >{t`Submit review`}</Button>
        {review.isSuccess && (
          <p
            role="status"
            className="text-sm text-emerald-700"
          >{t`Thank you for your review.`}</p>
        )}
        {review.error && (
          <p
            role="alert"
            className="text-sm text-red-700"
          >
            {t`Could not submit your review:`} {review.error.message}
          </p>
        )}
      </form>
    </details>
  )
}

function MenuCard({
  product,
  number,
  token,
  canOrder,
  canReview,
  onRequest,
  isRequesting,
}: {
  product: MenuProduct
  number: number
  token: string
  canOrder: boolean
  canReview: boolean
  onRequest: (productId: number, quantity: number) => void
  isRequesting: boolean
}) {
  const { t, i18n } = useLingui()
  const { money } = useOrderFormatting()
  const [quantity, setQuantity] = useState(1)
  const name = localizedName(product.name, product.nameEs, i18n.locale)

  return (
    <article className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      {product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt={name}
          loading="lazy"
          className="aspect-[4/3] w-full object-cover"
        />
      ) : (
        <div
          className="flex aspect-[4/3] items-center justify-center bg-stone-100 text-stone-400"
          aria-hidden="true"
        >
          <Coffee
            size={40}
            strokeWidth={1.2}
          />
        </div>
      )}
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold text-stone-950">{name}</h3>
          <span className="font-semibold whitespace-nowrap text-amber-800">
            {money(Math.round(product.price * 100))}
          </span>
        </div>
        {product.description && (
          <p className="mt-2 text-sm leading-6 text-stone-600">{product.description}</p>
        )}
        <div className="mt-5 flex items-end gap-3">
          <label className="text-xs font-medium text-stone-600">
            {t`Quantity`}
            <Input
              className="mt-1 w-20"
              type="number"
              min={1}
              max={999}
              value={quantity}
              onChange={event => setQuantity(Number(event.target.value))}
            />
          </label>
          <Button
            className="flex-1"
            disabled={
              !canOrder ||
              isRequesting ||
              !Number.isInteger(quantity) ||
              quantity < 1 ||
              quantity > 999
            }
            onClick={() => onRequest(product.id, quantity)}
          >
            {t`Request item`}
          </Button>
        </div>
        {canReview && (
          <ReviewForm
            number={number}
            token={token}
            productId={product.id}
          />
        )}
      </div>
    </article>
  )
}

function CustomerTableContent({ number }: { number: number }) {
  const { t, i18n } = useLingui()
  const { money } = useOrderFormatting()
  const client = useQueryClient()
  const storageKey = `customer-table-${number}`
  const [token, setToken] = useState(() => localStorage.getItem(storageKey) ?? '')
  const [code, setCode] = useState('')
  const customer = useQuery({ queryKey: ['customer-auth'], queryFn: customerApi.me, retry: false })
  const clearCustomerQueries = () => {
    for (const key of ['customer-session', 'customer-requests', 'customer-review-eligibility']) {
      client.removeQueries({ queryKey: [key] })
    }
  }
  const signIn = useMutation({
    mutationFn: customerApi.signIn,
    onSuccess: data => {
      clearCustomerQueries()
      client.setQueryData(['customer-auth'], data)
    },
  })
  const signOut = useMutation({
    mutationFn: customerApi.signOut,
    onSuccess: () => {
      clearCustomerQueries()
      client.setQueryData(['customer-auth'], null)
    },
  })
  const menu = useQuery({
    queryKey: ['customer-menu'],
    queryFn: ({ signal }) => loadCustomerMenu(signal),
  })
  const session = useQuery({
    queryKey: ['customer-session', number, token],
    queryFn: ({ signal }) => customerApi.session(number, token, signal),
    enabled: Boolean(token && customer.data),
    refetchInterval: 5000,
    retry: false,
  })
  const expired = session.error instanceof CustomerApiError && session.error.status === 401
  const hasAccess = Boolean(token && customer.data) && !expired
  const requests = useQuery({
    queryKey: ['customer-requests', number, token],
    queryFn: ({ signal }) => customerApi.requests(number, token, signal),
    enabled: hasAccess,
    refetchInterval: 5000,
    retry: false,
  })
  const eligibility = useQuery({
    queryKey: ['customer-review-eligibility', number, token],
    queryFn: ({ signal }) => customerApi.eligibility(number, token, signal),
    enabled: hasAccess,
    refetchInterval: 5000,
    retry: false,
  })
  const access = useMutation({
    mutationFn: () => {
      let deviceKey = localStorage.getItem('customer-device-key')
      if (!deviceKey || !/^[a-f0-9]{64}$/.test(deviceKey)) {
        deviceKey = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte =>
          byte.toString(16).padStart(2, '0'),
        ).join('')
        localStorage.setItem('customer-device-key', deviceKey)
      }
      return customerApi.access(number, code, deviceKey, token || undefined)
    },
    onSuccess: result => {
      localStorage.setItem(storageKey, result.token)
      setToken(result.token)
      setCode('')
    },
  })
  const placeRequest = useMutation({
    mutationFn: ({ productId, quantity }: { productId: number; quantity: number }) =>
      customerApi.placeRequest(number, token, productId, quantity),
    onSuccess: () => client.invalidateQueries({ queryKey: ['customer-requests', number, token] }),
  })
  const categories = useMemo(() => {
    const groups = new Map<number, { name: string; products: MenuProduct[] }>()
    for (const product of menu.data ?? []) {
      const name = localizedName(product.categoryName, product.categoryNameEs, i18n.locale)
      const group = groups.get(product.categoryId) ?? { name, products: [] }
      group.products.push(product)
      groups.set(product.categoryId, group)
    }
    return [...groups.entries()]
  }, [menu.data, i18n.locale])

  function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    access.mutate()
  }

  const allocatedPayments =
    session.data?.items.reduce(
      (total, item) => total + item.paidQuantity * item.unitPriceCents,
      0,
    ) ?? 0
  const hasSharedPayments = allocatedPayments < (session.data?.paidCents ?? 0)
  const isBlockedCustomer =
    customer.error instanceof CustomerApiError && customer.error.status === 403

  return (
    <main className="min-h-screen bg-[#f6f3ed] text-stone-900">
      <Dialog.Root
        open={customer.isPending || !customer.data}
        disablePointerDismissal
        onOpenChange={(_, details) => details.cancel()}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/50" />
          <Dialog.Popup className="bg-card fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-auto overscroll-contain rounded-xl border p-6 shadow-xl outline-none">
            <Dialog.Title className="text-xl font-semibold">
              {t`Sign in to unlock your table.`}
            </Dialog.Title>
            {customer.isPending && <p role="status">{t`Checking your account...`}</p>}
            {!customer.isPending && isBlockedCustomer && (
              <>
                <p role="alert">{t`Your customer account is blocked.`}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={signOut.isPending}
                  onClick={() => signOut.mutate()}
                >{t`Sign out`}</Button>
                {signOut.error && (
                  <p role="alert">
                    {t`Could not sign out:`} {signOut.error.message}
                  </p>
                )}
              </>
            )}
            {!customer.isPending && !isBlockedCustomer && (
              <>
                <GoogleSignIn onCredential={credential => signIn.mutate(credential)} />
                {signIn.error && (
                  <p role="alert">
                    {t`Could not sign in:`} {signIn.error.message}
                  </p>
                )}
                {customer.error &&
                  !(
                    customer.error instanceof CustomerApiError &&
                    [401, 403].includes(customer.error.status)
                  ) && (
                    <p role="alert">
                      {t`Could not check your account:`} {customer.error.message}
                    </p>
                  )}
              </>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <header className="bg-stone-950 px-5 pt-10 pb-12 text-stone-50 sm:px-8 sm:pb-16">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.2em] text-amber-300 uppercase">
            <UtensilsCrossed
              size={16}
              aria-hidden="true"
            />{' '}
            {t`At your table`}
          </div>
          <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-sm text-stone-400">{t`Table ${number}`}</p>
              <h1 className="mt-2 font-serif text-4xl tracking-tight sm:text-5xl">{t`Something delicious awaits.`}</h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-stone-300">{t`Explore the menu, request your favourites, and keep track of your table.`}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-stone-700 px-4 py-2 text-xs text-stone-300">{t`Requests are confirmed by staff`}</span>
              <a
                href="#table-access"
                className="rounded-full bg-amber-300 px-4 py-2 text-sm font-semibold text-stone-950 lg:hidden"
              >
                {hasAccess ? t`Your table` : t`Unlock table`}
              </a>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section
          aria-labelledby="menu-heading"
          className="min-w-0"
        >
          <div className="mb-6">
            <p className="text-xs font-semibold tracking-[0.18em] text-amber-800 uppercase">{t`Made for sharing`}</p>
            <h2
              id="menu-heading"
              className="mt-2 font-serif text-3xl"
            >{t`Explore the menu`}</h2>
          </div>
          {menu.isLoading && <p>{t`Loading menu...`}</p>}
          {menu.error && (
            <p
              role="alert"
              className="text-red-700"
            >
              {t`Could not load the menu:`} {menu.error.message}
            </p>
          )}
          {menu.data?.length === 0 && <p>{t`The menu is currently empty.`}</p>}
          {placeRequest.isSuccess && (
            <p
              role="status"
              className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"
            >{t`Request sent. Staff will confirm it shortly.`}</p>
          )}
          {placeRequest.error && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {t`Could not send your request:`} {placeRequest.error.message}
            </p>
          )}
          {categories.length > 0 && (
            <nav
              aria-label={t`Menu categories`}
              className="mb-8 flex gap-2 overflow-x-auto pb-2"
            >
              {categories.map(([id, category]) => (
                <a
                  key={id}
                  href={`#menu-category-${id}`}
                  className="shrink-0 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
                >
                  {category.name}
                </a>
              ))}
            </nav>
          )}
          {categories.map(([id, category]) => (
            <section
              key={id}
              id={`menu-category-${id}`}
              className="mb-10 scroll-mt-4"
              aria-label={category.name}
            >
              <h3 className="mb-4 text-xl font-semibold">{category.name}</h3>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {category.products.map(product => (
                  <MenuCard
                    key={product.id}
                    product={product}
                    number={number}
                    token={token}
                    canOrder={hasAccess && Boolean(session.data)}
                    canReview={Boolean(eligibility.data?.eligible)}
                    onRequest={(productId, quantity) =>
                      placeRequest.mutate({ productId, quantity })
                    }
                    isRequesting={placeRequest.isPending}
                  />
                ))}
              </div>
            </section>
          ))}
        </section>

        <aside
          id="table-access"
          aria-labelledby="table-heading"
          className="h-fit scroll-mt-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:sticky lg:top-5"
        >
          <h2
            id="table-heading"
            className="font-serif text-2xl"
          >{t`Your table`}</h2>
          {customer.data && (
            <div className="mt-3 space-y-2 text-sm">
              <p>{customer.data.email}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={signOut.isPending}
                onClick={() => signOut.mutate()}
              >{t`Sign out`}</Button>
              {signOut.error && (
                <p role="alert">
                  {t`Could not sign out:`} {signOut.error.message}
                </p>
              )}
            </div>
          )}
          {customer.data &&
            (!hasAccess ? (
              <form
                className="mt-4 space-y-4"
                onSubmit={unlock}
              >
                <p className="text-sm leading-6 text-stone-600">{t`The first customer chooses a six-digit PIN and shares it with the table. Otherwise, enter the PIN shared with you.`}</p>
                {expired && (
                  <p
                    role="status"
                    className="text-sm text-amber-800"
                  >{t`Your access has ended or the PIN was reset. Enter the current PIN to continue.`}</p>
                )}
                <label className="block text-sm font-medium">
                  {t`Table PIN`}
                  <Input
                    className="mt-1"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={event => setCode(event.target.value)}
                    autoComplete="off"
                    required
                  />
                </label>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={access.isPending}
                >{t`Unlock table`}</Button>
                {access.error && (
                  <p
                    role="alert"
                    className="text-sm text-red-700"
                  >
                    {t`Could not unlock the table:`} {access.error.message}
                  </p>
                )}
              </form>
            ) : (
              <div className="mt-4 space-y-5">
                {session.isLoading && <p>{t`Loading your table...`}</p>}
                {session.error && !expired && (
                  <p
                    role="alert"
                    className="text-sm text-red-700"
                  >
                    {t`Could not load your table:`} {session.error.message}
                  </p>
                )}
                {session.data && (
                  <>
                    <div className="space-y-3">
                      <h3 className="font-semibold">{t`Ordered`}</h3>
                      {session.data.items.length === 0 && (
                        <p className="text-sm text-stone-500">{t`No approved items yet.`}</p>
                      )}
                      {session.data.items.map(item => (
                        <div
                          key={item.id}
                          className="flex justify-between gap-3 text-sm"
                        >
                          <div>
                            <p>
                              {item.quantity} × {localizedName(item.name, item.nameEs, i18n.locale)}
                            </p>
                            {hasSharedPayments ? (
                              item.paidQuantity > 0 && (
                                <p className="text-xs text-stone-500">{t`${item.paidQuantity} paid by item`}</p>
                              )
                            ) : (
                              <p className="text-xs text-stone-500">{t`Paid: ${item.paidQuantity} · Unpaid: ${item.quantity - item.paidQuantity}`}</p>
                            )}
                          </div>
                          <span className="whitespace-nowrap">
                            {money(item.quantity * item.unitPriceCents)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <dl className="space-y-2 border-t border-stone-200 pt-4 text-sm">
                      <div className="flex justify-between">
                        <dt>{t`Total`}</dt>
                        <dd>{money(session.data.totalCents)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>{t`Paid`}</dt>
                        <dd>{money(session.data.paidCents)}</dd>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <dt>{t`Remaining`}</dt>
                        <dd>{money(session.data.balanceCents)}</dd>
                      </div>
                    </dl>
                    {hasSharedPayments && (
                      <p className="text-xs text-stone-500">{t`Some payments are shared across the table and cannot be assigned to individual items.`}</p>
                    )}
                  </>
                )}
                {requests.error && (
                  <p
                    role="alert"
                    className="text-sm text-red-700"
                  >
                    {t`Could not load requests:`} {requests.error.message}
                  </p>
                )}
                {requests.data && requests.data.some(item => item.status !== 'approved') && (
                  <div className="space-y-2 border-t border-stone-200 pt-4">
                    <h3 className="font-semibold">{t`Requests`}</h3>
                    {requests.data
                      .filter(item => item.status !== 'approved')
                      .map(item => (
                        <p
                          key={item.id}
                          className="text-sm"
                        >
                          {item.quantity} × {localizedName(item.name, item.nameEs, i18n.locale)} —{' '}
                          {item.status === 'pending' ? t`Awaiting staff` : t`Not accepted`}
                        </p>
                      ))}
                  </div>
                )}
                {eligibility.error && (
                  <p
                    role="alert"
                    className="text-sm text-red-700"
                  >
                    {t`Could not check review eligibility:`} {eligibility.error.message}
                  </p>
                )}
                {eligibility.data?.eligible ? (
                  <ReviewForm
                    number={number}
                    token={token}
                    productId={null}
                  />
                ) : (
                  <p className="border-t border-stone-200 pt-4 text-xs leading-5 text-stone-500">{t`Once staff approve an order from this device, you can review products and your experience.`}</p>
                )}
              </div>
            ))}
        </aside>
      </div>
    </main>
  )
}

export function CustomerTablePage() {
  const { t } = useLingui()
  const { number } = useParams()
  const tableNumber = Number(number)
  if (!number || !/^\d+$/.test(number) || tableNumber < 1 || tableNumber > 50) {
    return (
      <main className="p-6">
        <p role="alert">{t`This table link is invalid.`}</p>
      </main>
    )
  }
  return (
    <CustomerTableContent
      key={tableNumber}
      number={tableNumber}
    />
  )
}
