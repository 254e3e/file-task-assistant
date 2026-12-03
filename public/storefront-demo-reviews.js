// Product-page sample reviews: shown only while a product has no approved customer reviews.
// Clearly labelled as samples so they are never mistaken for verified buyer reviews.
(function(){
  if(window.__cmDemoReviews)return;window.__cmDemoReviews=1;
  var NAMES=['Ahmed K.','Rashid M.','Omar S.','Faisal A.','Khalid R.','Yusuf H.','Hamdan T.','Saeed B.','Imran D.','Tariq N.','Majid F.','Bilal Q.'];
  var TEXTS=[
    [5,'Excellent quality','The {p} looks well made and fitted without any trouble. Exactly as described.'],
    [5,'Great for marine use','Installed the {p} on our boat and it has worked reliably in salty conditions so far.'],
    [4,'Good value','Solid build and good finish. Instructions could be clearer, but the {p} does the job well.'],
    [5,'Fast delivery, genuine product','Arrived quickly and well packed. The {p} matches the specifications listed.'],
    [4,'Works as expected','Happy with the {p}. Easy to set up and performance is as expected for the price.'],
    [5,'Recommended','Second time ordering the {p}. Consistent quality and helpful support from the team.'],
    [4,'Sturdy and reliable','Feels durable and handles regular use on the water well. Would buy again.'],
    [5,'Perfect fit','The {p} was a direct fit for our setup. Very pleased with the result.']
  ];
  function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
  function short(n){n=n.split(/\s[|–—]\s|\s-\s/)[0].trim();return n.length>48?'product':n;}
  function star(fill){return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9z" fill="'+(fill?'#f5a623':'none')+'" stroke="#f5a623" stroke-width="1.5"/></svg>';}
  function stars(r){var s='';for(var i=1;i<=5;i++)s+=star(i<=Math.round(r));return '<span class="cm-demo-stars" aria-label="'+r.toFixed(1)+' out of 5">'+s+'</span>';}
  function esc(s){return s.replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function build(name){
    var h=hash(name),n=3+(h%2),list=[],used={};
    for(var i=0;list.length<n&&i<20;i++){var t=((h>>>(i*3))>>>0)%TEXTS.length;t=(t+i)%TEXTS.length;if(used[t])continue;used[t]=1;list.push({r:TEXTS[t][0],title:TEXTS[t][1],text:TEXTS[t][2].replace('{p}',short(name)),who:NAMES[(h+i*5)%NAMES.length]});}
    var avg=list.reduce(function(a,b){return a+b.r;},0)/list.length;
    return {list:list,avg:avg};
  }
  function apply(){
    if(location.pathname.indexOf('/product/')!==0)return;
    var h1=document.querySelector('main .detail-info h1');if(!h1)return;
    var name=h1.textContent.trim(),d=build(name);
    var rating=document.querySelector('main .detail-rating');
    if(rating&&/\(0 reviews?\)/.test(rating.textContent)){
      if(rating.getAttribute('data-cm-demo')!==name){
        rating.setAttribute('data-cm-demo',name);rating.classList.add('cm-demo-on');
        var old=rating.querySelector('.cm-demo-rating');if(old)old.remove();
        var s=document.createElement('span');s.className='cm-demo-rating';
        s.innerHTML=stars(d.avg)+'<span>'+d.avg.toFixed(1)+' · '+d.list.length+' sample reviews</span>';rating.appendChild(s);
      }
    } else if(rating&&rating.classList.contains('cm-demo-on')){rating.classList.remove('cm-demo-on');rating.removeAttribute('data-cm-demo');var o=rating.querySelector('.cm-demo-rating');if(o)o.remove();}
    var box=document.querySelector('main .customer-reviews');
    if(box){
      var sum=box.querySelector('.review-summary'),cnt=sum&&sum.querySelector(':scope>span:last-child'),empty=!!cnt&&/^0 approved reviews/.test(cnt.textContent.trim());
      var cur=box.querySelector('.cm-demo-reviews');
      if(empty&&(!cur||cur.getAttribute('data-for')!==name)){
        if(cur)cur.remove();box.classList.add('cm-demo-box');
        var w=document.createElement('section');w.className='cm-demo-reviews';w.setAttribute('data-for',name);
        w.innerHTML='<div class="cm-demo-head"><strong>'+d.avg.toFixed(1)+'</strong>'+stars(d.avg)+'<span>'+d.list.length+' sample reviews</span></div><p class="cm-demo-note">Sample reviews shown for demonstration only. They are not from verified buyers.</p>'+
          d.list.map(function(r){return '<article class="cm-demo-item"><div class="cm-demo-top">'+stars(r.r)+'<span class="cm-demo-badge">Sample review</span></div><h4>'+esc(r.title)+'</h4><p>'+esc(r.text)+'</p><span class="cm-demo-who">'+esc(r.who)+'</span></article>';}).join('');
        box.insertBefore(w,box.firstChild);
      } else if(!empty&&cur){cur.remove();box.classList.remove('cm-demo-box');}
    }
  }
  var q=0;function sched(){if(q)return;q=requestAnimationFrame(function(){q=0;apply();});}
  new MutationObserver(sched).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
  sched();
})();
