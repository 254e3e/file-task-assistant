(function () {
  var Q = "/service-warranty", HOST = "/about-us";
  var contacts = window.CaptainMarineBusinessContact || {};
  var EMAIL = contacts.email, WA = contacts.whatsappDigits;
  var active = location.pathname.replace(/\/+$/, "") === Q;
  if (active) history.replaceState(history.state, "", HOST);
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="' + Q + '"]');
    if (a) { e.preventDefault(); e.stopPropagation(); location.href = Q; return; }
    if (active && e.target.closest && e.target.closest("a[href]")) { active = false; var s = document.getElementById("sw-root"); if (s) s.remove(); document.documentElement.classList.remove("sw-on"); }
  }, true);
  if (!active) return;
  document.documentElement.classList.add("sw-on");
  var st = document.createElement("style");
  st.textContent = ".sw-on main.about-page{display:none!important}";
  document.head.appendChild(st);
  var CC = "AF93 AL355 DZ213 AS1684 AD376 AO244 AI1264 AG1268 AR54 AM374 AW297 AU61 AT43 AZ994 BS1242 BH973 BD880 BB1246 BY375 BE32 BZ501 BJ229 BM1441 BT975 BO591 BA387 BW267 BR55 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 KY1345 CF236 TD235 CL56 CN86 CO57 KM269 CG242 CD243 CK682 CR506 CI225 HR385 CU53 CY357 CZ420 DK45 DJ253 DM1767 DO1809 EC593 EG20 SV503 GQ240 ER291 EE372 SZ268 ET251 FJ679 FI358 FR33 GF594 PF689 GA241 GM220 GE995 DE49 GH233 GI350 GR30 GL299 GD1473 GP590 GU1671 GT502 GN224 GW245 GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IQ964 IE353 IL972 IT39 JM1876 JP81 JO962 KZ7 KE254 KI686 KP850 KR82 KW965 KG996 LA856 LV371 LB961 LS266 LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 MT356 MH692 MQ596 MR222 MU230 MX52 FM691 MD373 MC377 MN976 ME382 MS1664 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NC687 NZ64 NI505 NE227 NG234 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PL48 PT351 PR1787 QA974 RE262 RO40 RU7 RW250 KN1869 LC1758 VC1784 WS685 SM378 ST239 SA966 SN221 RS381 SC248 SL232 SG65 SK421 SI386 SB677 SO252 ZA27 SS211 ES34 LK94 SD249 SR597 SE46 CH41 SY963 TW886 TJ992 TZ255 TH66 TL670 TG228 TO676 TT1868 TN216 TR90 TM993 TC1649 TV688 UG256 UA380 AE971 GB44 US1 UY598 UZ998 VU678 VA379 VE58 VN84 VG1284 VI1340 YE967 ZM260 ZW263 MK389 XK383".split(" ").map(function (x) { return [x.slice(0, 2), "+" + x.slice(2)]; });
  var DN = (window.Intl && Intl.DisplayNames) ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
  CC.forEach(function (c) { c[2] = DN ? DN.of(c[0]) : c[0]; });
  CC.sort(function (a, b) { return a[2].localeCompare(b[2]); });
  var flag = function (iso) { return '<img src="https://flagcdn.com/w40/' + iso.toLowerCase() + '.png" alt="" width="22" height="16" loading="lazy">'; };

  var flag = function (iso) { return '<img src="https://flagcdn.com/w40/' + iso.toLowerCase() + '.png" alt="" width="22" height="16" loading="lazy">'; };
  var F = function (id, label, req, inner, full) { return '<div class="gq-field' + (full ? " full" : "") + '"><label for="sw-' + id + '">' + label + (req ? " <b>*</b>" : "") + "</label>" + inner + "</div>"; };
  var I = function (id, label, req, type, ph, full) { return F(id, label, req, '<input id="sw-' + id + '" name="' + id + '" type="' + (type || "text") + '" maxlength="200"' + (req ? " required" : "") + ' placeholder="' + (ph || "") + '">', full); };
  var R = function (n, q, opts) { return '<div class="sw-q"><p>' + q + ' <b>*</b></p><div class="sw-opts">' + opts.map(function (o) { return '<label class="sw-radio"><input type="radio" name="' + n + '" value="' + o + '" required><span>' + o + "</span></label>"; }).join("") + "</div></div>"; };
  var YN = ["Yes", "No", "Not Aware"];
  var countries = CC.map(function (c) { return '<option value="' + c[2] + '"' + (c[0] === "AE" ? " selected" : "") + ">" + c[2] + "</option>"; }).join("");
  var sec = function (n, t, body) { return '<div class="sw-sec"><h2><span>' + n + "</span>" + t + "</h2>" + body + "</div>"; };

  var html =
    '<section id="sw-root" class="sw-page">' +
    '<div class="sw-hero"><div class="store-container"><nav class="sw-crumb"><a href="/">Home</a> / Service / Warranty Request</nav><h1>Service / Warranty Request</h1><p>Whether you require technical assistance, routine servicing or warranty support, our team is here to help. Please complete the form below and provide as much information as possible regarding your product and enquiry.</p></div></div>' +
    '<div class="sw-banner"><img src="/media/captain-marine-vessels.webp" alt="Captain Marine technician servicing marine equipment"></div>' +
    '<div class="store-container"><form id="sw-form" class="gq-card sw-card" novalidate>' +
    '<h2 class="sw-title">Please select one of the following options</h2>' +
    '<div class="sw-type"><label><input type="radio" name="type" value="Service Request" checked><span>Service Request</span></label><label><input type="radio" name="type" value="Warranty Claim"><span>Warranty Claim</span></label></div>' +
    sec(1, "Product Information", '<div class="gq-grid">' +
      I("part", "Part Number (or Model)", false, "text", "e.g. EX-1234", true) +
      I("invoice", "Invoice Number", false, "text", "Invoice number") +
      I("product", "Product Name", true, "text", "Product name") +
      F("contact_pt", "Choose Your Point of Contact", true, '<select id="sw-contact_pt" name="contact_pt" required><option value="">Select…</option><option>Captain Marine Dubai</option><option>Captain Marine Sharjah</option><option>Authorised Dealer</option><option>Online Store</option></select>') +
      I("date", "Date of Purchase", false, "date") +
      F("details", "Request Details", true, '<textarea id="sw-details" name="details" maxlength="3000" required placeholder="Describe the issue or service required…"></textarea>', true) +
      F("file", "Upload Product Images", false, '<label class="sw-drop"><input id="sw-file" name="attachment" type="file" accept="image/*,.pdf"><span>📎 Drag and drop file here or <u>choose file</u></span><em>Max 5 MB</em></label>', true) +
    "</div>") +
    sec(2, "Customer Details", '<div class="gq-grid">' +
      I("name", "Contact Name", true, "text", "Your full name") +
      I("company", "Company Name", false, "text", "Company name") +
      F("phone", "Phone Number", true, '<div class="gq-phone"><input type="hidden" name="code" value="+971"><button type="button" class="gq-cc" aria-label="Country code"><span class="gq-cc-flag">' + flag("AE") + '</span><span class="gq-cc-code">+971</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m6 9 6 6 6-6"/></svg></button><div class="gq-cc-pop" hidden><input class="gq-cc-search" placeholder="Search country or code"><ul role="listbox">' + CC.map(function (c) { return '<li role="option" data-iso="' + c[0] + '" data-code="' + c[1] + '" data-q="' + (c[2] + " " + c[1]).toLowerCase() + '">' + flag(c[0]) + "<span>" + c[2] + "</span><em>" + c[1] + "</em></li>"; }).join("") + '</ul></div><input id="sw-phone" name="phone" type="tel" maxlength="20" required placeholder="50 123 4567"></div>') +
      I("email", "E-mail Address", true, "email", "you@example.com") +
      I("address", "Address", true, "text", "Your address") +
      F("country", "Country", true, '<select id="sw-country" name="country" required>' + countries + "</select>") +
    "</div>") +
    sec(3, "Intake Questionnaire",
      R("q1", "Has the equipment been installed as per installation manual?", YN) +
      R("q2", "Has the equipment been operated properly as per the operation/user manual?", YN) +
      R("q3", "Has troubleshooting been attempted as per the troubleshooting chart in the user manual?", YN) +
      R("q4", "Has an attempt been made to open the equipment in order to facilitate repair?", YN) +
      R("q5", "Was the equipment purchased or taken as sample?", ["Purchased directly from supplier", "Purchased from Captain Marine", "Sample invoice"]) +
      '<label class="sw-check"><input type="checkbox" name="accept" required><span><b>I Accept *</b><br>Important note: In case your request will be covered under warranty there will be no charges for our labour or parts. However, if the warranty period has expired or the problem is due to installation or operation error, labour and parts will be charged. We strongly request customers to read and understand the installation and operation manuals before contacting us.</span></label>') +
    sec(4, "Vessel Details", '<div class="gq-grid">' +
      I("boat", "Boat Name", false, "text", "Boat name", true) +
      '<label class="sw-check full"><input type="checkbox" name="na"><span><b>Not Applicable</b><br>If inspection/troubleshooting needs to be done at our premises, please deliver the item to our service centre. If on-board investigation is required, please share the vessel location below.</span></label>' +
      I("person", "Contact Person", false, "text", "On-board contact") +
      I("berth", "Berth Number", false, "text", "Berth number") +
      I("location", "Boat Location (Marina or Port)", false, "text", "Marina or port", true) +
    "</div>") +
    '<button class="gq-submit sw-submit" type="submit">Submit Request</button><div class="gq-msg" id="sw-out" role="status"></div>' +
    '<p class="sw-after">After submission of this request you will be contacted by our service department for further coordination. Need help now? <a target="_blank" rel="noopener" href="https://wa.me/' + WA + '">Chat on WhatsApp</a></p>' +
    "</form></div></section>";

  function mount() {
    if (!active || document.getElementById("sw-root")) return;
    var main = document.querySelector("main.about-page");
    if (!main) return;
    main.insertAdjacentHTML("afterend", html);
    document.title = "Service / Warranty Request | Captain Marine UAE";
    if (location.pathname === HOST) History.prototype.replaceState.call(history, history.state, "", Q);
    var form = document.getElementById("sw-form");
    form.addEventListener("submit", submit);
    var fi = form.elements.attachment, sp = form.querySelector(".sw-drop span");
    fi.addEventListener("change", function () { if (fi.files[0]) sp.textContent = "📎 " + fi.files[0].name; });
    var btn = form.querySelector(".gq-cc"), pop = form.querySelector(".gq-cc-pop"), q = form.querySelector(".gq-cc-search");
    var filter = function () { var t = q.value.toLowerCase().trim(); pop.querySelectorAll("li").forEach(function (li) { li.hidden = !!t && li.dataset.q.indexOf(t) < 0; }); };
    var open = function (o) { pop.hidden = !o; if (o) { q.value = ""; filter(); q.focus(); } };
    btn.addEventListener("click", function () { open(pop.hidden); });
    q.addEventListener("input", filter);
    pop.addEventListener("click", function (e) { var li = e.target.closest("li"); if (!li) return; form.elements.code.value = li.dataset.code; btn.querySelector(".gq-cc-flag").innerHTML = flag(li.dataset.iso); btn.querySelector(".gq-cc-code").textContent = li.dataset.code; open(false); });
    document.addEventListener("click", function (e) { if (!pop.hidden && !e.target.closest(".gq-phone")) open(false); });
  }

  function submit(e) {
    e.preventDefault();
    var f = e.target, out = document.getElementById("sw-out"), b = f.querySelector(".sw-submit");
    f.querySelectorAll(".sw-bad").forEach(function (x) { x.classList.remove("sw-bad"); });
    var bad = [];
    f.querySelectorAll("[required]").forEach(function (el) {
      var ok = el.type === "radio" ? !!f.querySelector('input[name="' + el.name + '"]:checked') : el.type === "checkbox" ? el.checked : !!el.value.trim();
      if (el.type === "email" && ok) ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim());
      if (!ok) { var w = el.closest(".gq-field,.sw-q,.sw-check"); if (w) w.classList.add("sw-bad"); bad.push(el); }
    });
    if (bad.length) { out.className = "gq-msg err"; out.textContent = "Please complete all required fields (marked in red)."; bad[0].closest(".gq-field,.sw-q,.sw-check").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    var file = f.elements.attachment.files[0];
    if (file && file.size > 5 * 1024 * 1024) { out.className = "gq-msg err"; out.textContent = "Image must be under 5 MB."; return; }
    var v = function (n) { var el = f.elements[n]; if (!el) return ""; if (el.length && el[0] && el[0].type === "radio") { var c = f.querySelector('input[name="' + n + '"]:checked'); return c ? c.value : ""; } return el.type === "checkbox" ? (el.checked ? "Yes" : "No") : (el.value || "").trim(); };
    var fd = new FormData();
    fd.append("_subject", "New " + v("type") + " — " + v("name"));
    fd.append("_template", "table"); fd.append("_captcha", "false"); fd.append("_replyto", v("email"));
    [["Request Type","type"],["Part Number","part"],["Invoice Number","invoice"],["Product Name","product"],["Point of Contact","contact_pt"],["Date of Purchase","date"],["Request Details","details"],["Contact Name","name"],["Company","company"],["Email","email"],["Address","address"],["Country","country"],["Installed per manual","q1"],["Operated per manual","q2"],["Troubleshooting attempted","q3"],["Equipment opened","q4"],["Purchase type","q5"],["Accepted terms","accept"],["Boat Name","boat"],["Not Applicable","na"],["Contact Person","person"],["Berth Number","berth"],["Boat Location","location"]].forEach(function (p) { fd.append(p[0], v(p[1]) || "-"); });
    fd.append("Phone", v("code") + " " + v("phone"));
    if (file) fd.append("attachment", file);
    b.disabled = true; b.textContent = "Sending...";
    fetch("https://formsubmit.co/ajax/" + EMAIL, { method: "POST", headers: { Accept: "application/json" }, body: fd })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || String(j.success) === "false") throw 0; }); })
      .then(function () { f.reset(); out.className = "gq-msg ok"; out.textContent = "Thank you! Your request has been sent. Our service department will contact you soon."; })
      .catch(function () { out.className = "gq-msg err"; out.textContent = "Sorry, something went wrong. Please try again or contact us on WhatsApp."; })
      .finally(function () { b.disabled = false; b.textContent = "Submit Request"; });
  }
  var tries = 0, t = setInterval(function () { tries++; if (document.readyState === "complete" && tries > 4) mount(); if (document.getElementById("sw-root") || tries > 100) clearInterval(t); }, 100);
})();
