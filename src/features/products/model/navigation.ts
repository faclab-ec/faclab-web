/** The list of products; a product's page is `${PRODUCTS_PATH}/:id` */
export const PRODUCTS_PATH = '/catalog/products'

/** Where the list's menu leads in a product's page (QA FQA-H-38) */
export const PRESENTATIONS_ANCHOR = 'presentaciones'

/** What the list leaves when it opens a product: its search, filter and page */
export type ProductPageState = { listSearch?: string } | null
