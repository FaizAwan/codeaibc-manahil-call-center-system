/*
  js/db.js - The data layer (our "database").
  Everything is stored in the browser's localStorage so the app works
  without a server. Every table row has a tenant_id, and every read/write
  goes through helpers that filter by tenant. This is the multi-tenant rule.
*/
(function () {
  const KEY = "cc_saas_db_v1";

  // Table names used across the app
  const TABLES = ["tenants", "users", "plans", "payments", "contacts", "customers", "agents", "calls", "tickets", "followups"];

  function emptyDb() {
    const db = { seq: 100 };
    TABLES.forEach(t => (db[t] = []));
    // Default plan
    db.plans.push({
      id: 1, name: "Standard", price: 6000, currency: "PKR", interval: "month",
      features: "Unlimited calls, tickets & follow-ups, reports, dashboard, team logins",
      active: true, tenant_id: 0, created_at: now()
    });
    // Super admin (tenant 0 = platform)
    db.users.push({
      id: 1, tenant_id: 0, name: "Super Admin", email: "admin@platform.local",
      password_hash: "", role: "super_admin", agent_id: null, active: true, created_at: now()
    });
    return db;
  }

  function now() { return new Date().toISOString(); }

  function load() {
    let db = null;
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db) { db = emptyDb(); save(db); }
    // Make sure all tables exist (for future upgrades)
    TABLES.forEach(t => { if (!db[t]) db[t] = []; });
    return db;
  }

  function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }

  function nextId(db) { db.seq += 1; return db.seq; }

  /* ---------- Password safety (SHA-256 with a salt, Web Crypto API) ---------- */
  async function hashPassword(password, salt) {
    const s = salt || randomHex(16);
    const data = new TextEncoder().encode(s + ":" + password);
    const buf = await crypto.subtle.digest("SHA-256", data);
    const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    // Store as salt$hash so we can verify later
    return s + "$" + hex;
  }

  async function verifyPassword(password, stored) {
    if (!stored || stored.indexOf("$") < 0) return false;
    const salt = stored.split("$")[0];
    const again = await hashPassword(password, salt);
    return again === stored;
  }

  function randomHex(n) {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return Array.from(a).map(b => b.toString(16).padStart(2, "0")).join("");
  }

  /* ---------- Generic tenant-scoped CRUD ---------- */
  // Every query takes the tenantId and only returns rows belonging to it.
  function list(table, tenantId, filterFn) {
    const db = load();
    return db[table].filter(r => r.tenant_id === tenantId && (!filterFn || filterFn(r)));
  }

  function getOne(table, tenantId, id) {
    const db = load();
    return db[table].find(r => r.id === Number(id) && r.tenant_id === tenantId) || null;
  }

  function insert(table, tenantId, data) {
    const db = load();
    const row = Object.assign({}, data, { id: nextId(db), tenant_id: tenantId, created_at: now() });
    db[table].push(row);
    save(db);
    return row;
  }

  function update(table, tenantId, id, data) {
    const db = load();
    const row = db[table].find(r => r.id === Number(id) && r.tenant_id === tenantId);
    if (!row) return null;
    Object.assign(row, data, { updated_at: now() });
    save(db);
    return row;
  }

  function remove(table, tenantId, id) {
    const db = load();
    const before = db[table].length;
    db[table] = db[table].filter(r => !(r.id === Number(id) && r.tenant_id === tenantId));
    save(db);
    return db[table].length < before;
  }

  // Raw access for platform/super-admin code (tenant-free, used only by admin)
  function listAll(table) { return load()[table]; }
  function updateAny(table, id, data) {
    const db = load();
    const row = db[table].find(r => r.id === Number(id));
    if (!row) return null;
    Object.assign(row, data, { updated_at: now() });
    save(db);
    return row;
  }
  function removeAny(table, id) {
    const db = load();
    db[table] = db[table].filter(r => r.id !== Number(id));
    save(db);
  }

  function reset() { localStorage.removeItem(KEY); }

  /* ---------- Session (who is logged in) ---------- */
  const SESSION_KEY = "cc_saas_session";
  function setSession(user) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user_id: user.id, at: now() }));
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
  }
  function clearSession() { localStorage.removeItem(SESSION_KEY); }

  // Returns the logged-in user row, or null
  function currentUser() {
    const s = getSession();
    if (!s) return null;
    const db = load();
    return db.users.find(u => u.id === s.user_id && u.active) || null;
  }

  // Tenant row for a user (super admin has no tenant)
  function tenantOf(user) {
    if (!user || user.tenant_id === 0) return null;
    return load().tenants.find(t => t.id === user.tenant_id) || null;
  }

  // Subscription check: is the tenant allowed to use the app right now?
  function subscriptionStatus(tenant) {
    if (!tenant) return { ok: false, reason: "No tenant" };
    if (tenant.status === "blocked") return { ok: false, reason: "Your account has been blocked by the platform. Contact support." };
    if (!tenant.paid_until) return { ok: false, reason: "Your subscription is not active yet. Please pay PKR 6,000 to start." };
    if (new Date(tenant.paid_until).getTime() < Date.now()) {
      return { ok: false, reason: "Your subscription expired on " + new Date(tenant.paid_until).toLocaleDateString() + ". Please renew." };
    }
    return { ok: true, reason: "" };
  }

  // Small helpers for the UI
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmtDate(d) { return d ? new Date(d).toLocaleString() : "-"; }
  function fmtDay(d) { return d ? new Date(d).toLocaleDateString() : "-"; }
  function money(n) { return "PKR " + Number(n || 0).toLocaleString(); }

  window.CC = {
    TABLES, load, save, list, getOne, insert, update, remove,
    listAll, updateAny, removeAny, reset,
    hashPassword, verifyPassword,
    setSession, getSession, clearSession, currentUser, tenantOf, subscriptionStatus,
    esc, fmtDate, fmtDay, money, now
  };
})();