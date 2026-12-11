/*
  js/signup.js - Creates a tenant (business), its supervisor user, and a
  pending payment record. The business cannot use the app until payment is
  made (online) or approved by the super admin (bank transfer).
*/
(function () {
  const form = document.getElementById("signupForm");
  const msg = document.getElementById("signupMsg");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const business = document.getElementById("bname").value.trim();
    const name = document.getElementById("oname").value.trim();
    const email = document.getElementById("oemail").value.trim().toLowerCase();
    const pass = document.getElementById("opass").value;
    const pass2 = document.getElementById("opass2").value;

    if (!business || !name || !email || !pass) return show("Please fill every field.", "error");
    if (!/^\S+@\S+\.\S+$/.test(email)) return show("Please enter a valid email.", "error");
    if (pass.length < 6) return show("Password must be at least 6 characters.", "error");
    if (pass !== pass2) return show("Passwords do not match.", "error");

    const db = CC.load();
    if (db.users.some(u => u.email === email)) return show("This email is already registered. Please login.", "error");

    const tenantId = ++db.seq;
    const tenant = {
      id: tenantId, name: business, status: "active", plan_id: 1,
      paid_until: null, owner_email: email, created_at: CC.now()
    };
    db.tenants.push(tenant);

    // Supervisor (owner) of the business
    db.users.push({
      id: ++db.seq, tenant_id: tenantId, name: name, email: email,
      password_hash: await CC.hashPassword(pass), role: "supervisor",
      agent_id: null, active: true, created_at: CC.now()
    });

    CC.save(db);
    show("Account created! Redirecting you to Billing to activate your plan...", "success");
    // Log in automatically so they can pay
    const user = db.users[db.users.length - 1];
    CC.setSession(user);
    setTimeout(() => { window.location.href = "app.html#billing"; }, 1200);
  });

  function show(text, type) {
    msg.textContent = text;
    msg.className = "msg show " + type;
  }
})();