export function taxTotals(base:number,rate:number,enabled=true,inclusive=false){
 if(!Number.isFinite(base)||base<0||!Number.isFinite(rate)||rate<0||rate>50)throw new Error('Invalid VAT values');
 const effective=enabled?rate:0;
 const vat=Math.round((inclusive?base-base/(1+effective/100):base*effective/100)*100)/100;
 return {vat_rate:effective,vat_amount:vat,total:Math.round((inclusive?base:base+vat)*100)/100};
}