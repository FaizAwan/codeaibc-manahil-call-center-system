/* js/public.js - Shared behaviour for the public website (nav toggle, year, contact form). */
(function () {
  // Mobile nav toggle
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", () => links.classList.toggle("open"));
  }

  // Footer year
  const y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  // Contact form: validate and save into the database (contacts table)
  const form = document.getElementById("contactForm");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const msg = document.getElementById("contactMsg");
      const data = {
        name: form.name.value.trim(),
        email: form.email.value.trim(),
        phone: form.phone.value.trim(),
        company: form.company.value.trim(),
        message: form.message.value.trim()
      };
      if (!data.name || !data.email || !data.message) {
        show(msg, "Please fill name, email and message.", "error");
        return;
      }
      if (!/^\S+@\S+\.\S+$/.test(data.email)) {
        show(msg, "Please enter a valid email address.", "error");
        return;
      }
      const db = CC.load();
      db.contacts.push(Object.assign(data, { id: ++db.seq, tenant_id: 0, created_at: CC.now(), status: "new" }));
      CC.save(db);
      form.reset();
      show(msg, "Thank you! Your message was saved. Our team will contact you soon.", "success");
    });
  }

  function show(el, text, type) {
    if (!el) return;
    el.textContent = text;
    el.className = "msg show " + type;
  }
})();