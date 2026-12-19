import appConfig from '@/configs/app.config'
import { IDEMPOTENCY_HEADER } from '@/constants/api.constant'
import { httpClient } from '@shared/lib/http/httpClient'
import type { DataResponse, PaginatedResponse } from '@/@types/api'
import type {
    Shift,
    OpenShiftInput,
    CloseShiftInput,
    CashMovement,
    CashMovementInput,
    ListResponse,
    POSSale,
    POSSaleItem,
    POSPayment,
    CreateSaleInput,
    QuickSaleInput,
    AddSaleItemInput,
    UpdateSaleItemInput,
    SaleDiscountInput,
    PriceOverrideInput,
    PaymentInput,
    Receipt,
    Refund,
    RefundDetail,
    RefundListParams,
    CreateRefundInput,
    ProcessRefundInput,
    XReport,
    ZReport,
    DailyReport,
    PaymentMethodSummary,
    ShiftListParams,
    CashSummary,
    POSBarcodeMatch,
    POSProduct,
    ResolvePricesInput,
    ResolvedPrice,
    POSCustomer,
    QuickCustomerInput,
    PosTerminal,
    PosQuote,
    PosQuoteParams,
    PosQuoteSummary,
} from '../model/types'
import type {
    CustomerAccount,
    CustomerPayment,
    CustomerPaymentInput,
} from '@features/receivables'

const HOST = appConfig.posApiHost

/**
 * Las operaciones que crean documentos o mueven dinero llevan la clave de la
 * operación (`useIdempotencyKey`): la misma en cada reintento
 */
const idempotent = (key: string) => ({ headers: { [IDEMPOTENCY_HEADER]: key } })

// === TERMINALS ===

/** Cajas activas de la sucursal del encabezado `X-Branch-Id` */
export const getTerminals = () =>
    httpClient.get<ListResponse<PosTerminal>>(`${HOST}/terminals`)

// === SHIFTS ===

export const getActiveShift = () =>
    httpClient.get<DataResponse<Shift | null>>(`${HOST}/shifts/active`)

export const openShift = (data: OpenShiftInput) =>
    httpClient.post<DataResponse<Shift>>(`${HOST}/shifts/open`, data)

export const closeShift = (shiftId: number, data: CloseShiftInput) =>
    httpClient.post<DataResponse<Shift>>(
        `${HOST}/shifts/${shiftId}/close`,
        data
    )

export const getShift = (id: number) =>
    httpClient.get<DataResponse<Shift>>(`${HOST}/shifts/${id}`)

export const getShifts = (params?: ShiftListParams) =>
    httpClient.get<PaginatedResponse<Shift>>(`${HOST}/shifts`, { params })

export const addCashMovement = (
    shiftId: number,
    data: CashMovementInput,
    idempotencyKey: string
) =>
    httpClient.post<DataResponse<CashMovement>>(
        `${HOST}/shifts/${shiftId}/cash-movements`,
        data,
        idempotent(idempotencyKey)
    )

export const getCashMovements = (shiftId: number) =>
    httpClient.get<ListResponse<CashMovement>>(
        `${HOST}/shifts/${shiftId}/cash-movements`
    )

// === SALES ===

export const createSale = (data: CreateSaleInput, idempotencyKey: string) =>
    httpClient.post<DataResponse<POSSale>>(
        `${HOST}/sales`,
        data,
        idempotent(idempotencyKey)
    )

export const quickSale = (data: QuickSaleInput, idempotencyKey: string) =>
    httpClient.post<DataResponse<POSSale>>(
        `${HOST}/sales/quick`,
        data,
        idempotent(idempotencyKey)
    )

export const getSale = (id: number) =>
    httpClient.get<DataResponse<POSSale>>(`${HOST}/sales/${id}`)

export const addSaleItem = (saleId: number, data: AddSaleItemInput) =>
    httpClient.post<DataResponse<POSSaleItem>>(
        `${HOST}/sales/${saleId}/items`,
        data
    )

export const getSaleItems = (saleId: number) =>
    httpClient.get<ListResponse<POSSaleItem>>(`${HOST}/sales/${saleId}/items`)

export const updateSaleItem = (
    saleId: number,
    itemId: number,
    data: UpdateSaleItemInput
) =>
    httpClient.put<DataResponse<POSSaleItem>>(
        `${HOST}/sales/${saleId}/items/${itemId}`,
        data
    )

export const deleteSaleItem = (saleId: number, itemId: number) =>
    httpClient.delete<void>(`${HOST}/sales/${saleId}/items/${itemId}`)

export const confirmSale = (saleId: number, idempotencyKey: string) =>
    httpClient.post<DataResponse<POSSale>>(
        `${HOST}/sales/${saleId}/confirm`,
        undefined,
        idempotent(idempotencyKey)
    )

export const cancelSale = (saleId: number, reason?: string) =>
    httpClient.post<DataResponse<POSSale>>(
        `${HOST}/sales/${saleId}/cancel`,
        reason ? { reason } : undefined
    )

export const parkSale = (saleId: number, reason?: string) =>
    httpClient.post<DataResponse<POSSale>>(
        `${HOST}/sales/${saleId}/park`,
        reason ? { reason } : undefined
    )

export const resumeSale = (saleId: number) =>
    httpClient.post<DataResponse<POSSale>>(
        `${HOST}/sales/${saleId}/resume`,
        undefined
    )

export const getParkedSales = () =>
    httpClient.get<ListResponse<POSSale>>(`${HOST}/sales/parked`)

export const applySaleDiscount = (saleId: number, data: SaleDiscountInput) =>
    httpClient.post<DataResponse<POSSale>>(
        `${HOST}/sales/${saleId}/discount`,
        data
    )

