/* js/login.js - Checks email and password, then opens the app for that user. */
(function () {
  const form = document.getElementById("loginForm");
  const msg = document.getElementById("loginMsg");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const email = document.getElementById("lemail").value.trim().toLowerCase();
    const pass = document.getElementById("lpass").value;
    if (!email || !pass) return show("Please enter email and password.", "error");

    const db = CC.load();
    const user = db.users.find(u => u.email === email && u.active);
    if (!user || !(await CC.verifyPassword(pass, user.password_hash))) {
      return show("Wrong email or password.", "error");
    }
    CC.setSession(user);
    show("Login successful. Opening your workspace...", "success");
    setTimeout(() => { window.location.href = "app.html"; }, 600);
  });

  function show(text, type) {
    msg.textContent = text;
    msg.className = "msg show " + type;
  }
})();