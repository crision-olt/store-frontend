import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { StatusPage } from '@/pages/status'

const AccessPage = lazy(() =>
  import('@/pages/access').then(module => ({ default: module.AccessPage })),
)
const AllergensPage = lazy(() =>
  import('@/pages/allergens').then(module => ({ default: module.AllergensPage })),
)
const CategoriesPage = lazy(() =>
  import('@/pages/categories').then(module => ({ default: module.CategoriesPage })),
)
const DiscountsPage = lazy(() =>
  import('@/pages/discounts').then(module => ({ default: module.DiscountsPage })),
)
const InvoicesPage = lazy(() =>
  import('@/pages/invoices').then(module => ({ default: module.InvoicesPage })),
)
const LoginPage = lazy(() =>
  import('@/pages/login').then(module => ({ default: module.LoginPage })),
)
const OffersPage = lazy(() =>
  import('@/pages/offers').then(module => ({ default: module.OffersPage })),
)
const OrderingPage = lazy(() =>
  import('@/pages/ordering').then(module => ({ default: module.OrderingPage })),
)
const CustomerTablePage = lazy(() =>
  import('@/pages/customer-table').then(module => ({ default: module.CustomerTablePage })),
)
const CustomerReviewsPage = lazy(() =>
  import('@/pages/customer-reviews').then(module => ({ default: module.CustomerReviewsPage })),
)
const ProductsPage = lazy(() =>
  import('@/pages/products').then(module => ({ default: module.ProductsPage })),
)
const RegisterPage = lazy(() =>
  import('@/pages/register').then(module => ({ default: module.RegisterPage })),
)
const TablesPage = lazy(() =>
  import('@/pages/tables').then(module => ({ default: module.TablesPage })),
)
const TableQrPage = lazy(() =>
  import('@/pages/table-qr').then(module => ({ default: module.TableQrPage })),
)
const UsersPage = lazy(() =>
  import('@/pages/users').then(module => ({ default: module.UsersPage })),
)
const ZoneMapPage = lazy(() =>
  import('@/pages/zone-map').then(module => ({ default: module.ZoneMapPage })),
)
const ZonesPage = lazy(() =>
  import('@/pages/zones').then(module => ({ default: module.ZonesPage })),
)

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route
          path="/status"
          element={<StatusPage />}
        />
        <Route
          path="/login"
          element={<LoginPage />}
        />
        <Route
          path="/register"
          element={<RegisterPage />}
        />
        <Route
          path="/products"
          element={<ProductsPage />}
        />
        <Route
          path="/categories"
          element={<CategoriesPage />}
        />
        <Route
          path="/allergens"
          element={<AllergensPage />}
        />
        <Route
          path="/discounts"
          element={<DiscountsPage />}
        />
        <Route
          path="/tables"
          element={<TablesPage />}
        />
        <Route
          path="/table-qr"
          element={<TableQrPage />}
        />
        <Route
          path="/zones"
          element={<ZonesPage />}
        />
        <Route
          path="/zone-maps"
          element={<ZoneMapPage />}
        />
        <Route
          path="/ordering"
          element={<OrderingPage />}
        />
        <Route
          path="/customer/table/:number"
          element={<CustomerTablePage />}
        />
        <Route
          path="/customer-reviews"
          element={<CustomerReviewsPage />}
        />
        <Route
          path="/invoices"
          element={<InvoicesPage />}
        />
        <Route
          path="/offers"
          element={<OffersPage />}
        />
        <Route
          path="/users"
          element={<UsersPage />}
        />
        <Route
          path="/access"
          element={<AccessPage />}
        />
        <Route
          path="*"
          element={
            <Navigate
              to="/products"
              replace
            />
          }
        />
      </Routes>
    </Suspense>
  )
}
