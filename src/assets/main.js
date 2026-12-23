(function(){
  var cfg = window.WL_CONFIG || {};

  // Analytics (only if configured)
  if (cfg.ga4) {
    var s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + cfg.ga4;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ dataLayer.push(arguments); };
    gtag("js", new Date()); gtag("config", cfg.ga4);
  }

  // Utility bar date and footer year
  var today = document.getElementById("today");
  if (today) today.textContent = new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"}) + ", Alpharetta, GA";
  var yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();

  // Mobile menu
  var tog = document.querySelector(".menu-toggle"), nav = document.getElementById("mainnav");
  if (tog && nav) tog.addEventListener("click", function(){
    var o = nav.classList.toggle("open"); tog.setAttribute("aria-expanded", o);
  });

  // Directory filtering (works on pre-rendered cards)
  var grid = document.querySelector("[data-filter-grid]");
  if (grid) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".listing"));
    var input = document.getElementById("dir-q");
    var buttons = Array.prototype.slice.call(document.querySelectorAll(".filters button"));
    var note = document.getElementById("count-note");
    var params = new URLSearchParams(location.search);
    var state = { cat: params.get("cat") || "all", q: params.get("q") || "" };
    if (input) input.value = state.q;
    var apply = function(){
      var term = state.q.trim().toLowerCase(), shown = 0;
      cards.forEach(function(c){
        var ok = (state.cat === "all" || c.dataset.cat === state.cat) &&
                 (!term || c.dataset.search.indexOf(term) !== -1);
        c.hidden = !ok; if (ok) shown++;
      });
      buttons.forEach(function(b){ b.setAttribute("aria-pressed", b.dataset.f === state.cat); });
      if (note) note.textContent = shown ? shown + " places" : "No places match yet. Try a broader search, or add a business.";
    };
    buttons.forEach(function(b){ b.addEventListener("click", function(){ state.cat = b.dataset.f; apply(); }); });
    if (input) input.addEventListener("input", function(){ state.q = input.value; apply(); });
    apply();
  }


  // Listing forms: combine the 7 day-by-day hours boxes into one "Mon 9am-5pm; ..." field, and count description words.
  Array.prototype.slice.call(document.querySelectorAll(".biz-form")).forEach(function(form){
    var hidden = form.querySelector("input[name=hours]");
    var dayInputs = form.querySelectorAll(".hours-grid input");
    var syncHours = function(){
      if (!hidden) return;
      var parts = [];
      Array.prototype.forEach.call(dayInputs, function(inp){
        var v = inp.value.trim().replace(/\s*(–|—|to)\s*/gi, "-").replace(/\s+/g, "").replace(/(\d)(AM|PM)/gi, function(m, d, ap){ return d + ap.toLowerCase(); });
        if (v) parts.push(inp.name.slice(2) + " " + (/^closed$/i.test(v) ? "closed" : v));
      });
      hidden.value = parts.join("; ");
    };
    Array.prototype.forEach.call(dayInputs, function(inp){ inp.addEventListener("input", syncHours); });
    var ta = form.querySelector("textarea[data-minwords]"), wc = form.querySelector(".wc");
    if (ta) {
      var min = +ta.dataset.minwords, max = min >= 60 ? 600 : 150;
      var count = function(){
        var n = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
        if (wc) wc.textContent = n + " words";
        ta.setCustomValidity(n < min ? "Please write at least " + min + " words." : n > max ? "Please keep it under " + max + " words." : "");
      };
      ta.addEventListener("input", count); count();
    }
    form.addEventListener("submit", syncHours, true);
  });

  // Featured setup page (after Stripe checkout): resize photos in the browser, then send everything as one JSON post.
  var ff = document.querySelector("[data-featured-form]");
  if (ff) {
    var qs = new URLSearchParams(location.search);
    var plan = qs.get("plan") || "", session = qs.get("session_id") || "";
    if (session) { document.getElementById("setup-paid").hidden = false; document.getElementById("setup-plan").textContent = plan === "lifetime" ? "Lifetime Featured ($49)." : "Featured monthly ($19/month)."; }
    else document.getElementById("setup-unpaid").hidden = false;
    var resize = function(file, max, type){
      return new Promise(function(res){
        var img = new Image(), url = URL.createObjectURL(file);
        img.onload = function(){
          var s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          var x = c.getContext("2d"); if (type === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL(type, 0.82));
        };
        img.onerror = function(){ URL.revokeObjectURL(url); res(""); };
        img.src = url;
      });
    };
    var photosIn = ff.querySelector("[name=photo_files]"), prev = document.getElementById("photo-previews");
    photosIn.addEventListener("change", function(){
      if (photosIn.files.length > 10) alert("Up to 10 photos, please. We'll use the first 10.");
      prev.innerHTML = "";
      Array.prototype.slice.call(photosIn.files, 0, 10).forEach(function(f){ var i = document.createElement("img"); i.src = URL.createObjectURL(f); prev.appendChild(i); });
    });
    var st = document.getElementById("featured-status"), btn = document.getElementById("featured-submit");
    ff.addEventListener("submit", function(e){
      e.preventDefault();
      if (ff.querySelector(".hp input") && ff.querySelector(".hp input").value) return;
      btn.disabled = true; st.textContent = "Preparing your photos...";
      var fd = new FormData(ff), p = { form_type: "Featured", plan: plan, session_id: session, page: location.pathname, mention_in: fd.getAll("mention_in").join(", ") };
      fd.forEach(function(v, k){ if (typeof v === "string" && k !== "mention_in" && k.indexOf("h_") !== 0) p[k] = v; });
      var logoFile = ff.querySelector("[name=logo_file]").files[0];
      var files = Array.prototype.slice.call(photosIn.files, 0, 10);
      Promise.all([logoFile ? resize(logoFile, 600, logoFile.type === "image/png" ? "image/png" : "image/jpeg") : Promise.resolve("")].concat(files.map(function(f){ return resize(f, 1600, "image/jpeg"); })))
        .then(function(out){
          p.logo = out[0]; p.photos = out.slice(1).filter(Boolean);
          st.textContent = "Uploading " + p.photos.length + " photo" + (p.photos.length === 1 ? "" : "s") + "... this can take up to a minute.";
          if (!cfg.formEndpoint) throw new Error("no endpoint");
          return fetch(cfg.formEndpoint, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(p) });
        })
        .then(function(){
          ff.innerHTML = '<div class="setup-done"><h2>You\'re all set!</h2><p>We received your details and photos. Your Featured listing usually goes live within the hour, and we\'ll email you at ' + (p.email || "your address") + ' if we have any questions.</p><a class="btn btn-primary" href="/">Back to Alpharetta List</a></div>';
          if (window.gtag) gtag("event", "featured_setup_submitted", { plan: plan });
        })
        .catch(function(){ btn.disabled = false; st.textContent = "Something went wrong. Please try again, or email your details and photos to hello@alpharettalist.com"; });
    });
  }

  // Forms: post to Apps Script endpoint, or fall back to a pre-filled email
  Array.prototype.slice.call(document.querySelectorAll("form[data-wl-form]")).forEach(function(form){
    var status = form.querySelector(".status");
    var btn = form.querySelector('button[type=submit], input[type=submit]');
    var sending = false;
    form.addEventListener("submit", function(e){
      e.preventDefault();
      if (sending) return; // one submission per click, even if the button is pressed again
      if (form.querySelector(".hp input") && form.querySelector(".hp input").value) return; // spam trap
      var data = new FormData(form);
      data.append("form_type", form.dataset.wlForm);
      data.append("page", location.pathname);
      var label = btn ? (btn.tagName === "INPUT" ? btn.value : btn.textContent) : "";
      var setBtn = function(t, off){ if (!btn) return; btn.disabled = off; if (btn.tagName === "INPUT") btn.value = t; else btn.textContent = t; };
      sending = true; setBtn("Sending...", true);
      if (status) status.textContent = "Sending your submission. This can take a few seconds.";
      var done = function(){
        var msg = form.dataset.success || "Thank you, we received your submission.";
        var box = document.createElement("div");
        box.className = "form-done"; box.setAttribute("role", "status"); box.tabIndex = -1;
        box.innerHTML = "<strong>Got it. Your submission was received.</strong><p></p>";
        box.querySelector("p").textContent = msg + " You only need to submit once.";
        form.parentNode.insertBefore(box, form);
        form.hidden = true;
        box.scrollIntoView({ block: "center" }); box.focus({ preventScroll: true });
      };
      var fail = function(){ sending = false; setBtn(label, false); if (status) status.textContent = "Something went wrong. Please try again."; };
      if (cfg.formEndpoint) {
        fetch(cfg.formEndpoint, { method: "POST", mode: "no-cors", body: data }).then(done).catch(fail);
      } else {
        var lines = [];
        data.forEach(function(v, k){ if (k !== "website_url_hp") lines.push(k + ": " + v); });
        location.href = "mailto:" + (cfg.fallbackEmail || "") + "?subject=" +
          encodeURIComponent("AlpharettaList.com " + form.dataset.wlForm) + "&body=" + encodeURIComponent(lines.join("\n"));
        done();
      }
    });
  });

  // Pre-fill claim forms (?claim=slug)
  var claim = new URLSearchParams(location.search).get("claim");
  var claimField = document.querySelector("[name=claim_listing]");
  if (claim && claimField) claimField.value = claim;

  // Local sponsor bar: rotate through sponsors every 6 seconds
  var barItems = document.querySelectorAll(".sp-bar-item");
  if (barItems.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var bi = 0;
    setInterval(function(){
      barItems[bi].classList.remove("on");
      bi = (bi + 1) % barItems.length;
      barItems[bi].classList.add("on");
    }, 6000);
  }

  // Desktop sponsor rails: fade out when the footer sponsor section or footer is on screen
  var rails = document.querySelectorAll(".sp-rail");
  var endZone = document.querySelector(".sp-show") || document.querySelector("footer");
  if (rails.length && endZone && "IntersectionObserver" in window) {
    new IntersectionObserver(function(entries){
      var vis = entries[0].isIntersecting;
      rails.forEach(function(r){ r.classList.toggle("hide", vis); });
    }).observe(endZone);
  }

  // Track sponsor clicks in analytics
  document.addEventListener("click", function(e){
    var a = e.target.closest && e.target.closest(".sp-card,.sp-bar-item");
    if (a && window.gtag) gtag("event", "sponsor_click", { link_url: a.href, open_spot: a.classList.contains("open") || /advertise/.test(a.href) });
  });
  // Advertise page: sticky "Claim my spot" bar shows from landing, hides only when the final CTA box is on screen
  var sticky = document.querySelector(".adv-sticky"), finalBox = document.querySelector(".adv-final");
  if (sticky) {
    var setSticky = function(on){ sticky.classList.toggle("show", on); sticky.setAttribute("aria-hidden", on ? "false" : "true"); };
    setSticky(true);
    if (finalBox) {
      var chk = function(){ setSticky(finalBox.getBoundingClientRect().top > window.innerHeight - 40); };
      window.addEventListener("scroll", chk, { passive: true }); window.addEventListener("resize", chk); chk();
    }
  }
  document.addEventListener("click", function(e){
    var c = e.target.closest && e.target.closest("[data-checkout]");
    if (c && window.gtag) gtag("event", "sponsor_checkout_click", { link_url: c.href });
  });

  // Search suggestions + recent searches (header and homepage search boxes)
  (function(){
    var inputs = document.querySelectorAll(".hsearch input, .m-search input");
    if (!inputs.length) return;
    var KEY = "al_recent", index = null, loading = false;
    function recents(){ try { return JSON.parse(localStorage.getItem(KEY) || "[]") || []; } catch (e) { return []; } }
    function remember(t, u){ t = (t || "").trim(); if (!t) return; try { var r = recents().filter(function(x){ return x.t.toLowerCase() !== t.toLowerCase(); }); r.unshift({ t: t.slice(0, 80), u: u }); localStorage.setItem(KEY, JSON.stringify(r.slice(0, 6))); } catch (e) {} }
    function load(cb){ if (index) return cb(); if (loading) return; loading = true; fetch("/assets/search.json").then(function(r){ return r.json(); }).then(function(d){ index = d.map(function(x){ return { t: x[0], u: x[1], l: x[2], k: (x[0] + " " + x[2] + " " + x[3]).toLowerCase(), n: x[0].toLowerCase() }; }); cb(); }).catch(function(){ loading = false; }); }
    function find(q){
      var words = q.toLowerCase().split(/\s+/).filter(Boolean), out = [];
      for (var i = 0; i < index.length; i++) {
        var it = index[i], ok = true, score = 0;
        for (var w = 0; w < words.length; w++) { if (it.k.indexOf(words[w]) < 0) { ok = false; break; } }
        if (!ok) continue;
        if (it.n.indexOf(q.toLowerCase()) === 0) score = 100; else if ((" " + it.n).indexOf(" " + words[0]) >= 0) score = 60; else if (it.n.indexOf(words[0]) >= 0) score = 40; else score = 10;
        if (it.u.indexOf("/places/") !== 0) score += 5;
        out.push({ it: it, s: score - i / 10000 });
      }
      out.sort(function(a, b){ return b.s - a.s; });
      return out.slice(0, 7).map(function(x){ return x.it; });
    }
    function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    inputs.forEach(function(input){
      var form = input.form, box = document.createElement("div"), active = -1;
      box.className = "sg"; box.hidden = true; box.setAttribute("role", "listbox");
      form.classList.add("has-sg"); form.appendChild(box);
      input.setAttribute("autocomplete", "off");
      function close(){ box.hidden = true; active = -1; }
      function rows(){ return box.querySelectorAll("a.sg-i"); }
      function render(){
        var q = input.value.trim(), html = "";
        if (!q) {
          var r = recents();
          if (!r.length) return close();
          html = '<div class="sg-h"><span>Recent searches</span><button type="button" class="sg-clear">Clear</button></div>' + r.map(function(x){ return '<a class="sg-i sg-r" href="' + esc(x.u) + '" data-t="' + esc(x.t) + '"><b>' + esc(x.t) + '</b></a>'; }).join("");
        } else {
          if (!index) return load(render);
          var m = find(q);
          html = m.map(function(it){ return '<a class="sg-i" href="' + esc(it.u) + '" data-t="' + esc(it.t) + '"><b>' + esc(it.t) + '</b><span>' + esc(it.l) + '</span></a>'; }).join("") +
            '<a class="sg-i sg-all" href="/directory/?q=' + encodeURIComponent(q) + '" data-t="' + esc(q) + '"><b>Search all for &ldquo;' + esc(q) + '&rdquo;</b></a>';
        }
        box.innerHTML = html; box.hidden = false; active = -1;
      }
      input.addEventListener("focus", function(){ load(function(){}); render(); });
      input.addEventListener("input", render);
      input.addEventListener("keydown", function(e){
        var r = rows();
        if (e.key === "Escape") { close(); return; }
        if (box.hidden || !r.length) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          active = (active + (e.key === "ArrowDown" ? 1 : -1) + r.length) % r.length;
          r.forEach(function(a, i){ a.classList.toggle("on", i === active); });
        } else if (e.key === "Enter" && active >= 0) { e.preventDefault(); r[active].click(); }
      });
      box.addEventListener("mousedown", function(e){ e.preventDefault(); });
      box.addEventListener("click", function(e){
        if (e.target.closest(".sg-clear")) { try { localStorage.removeItem(KEY); } catch (err) {} close(); return; }
        var a = e.target.closest("a.sg-i"); if (!a) return;
        remember(a.getAttribute("data-t"), a.getAttribute("href"));
        if (a.getAttribute("href").indexOf("/events/#") === 0 && location.pathname === "/events/") close();
      });
      form.addEventListener("submit", function(e){ var q = input.value.trim(); if (!q) { e.preventDefault(); return; } remember(q, "/directory/?q=" + encodeURIComponent(q)); });
      document.addEventListener("click", function(e){ if (!form.contains(e.target)) close(); });
    });
  })();
})();

