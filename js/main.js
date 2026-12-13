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
  var conversationHistory = [];

  var DEFAULT_SUGGESTIONS = [
    "Hong Kong company setup",
    "TCSP licence TC009615",
    "Registered office address",
    "Book a consultation"
  ];

  var INTENTS = [
    {
      id: "greeting",
      terms: [["hello", 3], ["hi", 2], ["hey", 2], ["who are you", 4], ["what can you", 4], ["你好", 3], ["-help", 2], ["help", 1]],
      suggestions: ["Hong Kong company setup", "Registered office address", "Trademark search", "Book a consultation"],
      reply: "I am the ITUweb AI assistant. I can help with company formation, Hong Kong TCSP services, company secretary, registered office addresses, trademarks, tax, searches, AI automation and account login. What would you like to explore first?"
    },
    {
      id: "tcsp",
      terms: [["tcsp", 5], ["tc009615", 6], ["trust or company service", 5], ["牌照", 4], ["持牌", 4], ["信託", 3], ["信托", 3], ["licence", 2], ["license", 2]],
      suggestions: ["Company secretary service", "SCR designated representative", "Registered office address", "Book a consultation"],
      reply: "ITUweb.com is a member of <b>ITU Global Limited</b>, a Hong Kong Trust or Company Service Provider with licence <b>TC009615</b> under Cap. 615. We can act as your named company secretary and provide registered office addresses from our own Hong Kong offices. See the <a href='services/hong-kong-company-secretary-requirements.html'>company secretary guide</a> or <a href='services/scr-hk-significant-controllers-register.html'>SCR guide</a>."
    },
    {
      id: "namecheck",
      terms: [["company name", 5], ["name check", 5], ["name availability", 5], ["check availability", 4], ["查名", 5], ["公司名", 4], ["名稱", 3], ["名称", 3], ["available", 1]],
      suggestions: ["How long does setup take?", "Company secretary requirements", "Registered office address", "Book a consultation"],
      reply: "You can try our free indicative <b>Hong Kong company name search</b> at the top of this page. It uses Companies Registry open data; final clearance is confirmed by our licensed TCSP team before filing, because restricted words and name endings may still apply. <a href='contact.html#consultation'>Ask our team to check a name</a>."
    },
    {
      id: "formation",
      terms: [["company formation", 6], ["form a company", 6], ["set up a company", 5], ["setup a company", 5], ["incorporat", 5], ["register company", 5], ["hong kong company", 4], ["香港公司", 4], ["註冊公司", 5], ["注册公司", 5], ["開公司", 4], ["开公司", 4], ["170", 2]],
      suggestions: ["Check a Hong Kong company name", "Company secretary requirements", "Registered office address", "Book a consultation"],
      reply: "We support company formation and ongoing compliance in <b>170+ jurisdictions</b>. For Hong Kong, our licensed team can check a proposed name, prepare incorporation documents, appoint a company secretary, provide a registered office address, then help with bank account and bookkeeping setup. <a href='services.html#formation'>View formation services</a>. Which jurisdiction are you considering?"
    },
    {
      id: "address",
      terms: [["registered office", 6], ["registered address", 6], ["office address", 4], ["mail handling", 4], ["註冊地址", 5], ["注册地址", 5], ["秘書地址", 3], ["秘书地址", 3]],
      suggestions: ["Company secretary service", "SCR support", "Book a consultation"],
      reply: "Yes. ITUweb provides <b>registered office addresses</b> from our own Hong Kong commercial office properties, together with mail handling and statutory record support. This address can be used for official correspondence and regulatory notices. <a href='services.html#address'>See registered office services</a>."
    },
    {
      id: "secretary",
      terms: [["company secretary", 6], ["公司秘書", 6], ["公司秘书", 6], ["scr", 5], ["significant controller", 5], ["sole director", 4], ["statutory filing", 3], ["重要控制人", 5]],
      suggestions: ["SCR guide", "Sole director rule", "Registered office address", "Book a consultation"],
      reply: "A Hong Kong private company must appoint a company secretary. A sole director cannot also be the secretary, and a corporate secretary needs a valid TCSP licence. Our licensed team can act as your named secretary and support your <b>Significant Controllers Register</b>. <a href='services/hong-kong-company-secretary-requirements.html'>Read the secretary guide</a> or <a href='services/scr-hk-significant-controllers-register.html'>SCR guide</a>."
    },
    {
      id: "trademark",
      terms: [["trademark", 5], ["trade mark", 5], ["商標", 5], ["商标", 5], ["patent", 4], ["copyright", 4], ["brand protection", 4], ["ip ", 2]],
      suggestions: ["Trademark search", "Global trademark registration", "Book a consultation"],
      reply: "We handle <b>global trademark registration</b>, trademark text and logo searches, design patents, copyright and U.S. provisional patent applications. A search before filing helps reduce conflict risk. <a href='services.html#trademark'>See IP services</a>. Which market or brand are you planning to protect?"
    },
    {
      id: "tax",
      terms: [["tax", 5], ["vat", 5], ["bookkeep", 5], ["accounting", 4], ["sales tax", 5], ["報稅", 5], ["报税", 5], ["稅務", 4], ["税务", 4], ["記帳", 4], ["记账", 4]],
      suggestions: ["US tax filing", "VAT and sales tax", "Book a consultation"],
      reply: "We provide <b>flat-fee global bookkeeping</b>, U.S. business tax filing for foreign-owned companies, and VAT and U.S. sales tax registration and filing. We can help set up compliant processes after incorporation. <a href='services.html#tax'>Learn more about tax services</a>."
    },
    {
      id: "search",
      terms: [["litigation", 5], ["due diligence", 5], ["background check", 5], ["company search", 4], ["查冊", 5], ["查册", 5], ["盡職調查", 5], ["尽职调查", 5]],
      suggestions: ["Litigation search", "Company due diligence", "Book a consultation"],
      reply: "ITUweb Global Search covers U.S. litigation search, in-depth individual and company due diligence, and trademark searches through one gateway. Results are useful for partner checks, investments and dispute preparation. <a href='services.html#search'>View search services</a>."
    },
    {
      id: "digital",
      terms: [["ai agent", 5], ["automation", 4], ["web design", 4], ["e-commerce", 4], ["payment gateway", 4], ["seo", 4], ["geo", 3], ["website", 3], ["人工智能", 4], ["網站", 3], ["网站", 3]],
      suggestions: ["AI agents", "SEO and GEO", "Book a consultation"],
      reply: "Beyond compliance, we build <b>AI agents and automated workflows</b>, corporate websites with e-commerce payment gateways, and SEO and GEO campaigns so your brand can be found by both search engines and AI answer engines. <a href='services.html#digital'>See digital growth services</a>."
    },
    {
      id: "login",
      terms: [["login", 5], ["log in", 5], ["sign in", 5], ["password", 5], ["register", 3], ["sign up", 4], ["account", 3], ["登入", 5], ["登錄", 5], ["登录", 5], ["註冊", 3], ["注册", 3]],
      suggestions: ["Create an account", "Google sign-in", "Contact support"],
      reply: "You can <a href='login.html'>sign in with your email and password</a> or use Google ID. New users can create an account on the Register page. WeChat sign-in is not enabled yet; if you cannot access your account, use the Forgot password? link or <a href='contact.html'>contact support</a>."
    },
    {
      id: "contact",
      terms: [["consult", 5], ["book", 3], ["meeting", 4], ["human", 5], ["agent", 3], ["price", 4], ["cost", 4], ["fee", 4], ["quote", 5], ["how much", 4], ["聯絡", 4], ["联系", 4], ["報價", 5], ["报价", 5], ["多少錢", 4], ["多少钱", 4]],
      suggestions: ["Hong Kong company setup", "Trademark registration", "Tax filing", "Company secretary"],
      reply: "For a tailored quote or to speak with a specialist, please <a href='contact.html#consultation'>book a consultation</a> or email <b>help@ituweb.com</b>. Tell us your jurisdiction, company type and timeline, and our team will suggest the right package. Our team usually replies within one business day."
    }
  ];

  function normalizeText(value) {
    return String(value || "").toLowerCase().replace(/[\u3000\s]+/g, " ");
  }

  function findBestIntent(text) {
    var q = normalizeText(text);
    var best = null;
    var bestScore = 0;
    INTENTS.forEach(function (intent) {
      var score = 0;
      intent.terms.forEach(function (pair) {
        if (q.indexOf(pair[0]) !== -1) score += pair[1];
      });
      if (score > bestScore) {
        bestScore = score;
        best = intent;
      }
    });
    return bestScore >= 2 ? best : null;
  }

  function getFallbackReply(text, intent) {
    var chosen = intent || findBestIntent(text);
    if (chosen) return chosen.reply;
    return "I can help with <b>company formation</b>, Hong Kong TCSP services (licence <b>TC009615</b>), company secretary, registered office addresses, trademarks, tax filing, global searches, AI agents and account login. For anything else, please <a href='contact.html'>contact our team</a> or email help@ituweb.com.";
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function renderBotText(text) {
    return escapeHTML(text)
      .replace(/\n/g, "<br>")
      .replace(/(https:\/\/[^\s<]+)/g, function (url) {
        var clean = url.replace(/[.,;:!?)]+$/, "");
        var href = clean.replace(/&amp;/g, "&");
        return '<a href="' + escapeHTML(href) + '" target="_blank" rel="noopener noreferrer">' + clean + "</a>";
      });
  }

  function htmlToPlain(html) {
    var div = document.createElement("div");
    div.innerHTML = html;
    return (div.textContent || "").replace(/\s+/g, " ").trim();
  }

  function remember(role, content) {
    conversationHistory.push({ role: role, content: String(content).slice(0, 600) });
    if (conversationHistory.length > 8) conversationHistory = conversationHistory.slice(-8);
  }

  function setQuickSuggestions(list) {
    if (!chatQuick) return;
    chatQuick.innerHTML = "";
    (list || DEFAULT_SUGGESTIONS).slice(0, 4).forEach(function (question) {
      var button = document.createElement("button");
      button.type = "button";
      button.setAttribute("data-q", question);
      button.textContent = question;
      chatQuick.appendChild(button);
    });
    wrapCJK();
  }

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
    chatQuick.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-q]");
      if (button) sendChatMessage(button.getAttribute("data-q"), true);
    });
  }

  function addMsg(text, who, isHTML) {
    if (!chatMessages) return;
    var el = document.createElement("div");
    el.className = "chat-msg " + (who === "user" ? "user" : "bot");
    if (who === "user" || !isHTML) el.textContent = text;
    else el.innerHTML = text;
    chatMessages.appendChild(el);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    wrapCJK();
    return el;
  }

  function finishReply(typing, html, plain) {
    if (typing && typing.parentNode) {
      typing.innerHTML = html;
      typing.className = "chat-msg bot";
    } else {
      addMsg(html, "bot", true);
    }
    remember("assistant", plain);
    wrapCJK();
    if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function sendChatMessage(text, isUser) {
    if (!chatMessages || !text || !text.trim()) return;
    var userText = text.trim();
    var priorHistory = conversationHistory.slice();
    if (isUser) {
      addMsg(userText, "user", false);
      remember("user", userText);
    }

    var typing = document.createElement("div");
    typing.className = "chat-msg bot chat-typing";
    typing.innerHTML = "Typing<span>.</span><span>.</span><span>.</span>";
    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    var intent = findBestIntent(userText);
    setQuickSuggestions(intent && intent.suggestions ? intent.suggestions : DEFAULT_SUGGESTIONS);

    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, 10000);

    fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ message: userText, history: priorHistory }),
      signal: controller ? controller.signal : undefined
    })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        clearTimeout(timer);
        var reply = data && typeof data.reply === "string" ? data.reply.trim() : "";
        if (!reply) throw new Error("Empty reply");
        finishReply(typing, renderBotText(reply), reply);
      })
      .catch(function () {
        clearTimeout(timer);
        var local = getFallbackReply(userText, intent);
        finishReply(typing, local, htmlToPlain(local));
      });
  }

  if (chatForm) {
    chatForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!chatInput) return;
      var value = chatInput.value;
      chatInput.value = "";
      sendChatMessage(value, true);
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
