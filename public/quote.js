(function () {
  var Q = "/get-a-quote", HOST = "/about-us";
  var contacts = window.CaptainMarineBusinessContact || {};
  var EMAIL = contacts.email, WA = contacts.whatsappDigits;
  var active = location.pathname.replace(/\/+$/, "") === Q;
  if (active) history.replaceState(history.state, "", HOST);

  // Any link to the quote page does a full load so the page renders correctly.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="' + Q + '"]');
    if (a) { e.preventDefault(); e.stopPropagation(); location.href = Q; return; }
    if (active && e.target.closest && e.target.closest("a[href]")) leave();
  }, true);
  window.addEventListener("popstate", function () { if (active) leave(); });

  function leave() {
    active = false;
    var s = document.getElementById("gq-root"); if (s) s.remove();
    document.documentElement.classList.remove("gq-on");
  }
  if (!active) return;
  document.documentElement.classList.add("gq-on");
  var st = document.createElement("style");
  st.textContent = ".gq-on main.about-page{display:none!important}";
  document.head.appendChild(st);

  var ic = {
    doc: '<svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
    badge: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 2l3 3h4v4l3 3-3 3v4h-4l-3 3-3-3H5v-4l-3-3 3-3V5h4z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
    user: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    clock: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    globe: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    wa: '<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>'
  };
  var CC = "AF93 AL355 DZ213 AS1684 AD376 AO244 AI1264 AG1268 AR54 AM374 AW297 AU61 AT43 AZ994 BS1242 BH973 BD880 BB1246 BY375 BE32 BZ501 BJ229 BM1441 BT975 BO591 BA387 BW267 BR55 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 KY1345 CF236 TD235 CL56 CN86 CO57 KM269 CG242 CD243 CK682 CR506 CI225 HR385 CU53 CY357 CZ420 DK45 DJ253 DM1767 DO1809 EC593 EG20 SV503 GQ240 ER291 EE372 SZ268 ET251 FJ679 FI358 FR33 GF594 PF689 GA241 GM220 GE995 DE49 GH233 GI350 GR30 GL299 GD1473 GP590 GU1671 GT502 GN224 GW245 GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IQ964 IE353 IL972 IT39 JM1876 JP81 JO962 KZ7 KE254 KI686 KP850 KR82 KW965 KG996 LA856 LV371 LB961 LS266 LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 MT356 MH692 MQ596 MR222 MU230 MX52 FM691 MD373 MC377 MN976 ME382 MS1664 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NC687 NZ64 NI505 NE227 NG234 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PL48 PT351 PR1787 QA974 RE262 RO40 RU7 RW250 KN1869 LC1758 VC1784 WS685 SM378 ST239 SA966 SN221 RS381 SC248 SL232 SG65 SK421 SI386 SB677 SO252 ZA27 SS211 ES34 LK94 SD249 SR597 SE46 CH41 SY963 TW886 TJ992 TZ255 TH66 TL670 TG228 TO676 TT1868 TN216 TR90 TM993 TC1649 TV688 UG256 UA380 AE971 GB44 US1 UY598 UZ998 VU678 VA379 VE58 VN84 VG1284 VI1340 YE967 ZM260 ZW263 MK389 XK383".split(" ").map(function (x) { return [x.slice(0, 2), "+" + x.slice(2)]; });
  var DN = (window.Intl && Intl.DisplayNames) ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
  CC.forEach(function (c) { c[2] = DN ? DN.of(c[0]) : c[0]; });
  CC.sort(function (a, b) { return a[2].localeCompare(b[2]); });
  var flag = function (iso) { return '<img src="https://flagcdn.com/w40/' + iso.toLowerCase() + '.png" alt="" width="22" height="16" loading="lazy">'; };
  var why = [[ic.badge,"Genuine Marine Products","100% authentic & high-quality products."],[ic.user,"Expert Solutions","Professional support for your marine needs."],[ic.clock,"Fast Response","We respond to all inquiries within 24 hours."],[ic.globe,"Global Shipping","Reliable worldwide delivery service."]];

  var html =
    '<section class="gq-page" id="gq-root"><div class="store-container gq-wrap">' +
    '<form class="gq-card" id="gq-form" novalidate>' +
    '<div class="gq-head"><span class="gq-icon">' + ic.doc + '</span><div><h1>Request a Quote</h1><p>Fill out the form below and our team will get back to you with the best solution for your marine needs.</p></div></div>' +
    '<div class="gq-grid">' +
    '<div class="gq-field"><label for="gq-name">Name / Company Name <b>*</b></label><input id="gq-name" name="name" maxlength="120" required placeholder="Enter your full name or company name"></div>' +
    '<div class="gq-field"><label for="gq-phone">WhatsApp / Mobile <b>*</b></label><div class="gq-phone"><input type="hidden" name="code" value="+971"><input type="hidden" name="country" value="AE"><button type="button" class="gq-cc" aria-haspopup="listbox" aria-label="Country code"><span class="gq-cc-flag">' + flag("AE") + '</span><span class="gq-cc-code">+971</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m6 9 6 6 6-6"/></svg></button><div class="gq-cc-pop" hidden><input class="gq-cc-search" placeholder="Search country or code" aria-label="Search country"><ul role="listbox">' + CC.map(function (c) { return '<li role="option" data-iso="' + c[0] + '" data-code="' + c[1] + '" data-q="' + (c[2] + " " + c[1] + " " + c[0]).toLowerCase() + '">' + flag(c[0]) + "<span>" + c[2] + "</span><em>" + c[1] + "</em></li>"; }).join("") + '</ul></div><input id="gq-phone" name="phone" type="tel" maxlength="20" required placeholder="WhatsApp or mobile number"></div></div>' +
    '<div class="gq-field"><label for="gq-email">Email <b>*</b></label><input id="gq-email" name="email" type="email" maxlength="200" required placeholder="Enter your email address"></div>' +
    '<div class="gq-field"><label for="gq-addr">Address <b>*</b></label><input id="gq-addr" name="address" maxlength="300" required placeholder="Enter your complete address"></div>' +
    '<div class="gq-field full"><label for="gq-msg">How can we help you?</label><textarea id="gq-msg" name="message" maxlength="3000" placeholder="Please describe your requirements or the problem you are facing in detail..."></textarea></div>' +
    '<div class="gq-field full"><label for="gq-file">Attachments (Optional)</label><input class="gq-file" id="gq-file" name="attachment" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"></div>' +
    '</div>' +
    '<div class="gq-note">ℹ️ Our team will review your inquiry and get back to you as soon as possible.</div>' +
    '<button class="gq-submit" type="submit">Submit Request</button><div class="gq-msg" id="gq-out" role="status"></div>' +
    '</form>' +
    '<aside class="gq-side"><h2>Why Choose Captain Marine?</h2>' +
    why.map(function (w) { return '<div class="gq-why"><i>' + w[0] + '</i><div><h3>' + w[1] + '</h3><p>' + w[2] + "</p></div></div>"; }).join("") +
    '<div class="gq-help"><h2>Need Immediate Assistance?</h2><p>Chat with us directly on WhatsApp</p>' +
    '<a class="gq-wa" target="_blank" rel="noopener" href="https://wa.me/' + WA + '?text=' + encodeURIComponent("Hello Captain Marine, I would like a quote.") + '">' + ic.wa + ' Chat on WhatsApp</a>' +
    '<p style="margin:18px 0 4px">Or email us at</p><a class="gq-mail" href="mailto:' + EMAIL + '">' + EMAIL + "</a></div></aside>" +
    "</div></section>";

  function mount() {
    if (!active || document.getElementById("gq-root")) return;
    var main = document.querySelector("main.about-page");
    if (!main) return;
    main.insertAdjacentHTML("afterend", html);
    document.title = "Get A Quote | Captain Marine UAE";
    if (location.pathname === HOST) History.prototype.replaceState.call(history, history.state, "", Q);
    var form = document.getElementById("gq-form");
    form.addEventListener("submit", submit);
    var btn = form.querySelector(".gq-cc"), pop = form.querySelector(".gq-cc-pop"), q = form.querySelector(".gq-cc-search");
    var filter = function () { var t = q.value.toLowerCase().trim(); pop.querySelectorAll("li").forEach(function (li) { li.hidden = !!t && li.dataset.q.indexOf(t) < 0; }); };
    var open = function (o) { pop.hidden = !o; if (o) { q.value = ""; filter(); q.focus(); } };
    btn.addEventListener("click", function () { open(pop.hidden); });
    q.addEventListener("input", filter);
    pop.addEventListener("click", function (e) {
      var li = e.target.closest("li"); if (!li) return;
      form.elements.code.value = li.dataset.code; form.elements.country.value = li.dataset.iso;
      btn.querySelector(".gq-cc-flag").innerHTML = flag(li.dataset.iso); btn.querySelector(".gq-cc-code").textContent = li.dataset.code;
      open(false); form.elements.phone.focus();
    });
    document.addEventListener("click", function (e) { if (!pop.hidden && !e.target.closest(".gq-phone")) open(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") open(false); });
  }

  function submit(e) {
    e.preventDefault();
    var f = e.target, out = document.getElementById("gq-out"), btn = f.querySelector(".gq-submit");
    var v = function (n) { return (f.elements[n].value || "").trim(); };
    out.className = "gq-msg";
    if (!v("name") || !v("phone") || !v("email") || !v("address")) { out.className = "gq-msg err"; out.textContent = "Please fill in all required fields."; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) { out.className = "gq-msg err"; out.textContent = "Please enter a valid email address."; return; }
    if (!/^[0-9 ()-]{6,20}$/.test(v("phone"))) { out.className = "gq-msg err"; out.textContent = "Please enter a valid phone number."; return; }
    var file = f.elements.attachment.files[0];
    if (file && file.size > 5 * 1024 * 1024) { out.className = "gq-msg err"; out.textContent = "Attachment must be under 5 MB."; return; }
    var fd = new FormData();
    fd.append("_subject", "New Quote Request — " + v("name"));
    fd.append("_template", "table");
    fd.append("_captcha", "false");
    fd.append("_replyto", v("email"));
    fd.append("Name / Company", v("name"));
    fd.append("WhatsApp / Mobile", v("code") + " " + v("phone") + " (" + (DN ? DN.of(v("country")) : v("country")) + ")");
    fd.append("Email", v("email"));
    fd.append("Address", v("address"));
    fd.append("Requirements", v("message") || "-");
    if (file) fd.append("attachment", file);
    btn.disabled = true; btn.textContent = "Sending...";
    fetch("https://formsubmit.co/ajax/" + EMAIL, { method: "POST", headers: { Accept: "application/json" }, body: fd })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || String(j.success) === "false") throw new Error(j.message || "failed"); }); })
      .then(function () { f.reset(); out.className = "gq-msg ok"; out.textContent = "Thank you! Your quote request has been sent. We will contact you soon."; })
      .catch(function () { out.className = "gq-msg err"; out.textContent = "Sorry, something went wrong. Please try again or contact us on WhatsApp."; })
      .finally(function () { btn.disabled = false; btn.textContent = "Submit Request"; });
  }

  var tries = 0, t = setInterval(function () {
    tries++;
    if (document.readyState === "complete" && tries > 4) mount();
    if (document.getElementById("gq-root") || tries > 100) clearInterval(t);
  }, 100);
})();

/* faster images: lazy-load and async-decode everything below the first screen */
(function(){function fix(i){if(i.dataset.lz)return;i.dataset.lz=1;i.decoding="async";if(!i.loading||i.loading==="auto"){var r=i.getBoundingClientRect();if(r.top>innerHeight*1.2)i.loading="lazy";}}
function run(n){(n.tagName==="IMG"?[n]:n.querySelectorAll?n.querySelectorAll("img"):[]).forEach(fix);}
document.addEventListener("DOMContentLoaded",function(){run(document);new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(run)})}).observe(document.body,{childList:true,subtree:true});});})();
