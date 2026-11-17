import { createFileRoute } from '@tanstack/react-router';
import { captureSchema, checkoutTokenHash, priceSnapshot } from '@/lib/incomplete-checkout';
import { loadCatalog } from '@/lib/catalog-store';

export const Route = createFileRoute('/api/public/incomplete-checkout')({ server: { handlers: {
  POST: async ({ request }) => {
    if (request.headers.get('origin') !== new URL(request.url).origin || request.headers.get('sec-fetch-site')==='cross-site') return new Response(null,{status:403});
    if (!request.headers.get('content-type')?.includes('application/json')) return new Response(null,{status:415});
    try {
      const reader=request.body?.getReader(); if (!reader) return new Response(null,{status:400});
      const chunks:Uint8Array[]=[];let length=0;
      while (true) {const part=await reader.read();if(part.done)break;length+=part.value.length;if(length>65536){await reader.cancel();return new Response(null,{status:413});}chunks.push(part.value);}
      const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
      const parsed=captureSchema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
      if(!parsed.success)return Response.json({message:'Invalid checkout data.'},{status:400});
      const { session_id,token,revision,snapshot }=parsed.data;
      if(!Object.values(snapshot.billing).some(Boolean))return Response.json({saved:false});
      const priced=priceSnapshot(snapshot,await loadCatalog());
      const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
      const {error}=await supabaseAdmin.rpc('save_incomplete_checkout',{_session:session_id,_hash:await checkoutTokenHash(token),_revision:revision,_snapshot:priced});
      if(error)return Response.json({message:'Unable to save checkout progress.'},{status:409});
      return Response.json({saved:true},{headers:{'Cache-Control':'no-store'}});
    }catch{return Response.json({message:'Unable to save checkout progress.'},{status:400});}
  },
} } });