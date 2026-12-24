import appConfig from '@/configs/app.config'
import { httpClient } from '@shared/lib/http/httpClient'
import type { PaginatedResponse, DataResponse } from '@/@types/api'
import type { CreditNote } from '@features/invoicing'
import type {
    DiscrepancyQueryParams,
    InvoiceDiscrepancy,
    Payment,
    Sale,
    SaleItem,
    SaleQueryParams,
} from '../model/types'

const INVENTORY_HOST = appConfig.inventoryApiHost

interface SaleItemsResponse {
    data: SaleItem[]
    meta: { requestId: string; timestamp: string }
}

interface PaymentsResponse {
    data: Payment[]
    meta: { requestId: string; timestamp: string }
}

export async function getSales(params?: SaleQueryParams) {
    const queryParams = new URLSearchParams()
    if (params?.customerId !== undefined)
        queryParams.append('customerId', params.customerId.toString())
    if (params?.branchId !== undefined)
        queryParams.append('branchId', params.branchId.toString())
    if (params?.status) queryParams.append('status', params.status)
    if (params?.invoiceStatus)
        queryParams.append('invoiceStatus', params.invoiceStatus)
    if (params?.limit !== undefined)
        queryParams.append('limit', params.limit.toString())
    if (params?.offset !== undefined)
        queryParams.append('offset', params.offset.toString())

    const qs = queryParams.toString()
    const url = qs ? `${INVENTORY_HOST}/sales?${qs}` : `${INVENTORY_HOST}/sales`
    return httpClient.get<PaginatedResponse<Sale>>(url)
}

export const getSale = (id: number) =>
    httpClient.get<DataResponse<Sale>>(`${INVENTORY_HOST}/sales/${id}`)

export const getSaleItems = (saleId: number) =>
    httpClient.get<SaleItemsResponse>(`${INVENTORY_HOST}/sales/${saleId}/items`)

export const getSalePayments = (saleId: number) =>
    httpClient.get<PaymentsResponse>(
        `${INVENTORY_HOST}/sales/${saleId}/payments`
    )

// Sends a CONFIRMED sale to faclab-invoicing again (its invoice never arrived
// or the SRI rejected it); ignored there while it has an invoice in progress,
// and an authorized one is reported to core again
export const requestInvoice = (saleId: number) =>
    httpClient.post<DataResponse<Sale>>(
        `${INVENTORY_HOST}/sales/${saleId}/request-invoice`
    )

// Open ones unless `status` says otherwise, oldest first
export async function getInvoiceDiscrepancies(params?: DiscrepancyQueryParams) {
    const queryParams = new URLSearchParams()
    if (params?.status) queryParams.append('status', params.status)
    if (params?.kind) queryParams.append('kind', params.kind)
    if (params?.branchId) {
        queryParams.append('branchId', params.branchId.toString())
    }
    if (params?.limit !== undefined)
        queryParams.append('limit', params.limit.toString())
    if (params?.offset !== undefined)
        queryParams.append('offset', params.offset.toString())

    const qs = queryParams.toString()
    const path = `${INVENTORY_HOST}/invoice-discrepancies`
    return httpClient.get<PaginatedResponse<InvoiceDiscrepancy>>(
        qs ? `${path}?${qs}` : path
    )
}

export const reviewInvoiceDiscrepancy = (id: number, note?: string) =>
    httpClient.post<DataResponse<InvoiceDiscrepancy>>(
        `${INVENTORY_HOST}/invoice-discrepancies/${id}/review`,
        { note: note || null }
    )

// La factura autorizada de una venta anulada: se acredita desde su discrepancia
export const requestDiscrepancyCreditNote = (id: number, reason: string) =>
    httpClient.post<DataResponse<CreditNote>>(
        `${INVENTORY_HOST}/invoice-discrepancies/${id}/credit-note`,
        { reason }
    )