// Photo gallery lightbox: click a listing photo to view it full size, then use arrows (or swipe) to move left and right.
(function () {
  const gal = document.querySelector(".pl-gallery");
  if (!gal) return;
  const links = Array.from(gal.querySelectorAll("a"));
  if (!links.length) return;
  const srcs = links.map(a => a.getAttribute("href"));
  const alts = links.map(a => (a.querySelector("img") || {}).alt || "");
  const box = document.createElement("div");
  box.className = "lb"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Photo viewer");
  box.innerHTML = '<button class="lb-x" aria-label="Close">&times;</button><button class="lb-prev" aria-label="Previous photo">&#8249;</button><figure><img alt=""><figcaption></figcaption></figure><button class="lb-next" aria-label="Next photo">&#8250;</button>';
  document.body.appendChild(box);
  const img = box.querySelector("img"), cap = box.querySelector("figcaption");
  let i = 0;
  const show = (n) => { i = (n + srcs.length) % srcs.length; img.src = srcs[i]; img.alt = alts[i]; cap.textContent = (i + 1) + " of " + srcs.length; };
  const open = (n) => { show(n); box.hidden = false; document.body.style.overflow = "hidden"; box.querySelector(".lb-next").focus(); };
  const close = () => { box.hidden = true; document.body.style.overflow = ""; links[i].focus(); };
  links.forEach((a, n) => { a.removeAttribute("target"); a.addEventListener("click", (e) => { e.preventDefault(); open(n); }); });
  box.querySelector(".lb-prev").addEventListener("click", (e) => { e.stopPropagation(); show(i - 1); });
  box.querySelector(".lb-next").addEventListener("click", (e) => { e.stopPropagation(); show(i + 1); });
  box.querySelector(".lb-x").addEventListener("click", close);
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  document.addEventListener("keydown", (e) => { if (box.hidden) return; if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") show(i - 1); else if (e.key === "ArrowRight") show(i + 1); });
  let x0 = null;
  box.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
})();

// Jobs board filters
(function(){
  var q = document.getElementById("jobs-q"); if (!q) return;
  var city = document.getElementById("jobs-city"), cat = document.getElementById("jobs-cat"), count = document.getElementById("jobs-count");
  var cards = Array.prototype.slice.call(document.querySelectorAll("#jobs-list .job"));
  var run = function(){
    var t = q.value.trim().toLowerCase(), c = city.value, k = cat.value, n = 0;
    cards.forEach(function(el){ var ok = (!t || el.dataset.q.indexOf(t) > -1) && (!c || el.dataset.city === c) && (!k || el.dataset.cat === k); el.hidden = !ok; if (ok) n++; });
    count.textContent = n + (n === 1 ? " job" : " jobs");
  };
  [q, city, cat].forEach(function(el){ el.addEventListener("input", run); el.addEventListener("change", run); });
})();
