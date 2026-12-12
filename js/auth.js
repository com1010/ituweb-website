/* ITUweb Google sign-in front-end (Google Identity Services) */
(function () {
  "use strict";

  var clientId = null;
  var wechatEnabled = false;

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

  function startWeChat(btn) {
    if (!wechatEnabled) {
      showError("WeChat sign-in is not configured yet. Please use email or Google.");
      return;
    }
    btn.disabled = true;
    fetch("/api/auth/wechat/start", { credentials: "same-origin" })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok || !res.data.url) {
          btn.disabled = false;
          showError(res.data.error || "Unable to start WeChat sign-in. Please try again.");
          return;
        }
        window.location.href = res.data.url;
      })
      .catch(function () { btn.disabled = false; showError("Network error. Please try again."); });
  }

  document.addEventListener("click", function (e) {
    var googleBtn = e.target.closest && e.target.closest("#googleSignUpBtn, #googleSignInBtn");
    if (googleBtn) {
      if (!clientId) showError("Google sign-in is not configured yet. Please use email or WeChat.");
      return;
    }
    var wxBtn = e.target.closest && e.target.closest("#wechatSignUpBtn, #wechatSignInBtn");
    if (wxBtn) startWeChat(wxBtn);
  });

  fetch("/api/auth/config")
    .then(function (r) { return r.json(); })
    .then(function (d) {
      clientId = d.googleClientId;
      wechatEnabled = !!d.wechatEnabled;
      if (clientId) {
        if (window.google && google.accounts && google.accounts.id) initGoogle();
        else window.addEventListener("load", initGoogle);
      }
    })
    .catch(function () { showError("Unable to load sign-in configuration."); });
})();
