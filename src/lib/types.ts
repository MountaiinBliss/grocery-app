import type { AisleId } from './aisles.ts'

export type MemberId = 'brian' | 'laura'
export type StockStatus = 'in' | 'low' | 'out'

/**
 * Every record is a flat object with concrete values (null/''/false rather
 * than optional fields) so the sync layer can merge field by field.
 */
export interface Member { id: MemberId; name: string }

export interface Store { id: string; name: string; order: number; aisleOrder: AisleId[] }

export interface ShopList { id: string; name: string; order: number }

export interface Item {
  id: string
  listId: string
  name: string
  qty: number
  unit: string
  aisle: AisleId
  /** '' means "Any Store". */
  storeId: string
  note: string
  price: number | null
  urgent: boolean
  /** Recipe this was added for, if any. */
  source: string
  checked: boolean
  checkedBy: MemberId | null
  addedBy: MemberId | null
  createdAt: number
}

export interface Staple {
  id: string
  name: string
  qty: number
  unit: string
  aisle: AisleId
  storeId: string
  note: string
  price: number | null
  status: StockStatus
}

export interface Ingredient {
  id: string
  name: string
  /** 0 means "to taste": no meaningful quantity. */
  qty: number
  unit: string
  note: string
  aisle: AisleId
}

export interface Recipe {
  id: string
  title: string
  description: string
  prep: number
  cook: number
  servings: number
  tags: string[]
  ingredients: Ingredient[]
  steps: string[]
  createdAt: number
}

/** Keyed by ISO date (YYYY-MM-DD). */
export interface Meal {
  id: string
  recipeId: string
  note: string
  servings: number
  shopped: boolean
}

export interface TripItem {
  name: string
  qty: number
  unit: string
  aisle: AisleId
  storeId: string
  note: string
  price: number | null
}

export interface Trip {
  id: string
  date: number
  listName: string
  storeName: string
  shopper: MemberId | null
  total: number
  items: TripItem[]
}

export interface Data {
  members: Record<string, Member>
  stores: Record<string, Store>
  lists: Record<string, ShopList>
  items: Record<string, Item>
  staples: Record<string, Staple>
  recipes: Record<string, Recipe>
  meals: Record<string, Meal>
  trips: Record<string, Trip>
}

export type Collection = keyof Data
export const COLLECTIONS: Collection[] = [
  'members', 'stores', 'lists', 'items', 'staples', 'recipes', 'meals', 'trips',
]
