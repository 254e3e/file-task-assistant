import {createFileRoute} from '@tanstack/react-router';
import {Inventory} from '@/components/admin/inventory';
export const Route=createFileRoute('/admin/inventory')({head:()=>({meta:[{title:'Inventory | Captain Marine Admin'},{name:'description',content:'Captain Marine stock quantities and adjustment history.'},{property:'og:title',content:'Inventory | Captain Marine Admin'},{property:'og:description',content:'Manage stock quantities and movements.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),component:Inventory});
