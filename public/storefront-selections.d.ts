import type { HomeProducts } from '../src/lib/home-products';
export function homeProducts<T extends {id:string;category_id?:string;category_ids?:string[];featured?:boolean;reviews?:number;old_price?:number;created_at?:string}>(products:T[],categories:{id:string;parent_id:string|null}[],section:HomeProducts['sections'][number],tab:string):T[];
export function brandOnHome(brand: { id?: string; show_on_home?: boolean }, config?: { brand_ids?: string[]; count?: number }): boolean;
export function homeBrands<T extends { id?: string; show_on_home?: boolean; sort_order?: number }>(brands: T[], config?: { brand_ids?: string[]; count?: number }): T[];
