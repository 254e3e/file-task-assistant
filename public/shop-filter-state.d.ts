export type ShopFilterState = { selected: string; brands: string[]; price: number | null; stock: string[]; rating: number; sort: string; view: string; page: number };
export function readShopFilters(search: string, category?: string, brand?: string): ShopFilterState;
export function writeShopFilters(search: string, state: ShopFilterState, category?: string): string;
