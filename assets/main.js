/* Temple Concrete Leveling - shared scripts (no build step) */
(function () {
  "use strict";

  var WEBHOOK_URL = "";
  var LEAD_STORE_KEY = "tcl_leads";

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  function setError(field, msg) {
    field.classList.toggle("invalid", !!msg);
    field.setAttribute("aria-invalid", msg ? "true" : "false");
    var err = field.parentNode.querySelector(".field-error");
    if (err) { err.textContent = msg || ""; err.style.display = msg ? "block" : "none"; }
  }

  function validate(form) {
    var ok = true;
    var fields = form.querySelectorAll("input[required], select[required], textarea[required], input[type=email], input[type=tel]");
    fields.forEach(function (f) {
      var v = (f.value || "").trim();
      var msg = "";
      if (f.hasAttribute("required") && !v) msg = "This field is required.";
      else if (f.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = "Please enter a valid email address.";
      else if (f.type === "tel" && v && v.replace(/\D/g, "").length < 10) msg = "Please enter a 10-digit phone number.";
      setError(f, msg);
      if (msg && ok) { f.focus(); }
      if (msg) ok = false;
    });
    return ok;
  }

  function collect(form) {
    var data = {};
    new FormData(form).forEach(function (value, key) { if (key !== "company_website") data[key] = String(value).trim(); });
    var now = new Date();
    data.submitted_at = now.toISOString();
    data.submitted_at_local = now.toLocaleString("en-US", { timeZone: "America/Chicago" }) + " CT";
    data.source_site = "templeconcreteleveling.com";
    data.source_page = location.pathname;
    data.page_url = location.href;
    data.referrer = document.referrer || "";
    return data;
  }

  function saveLocal(lead) {
    try {
      var list = JSON.parse(localStorage.getItem(LEAD_STORE_KEY) || "[]");
      list.push(lead);
      localStorage.setItem(LEAD_STORE_KEY, JSON.stringify(list));
    } catch (e) { /* storage unavailable */ }
  }

  function status(el, kind, html) {
    el.className = "form-status " + kind;
    el.innerHTML = html;
  }

  document.querySelectorAll("form.lead-form").forEach(function (form) {
    var statusEl = form.querySelector(".form-status");
    var btn = form.querySelector("button[type=submit]");

    form.addEventListener("input", function (e) {
      if (e.target.classList && e.target.classList.contains("invalid")) setError(e.target, "");
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!statusEl) return;

      var hp = form.querySelector("[name=company_website]");
      if (hp && hp.value) return;

      if (!validate(form)) {
        status(statusEl, "err", "Please fix the highlighted fields and try again.");
        return;
      }

      var lead = collect(form);
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = "Sending..."; }
      function restore() { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label || "Request Free Estimate"; } }

      if (!WEBHOOK_URL) {
        lead.delivery = "pending_endpoint_configuration";
        saveLocal(lead);
        form.reset();
        restore();
        status(statusEl, "ok", "<strong>Thank you. Your quote details were recorded on " + lead.submitted_at_local + ".</strong><br>Online delivery is being connected. Please check back shortly or use the <a href=\"" + (form.getAttribute("data-callback-href") || "quote.html") + "\">Quote Request Form</a>.");
        return;
      }

      fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(lead)
      }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        lead.delivery = "sent";
        saveLocal(lead);
        form.reset();
        status(statusEl, "ok", "<strong>Thank you. Your estimate request was received on " + lead.submitted_at_local + ".</strong><br>A local Bell County concrete leveling specialist will follow up using the contact details you provided.");
      }).catch(function () {
        lead.delivery = "failed_saved_locally";
        saveLocal(lead);
        status(statusEl, "err", "We could not send your request right now. Your details were saved on this device. Please try again in a few minutes.");
      }).then(restore);
    });
  });
})();
