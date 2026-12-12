/* NELTURE.AI — consent, analytics wrapper (Page Pulse), CTA tracking, UTM capture, enquiry composer.
   No tracking IDs or endpoints are invented here: paste the OFFICIAL Page Pulse snippet
   (from the NELTURE dashboard at https://getpagepulse.io) inside loadPagePulse() below. */
(function () {
  "use strict";

  /* ---------- consent ---------- */
  var CONSENT_KEY = "nelture-analytics-consent"; // "granted" | "denied"
  function consent() { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } }
  function setConsent(v) {
    try { localStorage.setItem(CONSENT_KEY, v); } catch (e) {}
    hideBanner();
    if (v === "granted") loadPagePulse();
  }
  function hideBanner() { var b = document.getElementById("consent"); if (b) b.style.display = "none"; }
  function showBanner() { var b = document.getElementById("consent"); if (b) b.style.display = "block"; }

  /* ---------- Page Pulse loader (official snippet goes here) ---------- */
  var ppLoaded = false;
  function loadPagePulse() {
    if (ppLoaded) return;
    ppLoaded = true;
    /* >>> PASTE THE OFFICIAL PAGE PULSE TRACKING SNIPPET HERE <<<
       Copy it from the NELTURE dashboard at https://getpagepulse.io (it contains the
       site/tracking ID). Do NOT hand-write an ID or script URL — use the dashboard copy.
       The snippet should run exactly once per page load; this loader guarantees that,
       and it only runs after the visitor grants analytics consent. */
  }

  /* ---------- event tracking wrapper ---------- */
  /* Events are queued; when Page Pulse's documented event API is available on the page
     (after the official snippet above is installed), flushQueue() hands events to it.
     Until then events accumulate harmlessly in window.NELTURE_EVENTS for verification. */
  window.NELTURE_EVENTS = window.NELTURE_EVENTS || [];
  function track(eventName, props) {
    if (consent() !== "granted") return; // never track without consent
    var evt = { name: eventName, props: props || {}, ts: Date.now(), path: location.pathname, utm: window.NELTURE_UTM || null };
    window.NELTURE_EVENTS.push(evt);
    flushQueue();
  }
  function flushQueue() {
    /* Wire this to Page Pulse's documented custom-event API once the official snippet is
       installed (see ANALYTICS.md). Guarded so nothing breaks while it is absent. */
    var api = window.pagepulse && typeof window.pagepulse.track === "function" ? window.pagepulse : null;
    if (!api) return;
    var q = window.NELTURE_EVENTS.splice(0, window.NELTURE_EVENTS.length);
    q.forEach(function (e) { try { api.track(e.name, e.props); } catch (err) {} });
  }
  window.neltureTrack = track;

  /* ---------- UTM capture (campaign attribution, stored for the session) ---------- */
  try {
    var p = new URLSearchParams(location.search), utm = {}, keys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];
    var found = false;
    keys.forEach(function (k) { var v = p.get(k); if (v) { utm[k] = v.slice(0, 100); found = true; } });
    if (found) sessionStorage.setItem("nelture-utm", JSON.stringify(utm));
    window.NELTURE_UTM = JSON.parse(sessionStorage.getItem("nelture-utm") || "null");
  } catch (e) { window.NELTURE_UTM = null; }

  /* ---------- CTA click tracking via data attributes ---------- */
  document.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-event]");
    if (!el) return;
    track(el.getAttribute("data-event"), { label: el.getAttribute("data-label") || el.textContent.trim().slice(0, 60) });
  });

  /* ---------- enquiry composer (no backend; visitor chooses the channel) ---------- */
  /* Forms with class "enquiry" build a structured message, then offer WhatsApp, email
     and copy-to-clipboard send options (mailto alone fails on machines without a desktop
     mail client). Honeypot field "company_website" must stay empty (spam deterrent).
     No customer data is sent to any third party by this site. */
  document.addEventListener("submit", function (ev) {
    var f = ev.target;
    if (!f.classList || !f.classList.contains("enquiry")) return;
    ev.preventDefault();
    if (f.querySelector(".hp input") && f.querySelector(".hp input").value) return; // honeypot tripped
    var subject = f.getAttribute("data-subject") || "Enquiry — nelture.ai";
    var fields = {};
    var lines = [subject, "--------------------------------"];
    Array.prototype.forEach.call(f.querySelectorAll("input[name],select[name],textarea[name]"), function (i) {
      if (i.closest(".hp") || !i.value) return;
      fields[i.name] = i.value;
      lines.push(i.name + ": " + i.value);
    });
    if (window.NELTURE_UTM) lines.push("campaign: " + JSON.stringify(window.NELTURE_UTM));
    var text = lines.join("\n");
    track(f.getAttribute("data-event") || "enquiry_submitted", { form: subject });

    var box = f.querySelector(".send-options");
    if (!box) { box = document.createElement("div"); box.className = "send-options"; f.appendChild(box); }
    var btnSubmit = f.querySelector('button[type="submit"]');
    if (btnSubmit) { btnSubmit.disabled = true; btnSubmit.textContent = "Sending…"; }

    function fallbackPanel() {
      var wa = "https://wa.me/919443506276?text=" + encodeURIComponent(text);
      var mail = "mailto:ai@nelture.ai?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text);
      box.innerHTML =
        '<p style="font-weight:700;margin:18px 0 8px;">We could not reach the server — send your enquiry directly:</p>' +
        '<a class="btn" target="_blank" rel="noopener" href="' + wa + '" data-event="whatsapp_click" data-label="form_send">Send on WhatsApp</a> ' +
        '<a class="btn ghost" href="' + mail + '" data-event="email_click" data-label="form_send">Send by Email</a> ' +
        '<button type="button" class="btn ghost" data-copy>Copy details</button>' +
        '<textarea readonly rows="7" style="margin-top:10px;width:100%;font-size:.85rem;border:1px solid #c6d2e8;border-radius:8px;padding:10px;"></textarea>';
      box.querySelector("textarea").value = text;
      box.querySelector("[data-copy]").addEventListener("click", function () {
        var btn = this;
        try { navigator.clipboard.writeText(text).then(function () { btn.textContent = "Copied ✓"; }); }
        catch (e) { var ta = box.querySelector("textarea"); ta.select(); document.execCommand("copy"); btn.textContent = "Copied ✓"; }
      });
    }

    fetch("/api/enquiry", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subject: subject, fields: fields, utm: window.NELTURE_UTM || null, page: location.pathname })
    }).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (res) {
        var wa = "https://wa.me/919443506276?text=" + encodeURIComponent("Hello, I just sent an enquiry (" + subject + ") via nelture.ai — reference " + (res.id || ""));
        box.innerHTML =
          '<p style="font-weight:700;margin:18px 0 8px;">✅ Enquiry received — our team replies within one business day.</p>' +
          '<p class="form-note">Reference: ' + (res.id || "recorded") + '. Prefer a faster reply? ' +
          '<a target="_blank" rel="noopener" href="' + wa + '" data-event="whatsapp_click" data-label="form_followup">Message us on WhatsApp</a>.</p>';
        if (btnSubmit) { btnSubmit.textContent = "Sent ✓"; }
        f.reset();
        box.scrollIntoView({ behavior: "smooth", block: "nearest" });
      })
      .catch(function () {
        if (btnSubmit) { btnSubmit.disabled = false; btnSubmit.textContent = "Try again"; }
        fallbackPanel();
        box.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
  });

  /* ---------- boot ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    var c = consent();
    if (c === "granted") loadPagePulse();
    else if (c === null) showBanner();
    var acc = document.getElementById("consent-accept"), dec = document.getElementById("consent-decline");
    if (acc) acc.addEventListener("click", function () { setConsent("granted"); });
    if (dec) dec.addEventListener("click", function () { setConsent("denied"); });
    track("page_view_app", { title: document.title }); // only fires if consent already granted
  });
})();
