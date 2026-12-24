import type { PaginationParams } from '@/@types/api'

export type Category = {
    id: number
    name: string
    description?: string | null
}

export type CategoryListParams = PaginationParams & {
    /** Part of the name, whatever its case (QA FQA-H-37); by name */
    search?: string
}