export const addPayment = (
    saleId: number,
    data: PaymentInput,
    idempotencyKey: string
) =>
    httpClient.post<DataResponse<POSPayment>>(
        `${HOST}/sales/${saleId}/payments`,
        data,
        idempotent(idempotencyKey)
    )

export const getSalePayments = (saleId: number) =>
    httpClient.get<ListResponse<POSPayment>>(`${HOST}/sales/${saleId}/payments`)

export const overrideItemPrice = (
    saleId: number,
    itemId: number,
    data: PriceOverrideInput
) =>
    httpClient.put<DataResponse<POSSaleItem>>(
        `${HOST}/sales/${saleId}/items/${itemId}/price`,
        data
    )

export const getReceipt = (saleId: number) =>
    httpClient.get<DataResponse<Receipt>>(`${HOST}/sales/${saleId}/receipt`)

// === REFUNDS ===

export const createRefund = (data: CreateRefundInput, idempotencyKey: string) =>
    httpClient.post<DataResponse<Refund>>(
        `${HOST}/refunds`,
        data,
        idempotent(idempotencyKey)
    )

export const processRefund = (
    refundId: number,
    data: ProcessRefundInput,
    idempotencyKey: string
) =>
    httpClient.post<DataResponse<Refund>>(
        `${HOST}/refunds/${refundId}/process`,
        data,
        idempotent(idempotencyKey)
    )

export const cancelRefund = (refundId: number) =>
    httpClient.post<DataResponse<Refund>>(
        `${HOST}/refunds/${refundId}/cancel`,
        undefined
    )

export const getRefund = (id: number) =>
    httpClient.get<DataResponse<RefundDetail>>(`${HOST}/refunds/${id}`)

export const getRefunds = (params?: RefundListParams) =>
    httpClient.get<PaginatedResponse<Refund>>(`${HOST}/refunds`, { params })

// === REPORTS ===

export const getCashSummary = (shiftId: number) =>
    httpClient.get<DataResponse<CashSummary>>(
        `${HOST}/shifts/${shiftId}/cash-summary`
    )

export const getXReport = (shiftId: number) =>
    httpClient.get<DataResponse<XReport>>(`${HOST}/reports/x-report`, {
        params: { shiftId },
    })

export const getZReport = (shiftId: number) =>
    httpClient.get<DataResponse<ZReport>>(`${HOST}/reports/z-report`, {
        params: { shiftId },
    })

export const getDailyReport = (date: string, branchId?: number) =>
    httpClient.get<DataResponse<DailyReport>>(`${HOST}/reports/daily`, {
        params: { date, branchId },
    })

export const getByPaymentMethod = (
    fromDate: string,
    toDate: string,
    branchId?: number
) =>
    httpClient.get<DataResponse<PaymentMethodSummary[]>>(
        `${HOST}/reports/by-payment-method`,
        { params: { fromDate, toDate, branchId } }
    )

// === PRODUCTS ===

export const getProducts = () =>
    httpClient.get<ListResponse<POSProduct>>(`${HOST}/products`)

export const searchProducts = (term: string, limit?: number) =>
    httpClient.get<ListResponse<POSProduct>>(`${HOST}/products/search`, {
        params: { term, limit },
    })

export const getProduct = (id: number) =>
    httpClient.get<DataResponse<POSProduct>>(`${HOST}/products/${id}`)

/** The product and presentation of a scanned barcode (S5.2); 404 if none */
// === PRICES (S5.3) ===

/**
 * El precio de cada línea en una venta de ese cliente en la sucursal de
 * `X-Branch-Id`: la lista del cliente, la de la sucursal o la general. Es una
 * lectura: no lleva clave de idempotencia
 */
export const resolvePrices = (data: ResolvePricesInput) =>
    httpClient.post<ListResponse<ResolvedPrice>>(`${HOST}/prices/resolve`, data)

export const getProductByBarcode = (code: string) =>
    httpClient.get<DataResponse<POSBarcodeMatch>>(`${HOST}/products/barcode`, {
        params: { code },
    })

// === CUSTOMERS ===

export const getCustomers = () =>
    httpClient.get<ListResponse<POSCustomer>>(`${HOST}/customers`)

export const searchCustomerByTaxId = (taxId: string) =>
    httpClient.get<DataResponse<POSCustomer>>(
        `${HOST}/customers/search/by-tax-id`,
        { params: { taxId } }
    )

export const quickCreateCustomer = (data: QuickCustomerInput) =>
    httpClient.post<DataResponse<POSCustomer>>(`${HOST}/customers`, data)

export const getCustomer = (id: number) =>
    httpClient.get<DataResponse<POSCustomer>>(`${HOST}/customers/${id}`)

// === QUOTES (S5.4) ===

/** The quotes in force of the branch in `X-Branch-Id`, newest first */
export const getPosQuotes = (params?: PosQuoteParams) =>
    httpClient.get<PaginatedResponse<PosQuoteSummary>>(`${HOST}/quotes`, {
        params,
    })

/** A quote of the terminal's branch with today's prices and stock */
export const getPosQuote = (id: number) =>
    httpClient.get<DataResponse<PosQuote>>(`${HOST}/quotes/${id}`)

// === CUSTOMER ACCOUNTS (S5.5) ===

/** Si el cliente compra a crédito, cuánto le queda y sus cuentas abiertas */
export const getPosCustomerAccount = (customerId: number) =>
    httpClient.get<DataResponse<CustomerAccount>>(
        `${HOST}/customer-accounts/${customerId}`
    )

/** Un abono en la caja del turno abierto de la terminal */
export const createPosCustomerPayment = (
    data: CustomerPaymentInput,
    idempotencyKey: string
) =>
    httpClient.post<DataResponse<CustomerPayment>>(
        `${HOST}/customer-payments`,
        data,
        idempotent(idempotencyKey)
    )
