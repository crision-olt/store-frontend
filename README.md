# Store frontend

A React and Vite application for managing a store's catalog, offers, discounts,
restaurant layout, and users. English and Spanish are supported for both the
interface and catalog names.

The **Table ordering** page opens the primary zone, requires staff selection on
every visit and after one minute of inactivity, and lets staff add categorized
products and close tables without recording payments in a full-window workspace.
The **Invoices** page displays closed-table snapshots, including order attribution
and opening/payment/closing times.

The public **Service status** page (`/status`) is available from the sign-in page.
After sign-in, the navigation menu shows the same service, database, and Redis
Pub/Sub connection statuses without opening a separate page. Checks refresh every
30 seconds while visible. Blue dots indicate connected services, red indicates
unavailable services, and gray indicates unknown or unconfigured connections.
The database check does not verify tables or migrations.

This guide explains how the implementation works, where its responsibilities live,
and the tradeoffs of its design decisions. It describes current behavior, not a
roadmap: storing discount definitions is not the same as applying them to invoices,
and displaying permissions is not the same as enforcing authorization.

## Reading guide

- [Frontend and service coverage](#frontend-and-service-coverage)
- [Run the application](#local-development)
- [Null and undefined checks](#null-and-undefined-checks)
- [Non-empty array checks](#non-empty-array-checks)
- [Non-blank string checks](#non-blank-string-checks)
- [Architecture and dependency direction](#architecture-and-dependency-direction)
- [Atomic design and component composition](#atomic-design-and-component-composition)
- [Endpoint hooks, state, and cache keys](#endpoint-hooks-state-and-cache-keys)
- [Products and the shared table](#products-and-the-shared-table)
- [Authentication and session isolation](#authentication-and-session-isolation)
- [Localization and form validation](#localization-and-form-validation)
- [Business rules by feature](#business-rules-by-feature)
- [Excel export](#excel-export)
- [Deployment requirements](#deployment-requirements)
- [Verification and extending the application](#verification-and-extending-the-application)

## Frontend and service coverage

The companion `store-service` README documents the API and database setup.
Keep both READMEs current when either application changes, including differences
between service capabilities and user-facing flows.

This is a source-level comparison of the whole application, not a runtime
integration guarantee. A missing screen does not necessarily mean a feature
needs one.

| Area                      | Frontend                                                                                                                        | Service and differences                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Staff authentication      | Registration, sign-in, sign-out and blocked-session handling.                                                                   | Staff sessions and administrator approval for new registrations.                                                              |
| Users and access          | User management, roles and permission definitions.                                                                              | Administrator-only user management and role/permission changes; permission definitions are not general action enforcement.    |
| Products and categories   | Search, filtering, create, edit, archive, category and subcategory management.                                                  | Paginated product and category APIs. `GET /products/:id` is not used by the frontend. Neither side provides product restore.  |
| Catalog images            | Upload and edit product, category and subcategory images.                                                                       | Validates, stores and serves uploads; also accepts external image URLs.                                                       |
| Allergens                 | Read-only allergen reference and product assignments.                                                                           | Allergen catalog and product-allergen storage.                                                                                |
| Menus and promotions      | Create/edit definitions and preview prices.                                                                                     | Stores definitions; neither side applies them to table orders.                                                                |
| Invoice discounts         | Create/edit definitions and eligible roles.                                                                                     | Stores definitions; neither side applies them to invoices.                                                                    |
| Tables, zones and maps    | Configure tables and zones; place and edit zone-map elements.                                                                   | Stores table, zone and map configuration and validates changes.                                                               |
| Staff ordering            | Select staff, add/decrease items, close tables and review invoices.                                                             | Stores audited orders and receipts; `GET /ordering/invoices/:id` is not used by the frontend, which uses the invoice list.    |
| Payments                  | Payment transport and a mutation hook exist, but the ordering screen has no payment controls.                                   | Records full, equal-split and itemized payments; no payment-provider integration.                                             |
| Customer ordering         | Public menu, Google sign-in, PIN access, requests, order/payment totals and reviews.                                            | Separate customer sessions, table access, requests, reviews and abuse limits.                                                 |
| Table QR printing         | Preview permanent customer ordering QR codes for every configured table at `/table-qr`; print or save as PDF using the browser. | Uses the existing table list; no PDF endpoint or visit PIN is needed.                                                         |
| Customer moderation       | Staff approve/reject requests, reset PINs, view reviews on `/customer-reviews` and block/unblock customers.                     | Provides those operations. `GET /ordering/tables/:number/requests` is unused by the frontend, which uses the aggregate inbox. |
| Excel export              | Exports the filtered product-table snapshot.                                                                                    | Generates XLSX from submitted rows; it does not independently query the product catalog for this export.                      |
| Service status and events | Displays connection status and responds to staff session and ordering events.                                                   | Exposes status and event streams; the simpler `GET /health` liveness endpoint is for infrastructure, not the status UI.       |
| Browser presentation      | Fullscreen maps, language preference, table virtualization and other interaction state.                                         | These are client-side capabilities rather than missing service endpoints.                                                     |

## Design decisions at a glance

| Decision                                                            | Benefit                                                                                  | Cost or limitation                                                           |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Separate domain/application code from React and HTTP.               | Business rules can be tested and reused without rendering UI.                            | More modules; simple operations can remain thin delegations.                 |
| Put endpoint setup and invalidation in feature hooks.               | Consumers share cache behavior instead of repeating it.                                  | Related resources still need deliberate invalidation rules.                  |
| Centralize resource/method identifiers as typed constants.          | Named keys preserve consistent literal values without changing the compiler setup.       | Prefix matching must be distinguished from exact matching.                   |
| Fetch every matching product page, then virtualize rows.            | The table and export operate on a complete filtered result.                              | Network and memory costs still grow with the number of matches.              |
| Project pending creations from mutation state.                      | Immediate feedback without inserting invented records into server data.                  | Pending rows need separate identity, recovery, and export rules.             |
| Push blocked-session events and replace invalidated session caches. | Cleanup need not wait for another request, and late results stay in the old cache.       | SSE requires deployment support; resetting a session discards unsaved state. |
| Calculate offer percentages in integer cents.                       | Currency rounding is explicit rather than accumulated through floating-point operations. | Conversion and rounding rules must stay consistent with the service.         |
| Separate translated UI messages from bilingual catalog fields.      | Interface language can change without rewriting database records.                        | Both message catalogs and translated business data need maintenance.         |

## Null and undefined checks

Use [`isNil`](./src/utils/is-nil.ts) when both `null` and `undefined` mean “no
value,” and [`isNotNil`](./src/utils/is-not-nil.ts) when code needs a value that
is neither. Both functions narrow TypeScript types, and unlike truthiness checks
they keep valid values such as `0`, `false`, and `''`.

Use these helpers only when `null` and `undefined` should have the same meaning.
Keep an explicit `undefined` check when `null` is a distinct, meaningful value.

## Non-empty array checks

Use [`isNotEmptyArray`](./src/utils/is-not-empty-array.ts) when code needs to
know that an array contains at least one item. It narrows the value to
`NonEmptyArray<T>`, so indexing the first item is type-safe inside the guard:

```ts
if (isNotEmptyArray(items)) {
  useItem(items[0])
}
```

Use `!isNotEmptyArray(items)` when the empty-array case is the condition. Keep
`.length` checks when an exact count or threshold matters.

## Non-blank string checks

Use [`isNotBlankString`](./src/utils/is-not-blank-string.ts) when whitespace-only
input should count as blank. The helper trims only to test for content; it
doesn't return or modify the normalized string, so call `.trim()` separately
when the stored value should also be normalized.

## Local development

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy [.env.example](./.env.example) to `.env.local`. Set `VITE_AUTH_SERVICE_URL` to
   the browser-accessible service origin; the default example is
   `http://localhost:3000`. Set `VITE_GOOGLE_CLIENT_ID` to the Google OAuth web
   client ID configured for the frontend origin and in the service.
3. Prepare the companion `store-service` database and start the service. Its
   `AUTH_FRONTEND_URL` must match the frontend origin, normally
   `http://localhost:5173`. Use the same hostname for both applications rather than
   mixing `localhost` and `127.0.0.1`.
4. Start Vite and open the URL it reports:

   ```bash
   pnpm dev
   ```

Database schemas, seed data, migrations, and administrator bootstrapping belong to
the service, not this frontend. When the repositories are checked out side by side,
see the [service setup guide](../store-service/README.md). Registration depends on
the service's seeded `user` role; existing databases must be brought up to date.

`VITE_AUTH_SERVICE_URL` is embedded into the browser bundle by Vite's built-in
handling of `VITE_`-prefixed variables. It is not a server-only secret, and changing it
requires rebuilding the frontend. Requests require an absolute HTTP(S) service URL;
[the URL helper](./src/lib/http.ts) rejects invalid origins instead of silently
falling back to another destination.

## Architecture and dependency direction

### Dashboard navigation

Every dashboard page uses the same initially hidden navigation drawer, on desktop
and mobile. The top-left menu icon opens it over the current page; close it with
the close button, Escape, the backdrop, or by following a link. Language selection
and sign-out remain inside the drawer. Normal pages retain document scrolling and
leave room above their content for the icon; ordering keeps its full-window canvas.

### Printing customer table QR codes

Open **Table QR codes** (`/table-qr`) from the navigation drawer while signed in.
It loads every configured table and displays a permanent link to
`/customer/table/:number`, not a staff ordering link or a visit PIN.
Use the public frontend address customers can reach before generating the printout;
opening it on `localhost` produces links that customers cannot use on their phones.

Select **Print / Save as PDF**, choose A4 portrait at 100% scale, and disable
browser headers and footers. The print layout uses two columns of black-on-white
QR cards with table numbers, scan instructions and fallback links. Each code has a
four-module quiet zone and prints at 50 mm. The browser handles printing and PDF
saving; there is no PDF download service or new dependency.

### Reading customer reviews

Open **Customer reviews** (`/customer-reviews`) from the navigation drawer while
signed in. The page replaces the ordering-map review popup and displays the
most recent 100 restaurant and product reviews, with ratings, reasons, table
numbers and timestamps. Multiple clients can review the same open table; each
review remains a separate entry. A repeat submission by the same client for the
same product or restaurant updates that client's existing review for the visit.
Reviews remain available after the table closes.

### Taking table orders

Before using `/ordering`, apply the companion service's repeatable
`sql/user-profiles.sql`, `sql/ordering.sql` and `sql/ordering-close.sql` migrations and configure a zone
with placed tables in Zone maps. Existing installations must run
`sql/ordering-close.sql` before deploying payment-free closure.
Set a primary zone in Zones to make it the initial view; otherwise the screen
asks which zone to use.

- Product, category, and subcategory forms can upload JPEG, PNG, or WebP
  images to the store service. Images are resized to at most 1600 pixels on
  their longest edge and stored in PostgreSQL so they do not depend on external
  hosts. Existing image URLs remain supported. If an unsaved upload is removed
  to free storage, upload it again before saving. See the store service README
  for configuration, migration, limits, and backup requirements.
- Select the staff member from the blocking bubble picker on every visit.
  Bubbles display full names, initials and each user's chosen color, with email
  underneath to distinguish people sharing a name.
  The page locks again after exactly 60 seconds without pointer, keyboard or
  scrolling activity, including time spent in a background tab. Choose a person
  again to unlock it; pending confirmations are discarded. Staff bubbles beside
  the zone selector switch the active person in one click, without opening a
  picker. The selected bubble is highlighted and checked. On narrow screens the
  bubbles move below the zone selector and scroll horizontally when needed;
  the selected bubble stays in view when the available width changes.
  This is attribution, not another login; the backend records the authenticated
  account separately on each addition.
- Select a table to open its product/order sidebar. Each product click adds one
  unit as a separate audited addition with the current catalog name and price.
- Ordering fills the application window immediately, with no persistent dashboard
  sidebar. The navigation icon opens dashboard links over the map without leaving
  this full-window layout. Browser fullscreen is optional and can be entered or
  exited using the fullscreen button. Other dashboard pages use the same hidden navigation
  drawer while retaining their normal scrolling content.
- Choose a product category to see products without a subcategory immediately;
  choose a subcategory to see its products. Search filters the current group.
  Categories and subcategories can have optional image URLs, edited in
  **Manage categories**. Images appear behind their selection buttons, with a
  dark overlay and a checkmark for the selected group. Missing or unavailable
  images never prevent selecting a group.
- Switch zones inside the canvas. Empty, open and partially paid tables have
  distinct colors and text labels. Server-sent events refresh orders as they
  change; while the event stream is disconnected, the app polls every five
  seconds and refreshes again when it reconnects. While connected, it also
  refreshes every 30 seconds to recover missed notifications. Redis subscriber
  recovery triggers an immediate refresh for that service instance's SSE clients.
- Use **Close table and generate invoice**, then confirm, to free the table and
  save its invoice without selecting a payment method or recording a payment.
  Existing payments remain in the receipt, and unpaid amounts stay outstanding.
  Payment splitting APIs remain available, but payment controls are intentionally
  absent from this ordering screen for now.

Closed tables become available again and appear in
`/invoices`. Receipts preserve table/product/staff names and prices independently
of live records. Invoice history shows 50 receipts at a time with an older-page
button. Amounts use the existing EUR convention and timestamps display in the
browser's timezone.

Registration asks for a first name; surname starts empty and color starts black.
New staff registrations require administrator approval before sign-in.
The Users page lets you edit both names and choose from nine named, muted colors
with visual swatches. Existing users initially use the email prefix as their name
until edited. New order/payment snapshots retain the full name at that moment;
editing a profile does not rename historical invoice entries.

Stale mutations are rejected without overwriting newer orders. Review refreshed
data before retrying. After a network failure, reload before retrying to determine
whether the change was recorded. Offers, invoice-wide discounts, refunds, kitchen
workflow, reservations and payment-provider integrations are not part of this flow.

### Customer ordering

The table QR opens `/customer/table/:number`, where the menu is public. Customers
sign in with Google before using a six-digit table PIN to access the table, request
items, see order and payment totals, or leave eligible reviews. Staff approve or
reject requests, reset a table PIN when necessary, and can block or unblock customer
accounts from the customer requests panel. Blocking does not automatically decide
existing requests.

The service limits a browser to one open table and 10 item requests per five
minutes. Clearing browser storage or changing browsers bypasses these limits;
neither Google sign-in nor the QR proves physical presence. Staff should verify
the guest is at the table before approval.

Configure `VITE_GOOGLE_CLIENT_ID` to match the service's `GOOGLE_CLIENT_ID` and
register the frontend origin with Google. The service README lists the required
customer-account and visit migrations and `CUSTOMER_VISIT_SECRET` setup.

### Category images

Apply the service's repeatable [category image migration](../store-service/sql/category-images.sql)
before deploying this feature on an existing database.
Create or edit a category/subcategory with a public HTTP(S) image URL; clear the
field to remove it. A preview loads after leaving the field, and image errors are
shown explicitly. File uploads and image hosting are not provided.

The browser loads images directly from the supplied host without a referrer.
Use trusted image hosts and appropriately sized images: their availability and
download size remain outside the application's control.

Products also support image URLs in their create and edit forms. Apply the
service's [product image migration](../store-service/sql/product-images.sql)
before deploying to an existing database. Product images appear on ordering tiles.

### Separate business rules from framework and transport details

The application combines feature-oriented boundaries with shared technical folders.
Business code is grouped under [src/features](./src/features); reusable presentation,
routing, and platform code remain outside those features.

| Layer              | Location                                                                                 | Owns                                                                                      | Does not own                                        |
| ------------------ | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Presentation       | [pages](./src/pages), [components](./src/components)                                     | Rendering, form interaction, dialogs, navigation, and user-facing messages.               | HTTP requests and duplicated cache keys.            |
| Server-state hooks | `src/features/<feature>/hooks.ts` and, for some features, `hooks/`                       | Query/mutation setup, cache identity, invalidation, and cache updates.                    | Domain rules and JSX.                               |
| Application        | `src/features/<feature>/application`                                                     | Feature operations, input normalization, and orchestration through repository contracts.  | React state and concrete HTTP clients.              |
| Domain             | `src/features/<feature>/domain`                                                          | Feature types, repository interfaces, pricing, and validation rules independent of React. | TanStack Query, browser APIs, and network requests. |
| Infrastructure     | `src/features/<feature>/infrastructure`, `src/lib/*-api.ts`                              | Repository implementations, HTTP, response validation, and transport errors.              | Dialog state and translated UI messages.            |
| Composition        | Feature entry points such as [users.ts](./src/features/users/users.ts)                   | Constructing adapters and injecting them into application operations.                     | New business rules.                                 |
| Shared platform    | [providers](./src/providers), [hooks](./src/hooks), [UI primitives](./src/components/ui) | Session/query setup and reusable application/UI behavior.                                 | Feature-specific business decisions.                |

The runtime request path goes outward toward HTTP, but application dependencies
point toward contracts:

```text
Page / component
  -> feature hook
     -> application use case
        -> repository interface

API adapter implements the repository interface
  -> existing API module
     -> HTTP service

Feature composition connects the use case to the adapter.
```

For example, the [user use cases](./src/features/users/application/users.ts) receive a
repository rather than importing a concrete API client. The
[adapter](./src/features/users/infrastructure/users-api-adapter.ts) implements that
contract; [the composition entry point](./src/features/users/users.ts) wires them
together.

**Reasoning:** changing transport details should not require rewriting business
rules or page components. Tests can supply a repository double without rendering
React or making HTTP requests.

**Tradeoff:** this introduces more modules and some use cases currently just
delegate. Those boundaries provide replaceable dependencies; they do not justify
inventing a new view model, service, or abstraction for every field. Keep a domain
object when it already fits the view, and extract logic when it has a concrete
responsibility.

### Keep transport and response validation together

Feature adapters reuse the existing `src/lib/*-api.ts` modules instead of introducing
a second HTTP implementation. Those modules construct requests, include cookies,
validate JSON response shapes with Zod, and expose errors with HTTP status
information. Binary workbook downloads have their own Blob-handling path.

For example, [the products API](./src/lib/products-api.ts) checks product/category
response shapes before returning them. A malformed response is an error, not an
empty catalog. The UI can distinguish a failed request from a successful empty
result and offer a retry.

HTTP status handling remains contextual: a duplicate product SKU and an invalid
login need different messages even though both originate at the network boundary.
Infrastructure reports the failure; the feature/UI decides how to present it.

## Atomic design and component composition

The UI uses atomic design as a **composition guide**, not a strict directory
hierarchy. Shared building blocks live in `components/ui`; application components
are grouped by feature and composed into pages. The labels below describe their
role, not a requirement to create `atoms`, `molecules`, or `organisms` folders.

| Level                         | Responsibility                                                               | Example                                                                                                                                                                                                      |
| ----------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Primitives (atoms)            | Provide reusable controls and styling without feature-specific decisions.    | [Button](./src/components/ui/button.tsx), [Badge](./src/components/ui/badge.tsx), and [Select](./src/components/ui/select.tsx).                                                                              |
| Composed controls (molecules) | Combine primitives for a focused interaction.                                | [PermissionMultiSelect](./src/components/access/permission-multiselect.tsx) combines Select and Badge, receives permissions and selected IDs, and reports changes through a callback.                        |
| Feature sections (organisms)  | Assemble controls into a cohesive domain interaction.                        | [ProductForm](./src/components/products/product-form.tsx) handles product fields; [OrderingContent](./src/components/ordering/ordering-page/ordering-content.tsx) coordinates ordering controls and the map. |
| Layouts and pages             | Supply the shared shell and compose the screen with its page-level behavior. | [StoreLayout](./src/components/store-layout.tsx) provides the shell; [OrderingPage](./src/pages/ordering.tsx) composes it with authentication, fullscreen handling, and ordering content.                    |

These are useful descriptions rather than mutually exclusive rules: a feature
section may also coordinate data or local state. Shared UI files can expose
related compound parts together, as [Select](./src/components/ui/select.tsx) does.

### Where to put a component

- Put generic controls in [components/ui](./src/components/ui); put domain-specific
  controls and sections in their feature folder under [components](./src/components).
- Keep a page responsible for screen composition and state that belongs at the
  screen boundary. Extract a form, section, or interaction when it has a clear
  responsibility. For example, the
  [product dialog](./src/components/products/create-product-dialog.tsx) owns dialog
  and request coordination, while the
  [product form](./src/components/products/product-form.tsx) owns its fields.
- Keep state near its consumers and lift it when multiple children need the same
  value. Extracting a component does not by itself prevent rerenders; avoid adding
  memoization or passing state through extra layers without a demonstrated need.
- Keep small, tightly coupled helpers together when separate files would only
  add indirection. Component names and feature boundaries matter more than a
  rigid one-component-per-file rule.

### Loading skeletons

Use the existing [Skeleton](./src/components/ui/skeleton.tsx) primitive rather
than adding a separate skeleton package. The app already uses shadcn/ui
components and Tailwind theme tokens; this source-owned component matches
`bg-muted`, needs no runtime dependency or global stylesheet, and stays easy to
customize. By comparison, `react-loading-skeleton` requires installing its
package and importing its stylesheet. See the
[shadcn Skeleton docs](https://ui.shadcn.com/docs/components/skeleton) and
[react-loading-skeleton setup](https://github.com/dvtng/react-loading-skeleton#readme).

Compose shapes to match the content that is about to appear, and wrap them in
[LoadingStatus](./src/components/ui/loading-status.tsx) with a translated label.
The wrapper announces the loading state to assistive technology while the
decorative shapes stay hidden from it. Skeleton animation also turns off when
the user requests reduced motion.

```tsx
{
  items.isPending ? (
    <LoadingStatus
      label={t`Loading items…`}
      className="space-y-3"
    >
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-3/4" />
    </LoadingStatus>
  ) : items.isError ? (
    <LoadError />
  ) : items.data.length === 0 ? (
    <EmptyState />
  ) : (
    <ItemList items={items.data} />
  )
}
```

Use skeletons for initial content loading when the final layout is known. Keep
errors and empty results as distinct states; when cached content is already
visible during a background refetch, avoid replacing it with skeletons. Use
action-specific feedback for mutations and other short operations.

### Where to put a hook

- Feature server-state hooks belong in `src/features/<feature>` and own query or
  mutation configuration and cache synchronization. For example,
  [useCategories](./src/features/products/hooks/use-categories.ts) uses the
  catalog operation and shared query key.
- Products and ordering place individual hooks in `hooks/` and re-export their
  public hooks from [products/hooks.ts](./src/features/products/hooks.ts) and
  [ordering/hooks.ts](./src/features/ordering/hooks.ts). Consumers can keep using
  those entry points. Other features, such as
  [access](./src/features/access/hooks.ts), currently group related hooks in one
  file; not every feature has been split.
- Keep behavior specific to one component near that component: the map canvas
  uses [useMapCamera](./src/components/restaurant/zone-map-canvas/use-map-camera.ts)
  for its camera and pointer interaction. Shared application hooks live in
  [src/hooks](./src/hooks), such as
  [useOrderingStaffSelection](./src/hooks/use-ordering-staff.ts).
- Extract a hook for a distinct, testable responsibility or shared behavior, not
  merely to move lines. Reuse shared mutation and cache logic, such as
  [useOrderMutation](./src/features/ordering/hooks/use-order-mutation.ts), instead
  of copying it into each action.

## Endpoint hooks, state, and cache keys

### Server state and local interaction state are different

| State                         | Owner                                                               | Example                                                        |
| ----------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------- |
| Data fetched from the service | TanStack Query through endpoint hooks.                              | Users, roles, product lists, and zones.                        |
| Request lifecycle             | Query/mutation results.                                             | Pending, fetching, error, and mutation variables.              |
| Temporary interaction state   | The relevant page, form, or table.                                  | Open dialog, selected editor, filters, and confirmation state. |
| Cross-session cache lifecycle | [SessionQueryProvider](./src/providers/session-query-provider.tsx). | Replacing the query client after session invalidation.         |
| Language preference           | [i18n.ts](./src/i18n.ts).                                           | The persisted locale.                                          |

The application does not need a second global store containing copies of query
results. A page coordinates interaction state while hooks coordinate server state.
This keeps cache synchronization in one place rather than making every component
responsible for refreshing its own copy.

### One endpoint hook owns the query setup

The [Users page](./src/pages/users.tsx), for example, calls `useUsers`, the shared
`useRoles`, and `useCreateUser`. It renders their data/errors and resets the create
form after success; it does not repeat `useQuery` options or construct cache keys.

The request lifecycle is:

1. The hook supplies its centralized key and application operation to TanStack Query.
2. The operation calls its repository; the adapter delegates to the API module.
3. Validated data enters the query cache, and consumers render the result.
4. A mutation calls the corresponding operation.
5. Hook-owned invalidation or a cache update synchronizes affected readers. UI
   callbacks handle the form/dialog response, with ordering kept explicit.

Shared resources use shared hooks. Users, Access, and Discounts all consume roles
through [the access hooks](./src/features/access/hooks.ts). They therefore share
cached data and in-flight requests rather than maintaining separate role lists.
Sharing a key does not make data permanently fresh: normal query freshness and
refetch behavior still apply.

Endpoint query hooks default to `retry: false`, so failures can reach the existing
error/retry UI without a hidden sequence of automatic retries. Callers can pass
supported query options such as `enabled`; hook option types exclude `queryKey` and
`queryFn`, and mutation options exclude `mutationKey` and `mutationFn`.

### Resource, method, and parameters identify a cached operation

[query-keys.ts](./src/lib/query-keys.ts) is the source of truth for identifiers and
keys:

```ts
queryKeys.users
// [Service.Users, HttpMethod.GET]

queryKeys.productList({ search: 'milk', sortBy: 'price', sortOrder: 'asc' })
// [Service.Products, HttpMethod.GET, { search: 'milk', sortBy: 'price', sortOrder: 'asc' }]

mutationKeys.archiveProduct
// [Service.Products, HttpMethod.POST, 'archive']
```

- `Service` identifies a resource, not a backend hostname or deployment.
- `HttpMethod` names the request method; GET queries and write mutations are not
  interchangeable cache entries.
- Parameters that change a query result belong in its key. Different filters must
  not overwrite each other's product results.
- Operation suffixes distinguish endpoints sharing a resource and method, such as
  product creation and product archiving.

`Service` and `HttpMethod` are `as const` objects with derived union types.
This gives named, typed identifiers while preserving literal string values.
The [TypeScript configuration](./tsconfig.app.json) enables `erasableSyntaxOnly`,
so a runtime TypeScript `enum` would require changing the compilation model.

### Invalidate broadly; match a specific mutation exactly

`queryKeys.products` is the GET resource prefix. Invalidating it covers filtered
product query variants without reconstructing the currently selected filters.
Mutation hooks use these centralized prefixes instead of copying strings into
pages.

Prefix matching needs care for pending mutations: the create-product POST key is a
prefix of the archive-product POST key. The pending-row selector uses `exact: true`
so archiving cannot appear as a temporary product creation.

**Tradeoff:** central keys make naming and invalidation consistent, but they are
still cache contracts. A new endpoint needs a deliberate identity and an explicit
decision about which existing readers become stale after it succeeds.

## Products and the shared table

### Server filtering with complete result loading

The [Products page](./src/pages/products.tsx) owns filter and sort state and converts
it to service query parameters. The product table uses manual filtering/sorting:
the server determines which records match and their order instead of the table
reapplying those operations to a partial result.

Products are not paged in the UI. The API supports pagination, while the
frontend loads the complete matching result for the product table and
full-result export.
[listAllProducts](./src/lib/products-api.ts) requests pages of 100 sequentially until
the reported total is reached. If a page is empty before completion, it throws
instead of presenting a truncated result as complete.

Filter changes are debounced by 300 ms before becoming request parameters.
`keepPreviousData` retains the previous dataset while the next query loads rather
than emptying the table on every change. An invalid minimum/maximum price range
disables the product query and displays validation feedback.

Changing the category resets the dependent subcategory filter. The form/table state
and the applied request state are separate, allowing the UI to represent an edit
before the next dataset arrives. Export is disabled while data is loading/fetching,
after query errors, for invalid ranges, or while raw filters differ from the
debounced filters. This prevents exporting the previous filter result as if it
matched the newly edited filters.

**Reasoning:** one complete filtered dataset supports the table and full-result
export without treating the currently visible screen as the entire catalog.

**Tradeoff:** pagination limits each HTTP response, not total browser memory or
total download time. A large matching catalog still requires multiple requests and
loads all matching rows. Virtualization reduces DOM work; it does not solve this
network/memory cost.

### A reusable table owns table behavior, not product rules

The shared [table module](./src/components/table/README.md) provides sorting,
filtering, column visibility/order, sizing, loading states, and virtualized rows.
Feature-specific columns and filters are configured separately, for example in
[the product column configuration](./src/components/products/products-table-columns.config.ts)
and [filter configuration](./src/components/products/products-table-filters.config.ts).

Virtualization is enabled by default, so a long result does not require mounting
every row at once. The container memoizes layout calculations from their relevant
layout inputs rather than depending only on the table instance. Automatic sizing
has a cost, particularly with large datasets or complex cells; see the table
module's guide before enabling more expensive sizing behavior.

These are separate performance decisions: shared query data avoids duplicate
sources of truth, layout calculation reuse avoids unnecessary work, and
virtualization limits rendered rows. None is a guarantee that every React rerender
is avoided.

### Creation uses a temporary projection, not a fake server record

The [product dialog](./src/components/products/create-product-dialog.tsx) and
[product hooks](./src/features/products/hooks.ts) split responsibilities:

1. The form gathers the complete input. The
   [create use case](./src/features/products/application/create-product.ts) trims
   names and SKU and normalizes an empty description before repository submission.
2. Creating closes the dialog while the request runs.
3. [ProductsTable](./src/components/products/products-table.tsx) observes matching
   pending create mutations and projects temporary rows with negative mutation
   identifiers. These rows are not inserted into the product query cache.
4. A failed request removes the pending projection and reopens the form with its
   submitted values, so the user can correct and retry it.
5. Settlement invalidates product queries, before the caller's `onSettled`
   callback, so the service remains the source of truth for the resulting list.

**Reasoning:** the interface acknowledges a submitted creation immediately without
inventing a persistent product ID or duplicating the service's filter/sort rules
inside an optimistic cache insertion.

**Tradeoff:** the pending row is only a local projection, not proof of persistence.
It must be excluded from export, and a failure can reopen the editor.

Editing uses the existing record and preserves the page's filter/sort state.
Archiving is a separate POST operation followed by invalidation on success. The
service preserves the archived product and its SKU while excluding it from active
listings; there is no restore screen. Existing service databases created before
archiving need `sql/products-archived.sql`.

## Authentication and session isolation

### Startup and protected page entry

[main.tsx](./src/main.tsx) activates the initial locale before rendering, then mounts
the localization provider, browser router, and session query provider.
[App.tsx](./src/App.tsx) defines login/register and feature routes; unknown routes,
including the default `/` destination, redirect to `/products`.

Protected pages render through [RequireAuth](./src/components/auth/require-auth.tsx).
It calls `useCurrentUser`, which requests `/auth/me` and keeps that query fresh for
60 seconds, revalidating every 60 seconds while mounted. While checking it shows
a loading state; `401` navigates to login with the requested path, and other
errors offer a retry.

The frontend sends `credentials: 'include'` for authentication requests rather
than reading a token from local storage and adding its own Authorization header.
The service manages the HTTP-only session cookie.

### Distinguish invalid credentials from an expired protected session

The protected [RequireAuth](./src/components/auth/require-auth.tsx) shell installs
[useSessionGuard](./src/hooks/use-session-guard.ts), including during its loading
and session-check failure states. The guard observes query and mutation cache
errors. A failure whose status is
`401` resets the session and navigates to login with the current pathname and search
parameters as the return destination.

Login itself is outside that authenticated layout. A `401` from the login form
means invalid credentials and remains a form error instead of starting another
protected-session redirect. A `403` produces the blocked-account message; other
login failures use a generic server error.

Keeping the guard outside the dashboard content matters: a temporary `/auth/me`
failure hides the dashboard, but a later `401` must still clear private cache
before returning to sign-in.

**Reasoning:** the same HTTP status has different meanings in a public
authentication form and an already-authenticated workflow.

### Blocking is pushed through SSE, not discovered only by polling

[useSessionEvents](./src/features/auth/hooks.ts) subscribes through the auth adapter
to `GET /auth/events` using `EventSource` with credentials. On a `blocked` event:

1. The transport closes the event stream.
2. The hook starts logout immediately.
3. The session guard resets the session and navigates to `/login` with blocked
   notice state, without waiting for logout to finish.
4. If logout fails, the error is logged; it does not prevent local session cleanup.

This ordering matters. Waiting for logout would delay cleanup when the request is
slow or fails. Periodic `/auth/me` revalidation detects missed blocking events or
expired sessions through the same `401` cleanup path. This is session validation,
not token refresh. Ordering and authentication intervals run while their queries
are enabled and the page is visible; browser scheduling and network availability
can delay checks, and stale queries refresh when the page regains focus.

### Replace the query client when the session is invalidated

[SessionQueryProvider](./src/providers/session-query-provider.tsx) does more than
empty a shared cache. Its reset function:

1. Clears the old query client.
2. Creates a new client and increments a session generation.
3. Remounts the query-provider subtree with that generation as its key.

A request or mutation started under the old session may finish late and still
reference the old client. Giving the next session a different client prevents that
late result from repopulating the next session's cache.

**Tradeoff:** the subtree remount discards local state, including unsaved edits.
That is preferable to carrying session-scoped data into a different session.
Explicit sign-out has its own existing flow: only after logout succeeds does the
layout clear its current client and navigate to login.

### Preserve a frontend return destination

The login/register links preserve a valid `redirect` parameter through
[redirect helpers](./src/lib/redirect.ts). After successful authentication, the
forms navigate to it, or to `/` when none is accepted.

The current validator accepts strings beginning with `/` but not `//`. The
supported use case is returning to a path inside this frontend, not redirecting
users to another application's origin. Do not treat this helper as a general
cross-application SSO redirect policy.

## Localization and form validation

### Interface language and stored business names are separate

[Lingui configuration](./lingui.config.ts) defines English as the source language
and English/Spanish catalogs. UI messages use Lingui macros; catalogs live under
[src/locales](./src/locales).

[Locale detection](./src/i18n.ts) checks the stored preference first, then the
browser's two-letter language, then falls back to English. Activation dynamically
imports the catalog, updates Lingui, persists the choice, and updates the document
language. The [language selector](./src/components/language-switcher.tsx) changes
that application-level preference.

Catalog names are data fields, not translation message IDs. Products, categories,
and subcategories store English and Spanish names; older records without a Spanish
name display the English fallback. Saving the bilingual forms requires both names.
This permits dynamic catalog data without generating translation catalogs from
database records.

### Keep validation messages synchronized with the active locale

Login and registration use React Hook Form with Zod resolvers.
[Schema factories](./src/lib/auth-schemas.ts) receive the active Lingui instance,
so validation creates messages in the current language.

- Login requires a valid email and a nonempty password.
- Registration also requires at least eight password characters and matching
  confirmation.
- Confirmation is a frontend concern: registration sends email/password, not the
  confirmation field.

Changing locale does not automatically replace error strings already produced by
a resolver. [useRevalidateOnLocale](./src/hooks/use-revalidate-on-locale.ts) reruns
validation for fields that currently have errors, excluding root/server errors.
This updates displayed field errors without resetting entered values or validating
every untouched field. Root errors are rendered from their error type in the page.

Frontend validation improves feedback, but the service remains authoritative for
uniqueness, valid references, and accepted requests. A valid local form is not a
guarantee that a write will succeed.

## Business rules by feature

### Catalog and allergens

Categories/subcategories are separate catalog resources, including categories with
no products. Product forms use category IDs and a dependent subcategory selection,
not category display names as identifiers.

The [Allergens page](./src/pages/allergens.tsx) is a read-only reference to the
14 EU food allergen categories in English and Spanish. Product forms show the
available allergens as checkboxes for assigning those IDs. An empty selection
means no allergens were recorded; it must not be presented as a claim that the
product is allergen-free.

### Menus and promotions

An offer is either a **Menu** with a fixed bundle price or a **Promotion** applying
a percentage discount to eligible products. A menu contains one of each selected
product; optional qualification rules count different selected products, not
repeated units of the same product.

The [offer pricing rules](./src/features/offers/domain/offer-pricing.ts) are
independent of React:

- Amounts must be finite and have at most two decimal places.
- A menu allows a zero fixed price; a promotion requires a percentage greater than
  zero and no greater than 100.
- An optional minimum must be an integer between one and the selected product count.
- Product prices are converted to integer cents before summing. Percentage
  arithmetic uses integer/`BigInt` calculations and rounds back to cents, rather
  than accumulating floating-point currency operations.

For example, products totaling 10.00 with a 10% promotion preview a total of 9.00.
The [Offers page](./src/pages/offers.tsx) manages definitions and previews; it does
not apply offers to orders. Archived products must be removed from a bundle before
saving it.

### Invoice discount definitions

The [Discounts page](./src/pages/discounts.tsx) manages invoice-wide discount
definitions and their eligible roles. [Domain validation](./src/features/discounts/domain/discount-rules.ts)
checks amount precision and valid fixed/percentage ranges, and the form requires
at least one valid role.

Role eligibility here is discount configuration, not evidence that the frontend or
service enforces role permissions for every action. This page does not calculate
or persist discounted invoices. Existing service databases need `sql/discounts.sql`.

### Restaurant tables and zones

The [Tables page](./src/pages/tables.tsx) configures the number of tables and each
table's capacity, outdoor flag, and accessibility flag.

Shrinking the count asks for confirmation. The resize request includes both the
requested count and the previously observed `expectedCount`, rather than treating
the user's cached count as guaranteed current. Resize success replaces the table
cache and invalidates zones, since changing tables can affect zone assignments.

The [Zones page](./src/pages/zones.tsx) groups tables, tracks outdoor-area support,
and allows a base zone. Its editor excludes tables assigned to other zones.
Disabling outdoor support removes outdoor selections when the form is saved.

The [restaurant hooks](./src/features/restaurant/hooks.ts) preserve consistency
after a zone save by canceling zone queries before updating cached results. If the
saved zone becomes the base, the cache clears the previous zone's base flag.
The hook then refreshes zone data. Conflict/invalid-input responses trigger
refreshes of the zone and table data so corrections use current information.

**Reasoning:** related resources must be refreshed together, and an older in-flight
zone response must not overwrite the just-saved result. The UI's restrictions are
not a substitute for service-side validation.

Apply the service's table/zone schema changes before using these pages; the setup
order is tables before zones.

### Users, roles, and permissions

The [Users page](./src/pages/users.tsx) lists and edits users and lets a user-creation
form select a role. Role selection starts empty and must be explicit; the UI does
not silently assign a default role. The list filters the loaded data client-side
by email substring, exact role ID, and active/blocked status.

Editing can change email/role and optionally password; leaving the password out
preserves it rather than submitting an empty replacement. Blocking asks for
confirmation. The UI does not disable a current user's own block action in advance;
it presents the service's `409` response as a self-block error.

The [Access page](./src/pages/access.tsx) manages permission definitions and the
permissions attached to roles. Assigning a role to a user belongs to the Users
workflow, not the Access page.

Cache dependencies follow the data relationships:

- User mutations run their success callback and then invalidate users.
- Permission edits/deletes invalidate permissions and roles because role data
  contains permission information.
- Role edits/deletes invalidate roles and users because user data contains role
  information.

Protected/default roles are not disabled in advance in the Access UI. The service
can reject an operation with `409`, and the interface explains possible protection,
duplication, or assignment conflicts rather than pretending the write succeeded.

**Current authorization boundary:** `RequireAuth` verifies a session; it does not
hide routes by role or permission. The service restricts user management and
role/permission changes to administrators; active staff may read roles and
permissions. Permission records themselves are not a general authorization
mechanism for other actions. Hiding controls is not an authorization boundary.

The service's seeded default role is used by public registration. Its README
documents protected-role rules and initial administrator bootstrapping.

## Excel export

The [download button](./src/components/products/download-products-button.tsx)
creates a snapshot from the current product table:

1. Take the current row model, not only rows mounted by virtualization.
2. Exclude unsaved/pending products.
3. Use visible exportable columns in their displayed order; omit action columns.
4. Preserve data types such as numeric prices and ISO creation dates instead of
   scraping formatted cell text.
5. Submit the table through [useDownloadExcel](./src/hooks/use-download-excel.ts)
   and the export use case to the service's `/exports/xlsx` endpoint.

The frontend prepares table data; the service generates the styled workbook.
Because the product view loads all matching pages, export covers the loaded
filtered/sorted result, not just the visible scroll window.

The [export transport](./src/lib/exports-api.ts) POSTs JSON and reads the response
as a Blob. It creates an object URL, clicks a temporary download anchor, removes
the anchor, and revokes the URL after one second to release that browser resource.
Errors can be retried without resetting table configuration. There is currently
no explicit cancel control or abort signal for the export request.

**Tradeoff:** this keeps column visibility/order consistent with the view, but
export still depends on having the relevant dataset loaded. It is not an
independent server-side query over an arbitrarily large catalog.

## Deployment requirements

Build the frontend with `pnpm build` and serve the generated `dist` directory.
Because routing uses `BrowserRouter`, the static host must serve the SPA entry
point for application paths such as `/products` and `/users`, not return a file
404 on direct navigation.

| Requirement                                              | Why it matters                                                                |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Set `VITE_AUTH_SERVICE_URL` at frontend build time.      | Vite embeds it in the generated JavaScript.                                   |
| Set `VITE_GOOGLE_CLIENT_ID` at frontend build time.      | Customer sign-in must use the same Google OAuth client ID as the service.     |
| Set service `AUTH_FRONTEND_URL` to the browser origin.   | Credentialed CORS must allow the actual frontend origin.                      |
| Use compatible sites/hostnames for frontend and service. | The service uses a `SameSite=Lax` session cookie.                             |
| Use HTTPS in production.                                 | The service marks production cookies `Secure`.                                |
| Preserve streaming for `/auth/events`.                   | Proxies must not buffer or prematurely close the SSE response.                |
| Apply the service's current migrations and seeds.        | The frontend expects the matching catalog, roles, and session-related schema. |

The companion service keeps live SSE connections in each instance and distributes
events through Redis Pub/Sub when every instance uses the same `REDIS_URL`.
Without Redis, push delivery is local only. Subscriber recovery refreshes local
ordering clients; the 30-second ordering refresh and 60-second session
revalidation cover missed notifications while the browser SSE connection remains
open. Pub/Sub remains best effort, not a durable event log or replay guarantee.

## Verification and extending the application

### Zone-map editor

Open **Zone maps** (`/zone-maps`) and select an existing zone. Place its assigned
tables, then add bars and wall segments. Drag items with a mouse or finger, or
edit their position and size in the tools panel. Arrow keys move the focused item
by 10 units; Shift + arrow moves it by 1. Rotate swaps width and height.
Select an item to reveal its bottom-right resize handle. Drag the handle to
change width and height without moving the item's top-left corner. Arrow keys
on the handle change its size with the same 10-unit/1-unit steps.
Width and Height fields accept a complete value before applying it on blur or
Enter. Invalid sizes show an error and preserve the previous dimensions.

Table numbers, capacity, outdoor status (Sun), and accessibility (Accessibility)
remain visible. Tables cannot overlap each other. Each zone has its own **Map
width** and **Map height** settings (320–10000 units), saved with its layout.
The default remains 2000 x 1400 and supports all 50 configured tables alongside
room features. A smaller size is rejected if it would clip an existing item;
changing the workspace size never scales or moves items.
Reapply the service's `sql/zone-maps.sql` migration before using these settings.
It adds dimension columns while preserving existing layouts and versions.

Pinch or use trackpad pinch/Ctrl+wheel to zoom (75%–150%), and scroll or swipe
to explore the map. Zoom buttons, percentages, and zoom help text are not displayed.
Zoom changes only the view, not saved coordinates. Tables remain at least
54 x 54 CSS pixels even at the smallest zoom; resize handles remain at least
44 x 44. Handles sit over the corners rather than covering the table's center,
with a small viewport margin keeping them reachable at the map edges.
The normal map viewport is capped at 70dvh/700px rather than stretching the mobile page.
Use the **Enter fullscreen** icon inside the map's top-right corner to fill the
browser window with only the map.
On supported browsers this also enters native fullscreen, hiding the browser
toolbar like a fullscreen video. If unavailable or denied, a notice appears and
the map still fills the current window.
The overlaid **Exit fullscreen** icon or Escape returns to the editor, preserving zoom,
scroll position, table selection, and unsaved layout changes.
Selection and keyboard focus use background highlights, not an outer focus ring.
**Preview table selection** lets you test tapping tables without moving them.
In preview, swiping over tables pans the map; tapping selects. Pinching inside
the map and trackpad pinch/Ctrl+wheel zoom only the map, centered on the gesture.
Page zoom remains available outside the map; the viewport meta does not disable it.
In the editor, swipe empty space to pan and drag an item to move it. Adding a
second finger cancels an unfinished item move/resize and starts map pinch zoom.
Gesture tracking updates the DOM directly, committing React camera state on
release rather than rendering every pointer move.
The reusable canvas can also serve the future Table management screen.

Save explicitly, or discard changes before switching zones. Removing a table
from the map does not delete it or change its zone. Layouts are stored by the
service, not in this browser; apply its `sql/zone-maps.sql` migration first.
Conflicting saves retain the draft and require reloading rather than overwriting
another user's layout. Reload is enabled after saving or discarding changes.
Tables removed from a zone are omitted from its map.

Touch dragging, scrolling, and selection still need verification on a real phone.

### Checks and what they establish

| Command                             | Checks                                                                       |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| `pnpm test`                         | Vitest unit and interaction tests.                                           |
| `pnpm test:e2e`                     | Playwright end-to-end tests against a mocked API (starts the dev server).    |
| `pnpm exec vitest run <test-files>` | A focused selection of tests.                                                |
| `pnpm lint`                         | Import-alias checks and Oxlint.                                              |
| `pnpm format`                       | Format supported files with Oxfmt; pass paths after `--` to limit the scope. |
| `pnpm format:check -- <paths>`      | Check formatting for selected files.                                         |
| `pnpm build`                        | Strict TypeScript checks and the production Vite build.                      |
| `pnpm extract`                      | Extract/refresh Lingui message catalogs after changing UI copy.              |

Oxlint rejects unnecessary `else` branches after returns and redundant ternaries.
It warns on nested ternaries, duplicate imports, inconsistent type-only imports,
useless JSX fragments, and nested component definitions that can remount during
rendering. These warnings support incremental cleanup without enabling noisy
rule categories project-wide.

Oxfmt follows the existing single-quote, no-semicolon style, keeps single-parameter
arrow functions concise, sorts imports into built-in, package, `@/`, relative and
style groups, sorts Tailwind utility classes, and places JSX attributes on separate
lines. It wraps code at 100 columns. Formatting is being adopted incrementally;
use `format:check` with changed paths until existing source files have been
formatted.

Tests cover different boundaries: pure domain calculations, application operations
with repository doubles, API response/error handling, hooks and cache effects, and
page/component interactions. Tests needing a browser-like environment use jsdom;
service calls are mocked where appropriate. Vitest globals are available without
imports.

HTTP mocking uses MSW wherever responses are mocked. Shared, faker-based data
factories live in `src/test/factory/` (`AuthFactory`, `CatalogFactory`,
`CustomerFactory`, `TableFactory`) and are the only way test data is built, in
unit tests and e2e alike. Shared request handlers live in
`src/test/msw/handlers.ts`; unit tests start a per-file server with
`setupMswServer(...)` from `src/test/msw/server.ts` (unhandled requests fail the
test). Transport-contract tests in `src/lib/*-api.test.ts` intentionally stay on
`vi.stubGlobal('fetch')`: Node's fetch normalizes `request.credentials`, so MSW
cannot observe options such as `credentials: 'include'`.

End-to-end tests live in `e2e/` and run with Playwright (`pnpm test:e2e`). They
start the Vite dev server with `VITE_AUTH_SERVICE_URL=http://localhost:3000` and
resolve every request to that origin through the same MSW handlers via the
`page.route` bridge in `e2e/support/msw.ts` (msw `getResponse()`), so no backend
or database is required. They cover the critical journeys: staff
authentication (redirect guard, sign-in, invalid credentials, blocked account),
the product catalog (listing, creation dialog, load-error recovery), and the
customer table flow (menu by category, PIN unlock, placing an item request).

These checks do not replace browser testing against a running service. Cookie/CORS
configuration, real SSE delivery, deployment routing, and large-data performance
need integration or runtime verification in the target environment.

### Adding an endpoint without bypassing the boundaries

1. Define the feature data and repository contract. Put reusable business rules
   in the domain or application layer, not a page callback.
2. Implement HTTP/response validation in the transport module and expose it through
   the feature adapter. Preserve meaningful errors rather than returning an empty
   success-shaped result on failure.
3. Wire the adapter into an application operation at the feature composition entry
   point.
4. Add resource/method keys in [query-keys.ts](./src/lib/query-keys.ts), including
   parameters that change query results and suffixes that distinguish operations.
5. Add the endpoint hook. Decide which caches need invalidation or updates, whether
   cancellation is needed, and how UI callbacks compose with that work.
6. Use the hook from the page/component. Keep form interaction, translations, and
   navigation there; do not copy transport calls or key strings into the view.
7. Test the changed behavior and its failure path, including any affected cache
   dependencies, then run the relevant checks.

Use `@/` aliases for cross-directory source imports. For more detail on reusable
table capabilities and costs, continue with the
[table module documentation](./src/components/table/README.md).
