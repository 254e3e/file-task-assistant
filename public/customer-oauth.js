// Small loader: the Google sign-in code is fetched in idle time or on first use, not during page load.
(function(){
  var src='/customer-oauth-impl.js?v='+(document.currentScript&&document.currentScript.src.split('v=')[1]||'1');
  var loading=null;
  function load(){return loading||(loading=import(src));}
  var stub=async function(provider){await load();if(window.CaptainMarineOAuth===stub)throw new Error('Sign-in is unavailable right now.');return window.CaptainMarineOAuth(provider);};
  window.CaptainMarineOAuth=stub;
  var idle=window.requestIdleCallback||function(f){return setTimeout(f,2500);};
  addEventListener('load',function(){idle(function(){load();},{timeout:4000});});
})();
