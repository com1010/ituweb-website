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
    var el = document.createElement("div");
    el.className = "chat-msg " + (who === "user" ? "user" : "bot");
    el.innerHTML = text;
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
    if (!text || !text.trim()) return;
    if (isUser) addMsg(escapeHTML(text.trim()), "user");
    var typing = document.createElement("div");
    typing.className = "chat-msg bot";
    typing.innerHTML = "<i>Typing...</i>";
    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    setTimeout(function () {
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

  /* ---------- Demo auth forms (front-end only) ---------- */
  var loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = loginForm.querySelector("input[type=email]").value;
      showToast("Demo sign-in submitted for " + email + ". Connect a backend to enable real login.");
    });
  }
  var registerForm = document.getElementById("registerForm");
  if (registerForm) {
    registerForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = registerForm.querySelector("input[type=email]").value;
      showToast("Demo registration submitted for " + email + ". Connect a backend to enable real accounts.");
    });
  }
  var contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      contactForm.reset();
      showToast("Thank you. Your message has been received. We will reply within one business day.");
    });
  }

  /* ---------- Init ---------- */
  document.addEventListener("DOMContentLoaded", wrapCJK);
})();
