(function () {
  // Shipping & Delivery page, hosted on the About Us document like Get A Quote.
  var P = "/shipping-delivery";
  var active = (window.CaptainMarineHostedPath || location.pathname).replace(/\/+$/, "") === P;
  if (!active) return;
  // The archived entry must finish on its supported path before the public address is restored.
  var pageReady = false;
  function ready() { requestAnimationFrame(function () { requestAnimationFrame(function () { pageReady = true; render(); }); }); }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready, { once: true });
  document.documentElement.classList.add("sd-on");
  function leave() { active = false; var r = document.getElementById("sd-root"); if (r) r.remove(); document.documentElement.classList.remove("sd-on"); }
  document.addEventListener("click", function (e) { if (active && e.target.closest && e.target.closest("a[href]")) leave(); }, true);
  window.addEventListener("popstate", function () { if (active) leave(); });
  var st = document.createElement("style");
  st.textContent = [
    ".sd-on main.about-page{display:none!important}",
    "#sd-root{max-width:1100px;margin:0 auto;padding:48px 20px 64px;font-family:inherit;color:#0f1f3a}",
    "#sd-root .sd-hero{text-align:center;margin-bottom:36px}",
    "#sd-root .sd-hero span{display:inline-block;color:#f26a0d;font-weight:700;letter-spacing:.12em;font-size:13px;text-transform:uppercase}",
    "#sd-root h1{font-size:clamp(28px,4vw,40px);margin:8px 0 12px;font-weight:800}",
    "#sd-root .sd-hero p{color:#5b6b82;max-width:640px;margin:0 auto;line-height:1.7}",
    "#sd-root .sd-grid{display:grid;gap:22px;grid-template-columns:repeat(3,minmax(0,1fr))}",
    "@media(max-width:860px){#sd-root .sd-grid{grid-template-columns:minmax(0,1fr)}}",
    "#sd-root .sd-card{background:#fff;border:1px solid #e3e8ef;border-radius:12px;padding:26px 24px;box-shadow:0 6px 20px rgba(15,31,58,.06);transition:transform .25s,box-shadow .25s}",
    "#sd-root .sd-card:hover{transform:translateY(-4px);box-shadow:0 12px 28px rgba(15,31,58,.1)}",
    "#sd-root .sd-icon{width:52px;height:52px;border-radius:12px;background:#fff3ea;color:#f26a0d;display:grid;place-items:center;margin-bottom:16px}",
    "#sd-root h2{font-size:20px;margin:0 0 10px;font-weight:800}",
    "#sd-root .sd-badge{display:inline-block;font-size:12px;font-weight:700;padding:4px 10px;border-radius:6px;margin-bottom:12px}",
    "#sd-root .b-free{background:#e7f6ec;color:#1b7a3d}#sd-root .b-uae{background:#fff0e6;color:#d4570a}#sd-root .b-int{background:#e8f0fb;color:#0f1f3a}",
    "#sd-root .sd-card p{color:#4a5a70;line-height:1.75;margin:0}",
    "#sd-root .sd-note{margin-top:30px;background:#eef5fd;border-radius:12px;padding:20px 22px;color:#24364f;line-height:1.7;text-align:center}",
    "#sd-root .sd-note a{color:#f26a0d;font-weight:700}"
  ].join("");
  document.head.appendChild(st);
  var svg = function (d) { return '<svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">' + d + "</svg>"; };
  var cards = [
    { icon: svg('<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>'), title: "Store Pickup", badge: "FREE", cls: "b-free",
      text: "Choose Store Pickup at checkout to collect your order yourself from our store at Shop# W-177, Nearby Gate#2, Dubai Maritime City (DMC), Dubai, United Arab Emirates (U.A.E.). There is no delivery charge. Once your order is placed, our team prepares your products and contacts you as soon as they are ready to collect." },
    { icon: svg('<path d="M1 6h13v10H1z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="5.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>'), title: "UAE Delivery", badge: "AED 35 · Free over AED 1,000", cls: "b-uae",
      text: "Choose UAE Delivery to have your order delivered to your address anywhere in the United Arab Emirates. A delivery charge of AED 35 applies, and delivery is completely FREE on orders of AED 1,000 or more. Our team confirms the delivery details with you before dispatch." },
    { icon: svg('<path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'), title: "International Shipping", badge: "Quotation Required", cls: "b-int",
      text: "Customers outside the UAE should choose International Shipping. After we receive your order, our team contacts you directly to agree the shipping charge by quotation, based on your country, the weight and the size of the products. Your order is dispatched only after you approve the quoted charge." }
  ];
  function render() {
    if (!active) return;
    if (pageReady && location.pathname === '/about-us') {
      History.prototype.replaceState.call(history, history.state, '', P + location.search + location.hash);
      document.title = window.CaptainMarineHead?.title || 'Shipping & Delivery | Captain Marine UAE';
    }
    if (document.getElementById("sd-root")) return;
    var main = document.querySelector("main.about-page");
    if (!main) return;
    var root = document.createElement("section");
    root.id = "sd-root";
    root.innerHTML = '<div class="sd-hero"><span>Customer Service</span><h1>Shipping &amp; Delivery</h1><p>Pick the option that suits you best at checkout. Here is how each delivery method works.</p></div><div class="sd-grid">' +
      cards.map(function (c) { return '<article class="sd-card"><div class="sd-icon">' + c.icon + '</div><h2>' + c.title + '</h2><span class="sd-badge ' + c.cls + '">' + c.badge + '</span><p>' + c.text + "</p></article>"; }).join("") +
      '</div><div class="sd-note">Questions about delivery? <a href="/contact">Contact us</a> and our team will be happy to help.</div>';
    main.parentNode.insertBefore(root, main);
  }
  new MutationObserver(render).observe(document.documentElement, { childList: true, subtree: true });
  render();
})();
