/* ============================================================
   ITUweb - interactions and AI-style assistant
   ============================================================ */
(function () {
  "use strict";

  /* ---------- CJK typography rule ----------
     Wrap any CJK run plus its adjacent punctuation in <span class="zh">
     so Chinese renders 4px smaller and never bold, matching the
     surrounding English typography. */
  function wrapCJK() {
    var skip = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT"]);
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = node.parentElement;
        if (!p || skip.has(p.tagName) || p.closest(".zh")) return NodeFilter.FILTER_REJECT;
        return /[\u3400-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]/.test(node.nodeValue)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      var re = /([\u3400-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]+)/g;
      var text = node.nodeValue;
      var last = 0, m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var s = document.createElement("span");
        s.className = "zh";
        s.textContent = m[1];
        frag.appendChild(s);
        last = m.index + m[1].length;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  /* ---------- Mobile nav ---------- */
  var navToggle = document.getElementById("navToggle");
  var mainNav = document.getElementById("mainNav");
  if (navToggle && mainNav) {
    navToggle.addEventListener("click", function () { mainNav.classList.toggle("open"); });
    mainNav.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { mainNav.classList.remove("open"); });
    });
  }

  /* ---------- Header shadow on scroll ---------- */
  var header = document.getElementById("siteHeader");
  if (header) {
    window.addEventListener("scroll", function () {
      header.style.boxShadow = window.scrollY > 10 ? "0 4px 20px rgba(0,0,0,.06)" : "none";
    });
  }

  /* ---------- Country selector ---------- */
  var countryGrid = document.getElementById("countryGrid");
  var countryDetail = document.getElementById("countryDetail");
  if (countryGrid && countryDetail) {
    var originalHTML = countryDetail.innerHTML;
    countryGrid.querySelectorAll(".country-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        countryGrid.querySelectorAll(".country-item").forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        var c = btn.dataset.country;
        countryDetail.innerHTML =
          '<div class="country-detail-icon">&#127970;</div>' +
          '<div><h3>' + c + ' Company Formation</h3>' +
          '<p>ITUweb supports company formation and ongoing compliance in ' + c +
          '. As a licensed Hong Kong TCSP (TC009615) member, we also provide company secretary and registered office address services. Talk to our team for a tailored package.</p></div>' +
          '<a href="contact.html" class="btn btn-primary">Get Started</a>';
      });
    });
    // restore not needed; original is default (Hong Kong)
    void originalHTML;
  }

  /* ---------- Quiz cards -> open chat with prefilled question ---------- */
  document.querySelectorAll(".quiz-card").forEach(function (card) {
    card.addEventListener("click", function () {
      var q = card.dataset.quiz || "I need help choosing a service";
      openChat();
      setTimeout(function () { sendChatMessage(q, true); }, 350);
    });
  });

  var openChatCTA = document.getElementById("openChatCTA");
  if (openChatCTA) openChatCTA.addEventListener("click", function () { openChat(); });

  /* ---------- Service search ---------- */
  var searchForm = document.getElementById("serviceSearchForm");
  var searchInput = document.getElementById("serviceSearch");
  if (searchForm && searchInput) {
    searchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = searchInput.value.trim();
      if (!q) { searchInput.focus(); return; }
      showToast("Searching services for: " + q);
      window.location.href = "services.html?q=" + encodeURIComponent(q);
    });
  }

  function showToast(msg) {
    var t = document.createElement("div");
    t.className = "search-toast show";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.remove("show"); setTimeout(function () { t.remove(); }, 350); }, 2000);
  }

  /* ---------- AI Chatbot ---------- */
  var chatWidget = document.getElementById("chatWidget");
  var chatPanel = document.getElementById("chatPanel");
  var chatLauncher = document.getElementById("chatLauncher");
  var chatClose = document.getElementById("chatClose");
  var chatForm = document.getElementById("chatForm");
  var chatInput = document.getElementById("chatInput");
  var chatMessages = document.getElementById("chatMessages");
  var chatQuick = document.getElementById("chatQuick");

  function openChat() {
    if (!chatPanel) return;
    chatPanel.classList.add("open");
    chatPanel.setAttribute("aria-hidden", "false");
    if (chatInput) setTimeout(function () { chatInput.focus(); }, 250);
  }
  function closeChat() {
    if (!chatPanel) return;
    chatPanel.classList.remove("open");
    chatPanel.setAttribute("aria-hidden", "true");
  }
  if (chatLauncher) chatLauncher.addEventListener("click", openChat);
  if (chatClose) chatClose.addEventListener("click", closeChat);
  if (chatQuick) {
    chatQuick.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () { sendChatMessage(b.dataset.q, true); });
    });
  }

  function addMsg(text, who) {
    if (!chatMessages) return;
    var el = document.createElement("div");
    el.className = "chat-msg " + (who === "user" ? "user" : "bot");
    if (who === "user") el.textContent = text;
    else el.innerHTML = text; // bot replies are trusted static KB content
    chatMessages.appendChild(el);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  var KB = [
    {
      keys: ["license", "licence", "tcsp", "tc009615", "hong kong trust", "香港", "牌照"],
      reply: "ITUweb.com is a member of <b>ITU Global Limited</b> holding a Hong Kong Trust and Company Service Provider (TCSP) licence, <b>TC009615</b>. We are licensed to provide company services, company secretary and company setup services, and we own Hong Kong office properties to supply registered office addresses for clients."
    },
    {
      keys: ["registered office", "registered address", "office address", "address"],
      reply: "Yes. With our own Hong Kong company office properties, we provide <b>registered office addresses</b> for clients, together with company secretary services. See our <a href='services.html#address'>Registered Office Address</a> page."
    },
    {
      keys: ["company formation", "form a company", "set up", "setup", "incorporat", "register company"],
      reply: "We handle company formation and operation in <b>170+ countries</b>, including Hong Kong, the US, UK, Canada, Japan, Singapore and the EU. Packages can include a local director, company secretary and a registered address. <a href='services.html#formation'>Explore formation services</a>."
    },
    {
      keys: ["trademark", "trade mark", "brand", "patent", "copyright", "ip"],
      reply: "Our IP team covers <b>global trademark registration</b>, design patents, copyright and U.S. provisional patent applications, plus trademark text / logo / comprehensive searches. <a href='services.html#trademark'>See IP services</a>."
    },
    {
      keys: ["tax", "vat", "bookkeep", "accounting", "filing"],
      reply: "We provide <b>flat-fee global bookkeeping</b>, U.S. business tax filing and VAT / U.S. sales tax compliance so your cross-border operations stay compliant. <a href='services.html#tax'>Learn more</a>."
    },
    {
      keys: ["search", "diligence", "litigation", "background check", "report"],
      reply: "ITUweb Global Search offers US litigation search, in-depth individual and company due diligence, and trademark searches through a single gateway. <a href='services.html#search'>View search services</a>."
    },
    {
      keys: ["login", "sign in", "password", "account", "register", "sign up"],
      reply: "You can <a href='login.html'>sign in to your ITUweb account</a> with your email and password, or create one via the Register link. If you forgot your password, use the 'Forgot password?' link on the login page."
    },
    {
      keys: ["consult", "book", "meeting", "human", "agent", "_contact", "price", "cost", "fee", "how much"],
      reply: "For a tailored quote or to speak with a specialist, please <a href='contact.html#consultation'>book a consultation</a> or email help@ituweb.com. Our team usually replies within one business day."
    },
    {
      keys: ["hello", "hi", "hey", "help", "what can you", "who are you", "about"],
      reply: "I am the ITUweb AI assistant. I can help with company formation, trademarks, tax, our Hong Kong TCSP licence, registered office addresses, searches and login support. What would you like to know?"
    }
  ];

  function getReply(text) {
    var q = text.toLowerCase();
    for (var i = 0; i < KB.length; i++) {
      for (var j = 0; j < KB[i].keys.length; j++) {
        if (q.indexOf(KB[i].keys[j]) !== -1) return KB[i].reply;
      }
    }
    return "Thanks for your message. I can help with company formation, trademarks, tax filing, our Hong Kong TCSP licence (TC009615), registered office addresses, global searches and account login. For anything else, please <a href='contact.html'>contact our team</a> or email help@ituweb.com.";
  }

  function sendChatMessage(text, isUser) {
    if (!chatMessages || !text || !text.trim()) return;
    if (isUser) addMsg(text.trim(), "user");
    var typing = document.createElement("div");
    typing.className = "chat-msg bot";
    typing.textContent = "Typing...";
    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    setTimeout(function () {
      if (!typing.parentNode) return;
      typing.innerHTML = getReply(text);
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }, 550);
  }

  function escapeHTML(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  if (chatForm) {
    chatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = chatInput.value;
      chatInput.value = "";
      sendChatMessage(v, true);
    });
  }

  /* ---------- Email/password (UserID) auth forms ---------- */
  function showAuthFormError(form, msg) {
    var old = form.querySelector(".auth-form-error");
    if (old) old.remove();
    var el = document.createElement("p");
    el.className = "auth-form-error";
    el.setAttribute("role", "alert");
    el.textContent = msg;
    form.appendChild(el);
  }

  function submitAuthForm(form, endpoint, payload, btn) {
    var old = form.querySelector(".auth-form-error");
    if (old) old.remove();
    btn.disabled = true;
    var original = btn.textContent;
    btn.textContent = "Please wait...";
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(payload),
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          showAuthFormError(form, res.data.error || "Something went wrong. Please try again.");
          btn.disabled = false;
          btn.textContent = original;
          return;
        }
        if (res.data.user) {
          try { sessionStorage.setItem("ituweb_user", JSON.stringify(res.data.user)); } catch (e) {}
        }
        window.location.href = "account.html";
      })
      .catch(function () {
        showAuthFormError(form, "Network error. Please try again.");
        btn.disabled = false;
        btn.textContent = original;
      });
  }

  var loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = loginForm.querySelector("input[type=email]").value;
      var password = loginForm.querySelector("input[type=password]").value;
      submitAuthForm(loginForm, "/api/auth/login",
        { email: email, password: password },
        loginForm.querySelector("button[type=submit]"));
    });
  }
  var registerForm = document.getElementById("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("rname").value;
      var email = document.getElementById("remail").value;
      var password = document.getElementById("rpass").value;
      submitAuthForm(registerForm, "/api/auth/register",
        { name: name, email: email, password: password },
        registerForm.querySelector("button[type=submit]"));
    });
  }
  /* ---------- Contact / Book a Consultation form (first-party AJAX) ---------- */
  var contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("contactStatus");
      var btn = document.getElementById("contactSubmit");
      var name = document.getElementById("cname").value.trim();
      var email = document.getElementById("cemail").value.trim();
      var service = document.getElementById("cservice").value.trim();
      var message = document.getElementById("cmsg").value.trim();
      var website = document.getElementById("cwebsite") ? document.getElementById("cwebsite").value : "";

      function setStatus(text, isError) {
        if (!status) return;
        status.textContent = text;
        status.className = "form-status " + (isError ? "error" : "success") + " show";
      }
      if (website) return; // honeypot: silently drop bot submissions
      if (!name || !email || !message) {
        setStatus("Please complete your name, email and message.", true);
        return;
      }

      // Build a native mailto: link with the message prefilled. No third-party service.
      var subject = "New consultation request - ITUweb.com";
      var body =
        "Name: " + name + "\n" +
        "Email: " + email + "\n" +
        "Service of interest: " + (service || "-") + "\n\n" +
        message;
      var mailto = "mailto:help@ituweb.com?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(body);

      // Log the enquiry to D1 as a backup (best effort, never blocks the email flow).
      fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name: name, email: email, service: service, message: message }),
      }).catch(function () {});

      // Keep a visible fallback link in case the device has no mail app configured.
      status.textContent = "Your email app should open now. Press Send there to deliver your message. ";
      var link = document.createElement("a");
      link.href = mailto;
      link.textContent = "Click here if it did not open";
      status.appendChild(link);
      status.className = "form-status success show";
      btn.disabled = false;
      btn.textContent = "Open Email App to Send";

      window.location.href = mailto;
    });
  }

  /* ---------- Live HK company name search (Companies Registry open data) ---------- */
  var crForm = document.getElementById("crSearchForm");
  if (crForm) {
    var crQuery = document.getElementById("crQuery");
    var crMatch = document.getElementById("crMatch");
    var crStatus = document.getElementById("crStatus");
    var crResults = document.getElementById("crResults");
    var crSubmit = document.getElementById("crSubmit");

    function crLink(href, label, cls) {
      var a = document.createElement("a");
      a.href = href;
      a.textContent = label;
      if (cls) a.className = cls;
      return a;
    }

    function crShowUnavailable() {
      var box = document.createElement("div");
      box.className = "cr-result-empty";
      var strong = document.createElement("strong");
      strong.textContent = "The live registry could not be reached right now.";
      var note = document.createElement("p");
      note.textContent = "You can search the official portal directly or ask our licensed TCSP team to check the name for you.";
      var links = document.createElement("div");
      links.className = "cr-form";
      links.appendChild(crLink("https://www.e-services.cr.gov.hk/", "CR e-Services Portal", "btn btn-outline"));
      links.appendChild(crLink("contact.html#consultation", "Ask our team", "btn btn-outline"));
      box.appendChild(strong);
      box.appendChild(note);
      box.appendChild(links);
      crResults.appendChild(box);
    }

    function crShowResults(data) {
      if (!data.results.length) {
        var box = document.createElement("div");
        box.className = "cr-result-empty";
        var strong = document.createElement("strong");
        strong.textContent = "Good news. No existing live company " +
          (data.match === "equal" ? "matches" : "starts with") + " \"" + data.query + "\".";
        var note = document.createElement("p");
        note.textContent = "Final name approval is subject to Companies Registry rules. Our licensed team will confirm clearance before filing.";
        var cta = crLink(
          "contact.html?company_name=" + encodeURIComponent(data.query) + "#consultation",
          "Reserve & Register \"" + data.query + "\" with ITUweb (TCSP TC009615)",
          "btn"
        );
        box.appendChild(strong);
        box.appendChild(note);
        box.appendChild(cta);
        crResults.appendChild(box);
        return;
      }

      var list = document.createElement("div");
      list.className = "cr-result-list";
      data.results.forEach(function (item) {
        var row = document.createElement("div");
        row.className = "cr-result-row";
        var name = document.createElement("strong");
        name.textContent = item.nameEn || item.nameZh || "Name on record";
        row.appendChild(name);
        if (item.nameZh && item.nameEn) {
          var zh = document.createElement("span");
          zh.className = "zh";
          zh.textContent = item.nameZh;
          row.appendChild(zh);
        }
        var meta = document.createElement("div");
        meta.className = "cr-result-meta";
        var parts = [];
        if (item.brn) parts.push("BRN: " + item.brn);
        if (item.companyType) parts.push(item.companyType);
        if (item.incorporationDate) parts.push("Incorporated " + item.incorporationDate);
        if (item.address) parts.push("Registered office: " + item.address);
        meta.textContent = parts.join(" | ") || "Details available on the CR portal";
        row.appendChild(meta);
        list.appendChild(row);
      });
      crResults.appendChild(list);

      if (data.total > data.results.length) {
        var more = document.createElement("p");
        more.className = "cr-result-more";
        more.textContent = "Showing " + data.results.length + " of " + data.total +
          " matching records. Refine your search for more specific results.";
        crResults.appendChild(more);
      }

      crResults.appendChild(crLink(
        "contact.html?company_name=" + encodeURIComponent(data.query) + "#consultation",
        "Ask our TCSP team about this name",
        "btn btn-outline cr-result-cta"
      ));
    }

    crForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var term = crQuery.value.trim();
      if (term.length < 2) {
        crStatus.className = "cr-status error";
        crStatus.textContent = "Please enter at least 2 characters.";
        return;
      }

      crResults.textContent = "";
      crStatus.className = "cr-status loading";
      crStatus.textContent = "Searching Hong Kong Companies Registry...";
      crSubmit.disabled = true;

      var endpoint = "/api/hk-company-search?q=" + encodeURIComponent(term) +
        "&match=" + encodeURIComponent(crMatch.value);

      fetch(endpoint, { headers: { Accept: "application/json" } })
        .then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (data) {
            return { ok: response.ok, data: data };
          });
        })
        .then(function (payload) {
          if (!payload.ok || !payload.data || payload.data.ok === false) {
            throw new Error((payload.data && payload.data.error) || "Search failed");
          }
          var data = payload.data;
          crStatus.className = "cr-status ok";
          crStatus.textContent = data.results.length
            ? "Found " + data.total + " live company record(s) " +
              (data.match === "equal" ? "matching" : "starting with") + " \"" + data.query + "\":"
            : "";
          crShowResults(data);
        })
        .catch(function () {
          crStatus.className = "cr-status error";
          crStatus.textContent = "";
          crShowUnavailable();
        })
        .finally(function () {
          crSubmit.disabled = false;
        });
    });
  }

  /* ---------- Pre-fill consultation from the company name checker ---------- */
  try {
    var proposedName = new URLSearchParams(window.location.search).get("company_name");
    if (proposedName) {
      var serviceField = document.getElementById("cservice");
      var messageField = document.getElementById("cmsg");
      if (serviceField && !serviceField.value) {
        serviceField.value = "Hong Kong company formation - name check";
      }
      if (messageField && !messageField.value) {
        messageField.value = "I would like to check the availability and register the name: " +
          proposedName + "\n\nPlease contact me about the next steps.";
      }
    }
  } catch (error) {
    /* Pre-fill is optional; ignore malformed URLs. */
  }

  /* ---------- Init ---------- */
  document.addEventListener("DOMContentLoaded", wrapCJK);
})();
