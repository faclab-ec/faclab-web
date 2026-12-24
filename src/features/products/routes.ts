import { lazy } from 'react'
import type { Routes } from '@/@types/routes'

export const productsRoutes: Routes = [
    {
        key: 'catalog.products',
        path: '/catalog/products',
        component: lazy(() => import('./pages/ProductsListPage')),
        authority: ['product:read'],
    },
    // The product in its own page (QA FQA-H-36): sections and presentations
    {
        key: 'catalog.productNew',
        path: '/catalog/products/new',
        component: lazy(() => import('./pages/ProductFormPage')),
        authority: ['product:write'],
    },
    {
        key: 'catalog.productDetail',
        path: '/catalog/products/:id',
        component: lazy(() => import('./pages/ProductFormPage')),
        authority: ['product:read'],
    },
]
