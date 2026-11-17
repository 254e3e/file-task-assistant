(function () {
  'use strict';
  var endpoint='/api/public/incomplete-checkout', key='cm-checkout-session', session=null, pending=null, timer=null, running=false, finished=false;
  var entered={},shippingEntered={},lastBody='',nativeFetch=window.fetch.bind(window);
  try { session=JSON.parse(localStorage.getItem(key)||'null'); } catch (_) {}
  function getSession(){
    if(session)return session;
    try{session=JSON.parse(localStorage.getItem(key)||'null');}catch(_){}
    if(!session||!session.id||!session.token){var bytes=new Uint8Array(32);crypto.getRandomValues(bytes);session={id:crypto.randomUUID(),token:Array.from(bytes,function(b){return b.toString(16).padStart(2,'0');}).join(''),revision:0};}
    return session;
  }
  function cart(){try{return JSON.parse(localStorage.getItem('gm-cart')||'[]').map(function(l){return {id:l.id,qty:Number(l.qty||l.quantity||1),variation:typeof l.variation==='string'?l.variation:typeof l.variant==='string'?l.variant:''};});}catch(_){return [];}}
  function snapshot(){
    if(!Object.keys(entered).length&&!session)return null;
    var checked=document.querySelector('input[name="shipping-method"]:checked');
    var value={billing:Object.assign({},entered),items:cart(),shipping_method:checked?checked.value:'pickup',notes:entered.notes||'',coupon_code:''};delete value.billing.notes;
    var country=document.querySelector('input[name="country"]');if(country)value.billing.country=country.value;
    if(Object.keys(shippingEntered).length)value.shipping_address=Object.assign({},shippingEntered);
    var coupon=document.getElementById('cm-coupon-input');if(coupon&&coupon.disabled)value.coupon_code=coupon.value;
    return value;
  }
  function queue(){
    if(finished||!/^\/checkout\/?$/.test(location.pathname))return;
    var data=snapshot();if(!data||!data.items.length)return;
    var body=JSON.stringify(data);if(body===lastBody)return;lastBody=body;
    var state=getSession();state.revision=Math.max(Date.now(),state.revision+1);try{localStorage.setItem(key,JSON.stringify(state));}catch(_){}
    pending={session_id:state.id,token:state.token,revision:state.revision,snapshot:data};clearTimeout(timer);timer=setTimeout(flush,650);
  }
  function flush(){
    clearTimeout(timer);if(running||!pending||finished)return;
    var data=pending;pending=null;running=true;
    nativeFetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true}).then(function(r){if(!r.ok)throw new Error('Progress not saved');}).catch(function(){if(!pending)pending=data;}).finally(function(){running=false;if(pending&&!finished)timer=setTimeout(flush,1200);});
  }
  var names=['first_name','last_name','company','phone','email','country','address','apartment','city','state','notes'];
  function track(e){
    if(!e.isTrusted||!/^\/checkout\/?$/.test(location.pathname))return;
    var el=e.target;if(!el||!names.includes(el.name))return;
    if(el.type==='password'||el.autocomplete==='cc-number')return;
    // Only the field the customer actually changed is read; unrelated autofill is never inspected.
    var fields=Array.from(document.querySelectorAll('[name="'+el.name+'"]'));var target=fields.indexOf(el)>0?shippingEntered:entered;
    target[el.name]=el.value;
    if(el.name==='phone'&&el.value&&!/^\+/.test(el.value)){var wrap=el.parentElement;var code=wrap&&wrap.textContent.match(/\+\d{1,4}/);if(code)target.phone=code[0]+el.value;}
    queue();
  }
  document.addEventListener('input',track,true);document.addEventListener('change',track,true);
  document.addEventListener('change',function(e){if(e.isTrusted&&e.target.name==='shipping-method'&&Object.keys(entered).length)queue();},true);
  window.addEventListener('pagehide',function(){flush();if(pending)navigator.sendBeacon(endpoint,new Blob([JSON.stringify(pending)],{type:'application/json'}));});
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')flush();});
  window.fetch=function(input,init){
    var url=typeof input==='string'?input:input&&input.url;
    if(url&&new URL(url,location.href).pathname==='/api/checkout'&&init&&typeof init.body==='string'){
      var body=JSON.parse(init.body);body.submission_id=getSession().id;init=Object.assign({},init,{body:JSON.stringify(body)});
      return nativeFetch(input,init).then(function(response){if(response.ok){finished=true;pending=null;clearTimeout(timer);try{localStorage.removeItem(key);}catch(_){}}return response;});
    }return nativeFetch(input,init);
  };
  new MutationObserver(function(){if(Object.keys(entered).length)queue();}).observe(document.documentElement,{childList:true,subtree:true});
})();