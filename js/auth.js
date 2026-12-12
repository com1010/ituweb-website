/* ITUweb Google sign-in front-end (Google Identity Services) */
(function () {
  "use strict";

  var clientId = null;

  function showError(msg) {
    var box = document.querySelector(".google-section");
    if (!box) return;
    var old = box.querySelector(".google-error");
    if (old) old.remove();
    var el = document.createElement("p");
    el.className = "google-error";
    el.textContent = msg;
    box.appendChild(el);
  }

  function sendCredential(credential) {
    fetch("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ credential: credential }),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) { showError(res.data.error || "Sign-in failed. Please try again."); return; }
        sessionStorage.setItem("ituweb_user", JSON.stringify(res.data.user));
        window.location.href = "account.html";
      })
      .catch(function () { showError("Network error. Please try again."); });
  }

  function handleCredential(response) {
    if (response && response.credential) sendCredential(response.credential);
  }

  function initGoogle() {
    if (!clientId || !window.google || !google.accounts || !google.accounts.id) return;
    google.accounts.id.initialize({
      client_id: clientId,
      callback: handleCredential,
      auto_select: false,
    });

    var signUpBtn = document.getElementById("googleSignUpBtn");
    var signInBtn = document.getElementById("googleSignInBtn");
    var target = signUpBtn || signInBtn;
    if (!target) return;

    // Use Google's official button when configured; otherwise show our styled button with a message.
    var host = signUpBtn ? document.getElementById("googleSignUpDiv") : document.getElementById("googleSignInDiv");
    target.style.display = "none";
    host.style.display = "block";
    google.accounts.id.renderButton(host, {
      theme: "outline",
      size: "large",
      width: 340,
      text: signUpBtn ? "signup_with" : "signin_with",
      shape: "rectangle",
    });
  }

  fetch("/api/auth/config")
    .then(function (r) { return r.json(); })
    .then(function (d) {
      clientId = d.googleClientId;
      if (!clientId) {
        showError("Google sign-in is not configured yet. Please use email registration.");
        return;
      }
      if (window.google && google.accounts && google.accounts.id) initGoogle();
      else window.addEventListener("load", initGoogle);
    })
    .catch(function () { showError("Unable to load sign-in configuration."); });

  var fallbackBtn = null;
  document.addEventListener("click", function (e) {
    if (e.target.id === "googleSignUpBtn" || e.target.id === "googleSignInBtn") {
      showError("Google sign-in is not configured yet. Please use email registration.");
    }
  });
  void fallbackBtn;
})();
