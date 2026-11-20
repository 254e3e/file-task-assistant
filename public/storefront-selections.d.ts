import type { HomeProducts } from '../src/lib/home-products';
export function homeProducts<T extends {id:string;category_id?:string;category_ids?:string[];featured?:boolean;reviews?:number;old_price?:number;created_at?:string}>(products:T[],categories:{id:string;parent_id:string|null}[],section:HomeProducts['sections'][number],tab:string):T[];
