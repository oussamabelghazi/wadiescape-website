// Wadi Escape: shared site behavior
document.addEventListener("DOMContentLoaded", function () {
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".main-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var isOpen = nav.classList.toggle("open");
      toggle.classList.toggle("open", isOpen);
      toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        nav.classList.remove("open");
        toggle.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Mark current page in nav (works with or without the .html extension)
  var norm = function (p) {
    return p.replace(/\/index(\.html)?$/, "/").replace(/\.html$/, "").replace(/(.)\/$/, "$1");
  };
  var currentPath = norm(location.pathname);
  document.querySelectorAll(".main-nav a").forEach(function (link) {
    if (link.closest(".lang-switch")) return;
    if (norm(link.pathname) === currentPath) {
      link.classList.add("active");
    }
  });

  // Pre-select package on the contact form when arriving via ?package=muscat-escape|coast-explorer|desert-mountains|ultimate-oman|custom
  var packageSelect = document.getElementById("package");
  var params = new URLSearchParams(location.search);
  if (packageSelect) {
    var wanted = params.get("package");
    if (wanted) {
      var match = Array.prototype.find.call(packageSelect.options, function (o) {
        return o.getAttribute("data-slug") === wanted.toLowerCase();
      });
      if (match) match.selected = true;
    }
  }

  // Pre-fill "What are you most excited about?" when arriving via ?interest=<tag> (Activities "Build Your Own")
  var excitedField = document.getElementById("excited");
  if (excitedField) {
    var interest = params.get("interest");
    if (interest && !excitedField.value) {
      excitedField.value = interest;
    }
  }
});

// Contact forms: submit via fetch, then go to the site's own thank-you page
(function () {
  document.querySelectorAll('form[data-redirect]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      var data = new FormData(form);
      var send = function (url, signal) {
        return fetch(url, { method: 'POST', headers: { Accept: 'application/json' }, body: data, signal: signal })
          .then(function (r) { return r.json(); })
          .then(function (d) { if (!d || !d.success) throw new Error('failed'); });
      };
      // Our own mail endpoint first (no spam filter in between), Web3Forms as a backup
      var direct = form.getAttribute('data-direct');
      var stop = window.AbortController ? new AbortController() : null;
      var timer = stop && setTimeout(function () { stop.abort(); }, 10000);
      (direct ? send(direct, stop ? stop.signal : undefined) : Promise.reject())
        .catch(function () { return send(form.action); })
        .then(function () { clearTimeout(timer); window.location.href = form.getAttribute('data-redirect'); })
        .catch(function () {
          if (btn) btn.disabled = false;
          window.alert(form.getAttribute('data-error'));
        });
    });
  });
})();

// Visual polish: header shrinks on scroll, sections fade in
document.addEventListener("DOMContentLoaded", function () {
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 24); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var targets = document.querySelectorAll(
    ".v2-it, .v2-guide, .v2-grid3 figure, .v2-stat, .v2-jr-item, .v2-why > div, .section-head, .pkg-card, .card, .activity-card, .guide-card, .testimonial-card, .why-item, .founder-card, .value-item, .gallery-grid > *, .faq-item"
  );
  if (!targets.length) return;
  document.documentElement.classList.add("js-reveal");
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  targets.forEach(function (el, i) {
    el.classList.add("reveal");
    el.style.transitionDelay = (i % 4) * 80 + "ms";
    io.observe(el);
  });
  // Safety net: never leave content hidden
  setTimeout(function () { targets.forEach(function (el) { el.classList.add("in"); }); }, 4000);
});

// Home hero: photo slideshow with caption and dots
(function () {
  var wrap = document.querySelector(".hero-slides");
  if (!wrap) return;
  var slides = wrap.querySelectorAll("img");
  var caption = document.querySelector(".hero-caption");
  var dots = document.querySelector(".hero-dots");
  if (slides.length < 2) return;
  var i = 0, timer;
  var show = function (n) {
    slides[i].classList.remove("is-active");
    if (dots) dots.children[i].classList.remove("is-active");
    i = (n + slides.length) % slides.length;
    var img = slides[i];
    if (img.loading === "lazy") img.loading = "eager";
    img.classList.add("is-active");
    if (dots) dots.children[i].classList.add("is-active");
    if (caption) caption.textContent = img.getAttribute("data-caption") || "";
  };
  if (dots) {
    slides.forEach(function (img, n) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", (img.getAttribute("data-caption") || "") + " (" + (n + 1) + "/" + slides.length + ")");
      if (n === 0) b.classList.add("is-active");
      b.addEventListener("click", function () { show(n); restart(); });
      dots.appendChild(b);
    });
  }
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var restart = function () { clearInterval(timer); if (!reduce) timer = setInterval(function () { show(i + 1); }, 6000); };
  // preload the second slide once the page is idle
  window.addEventListener("load", function () { if (slides[1]) slides[1].loading = "eager"; });
  restart();
})();

// ===== V2 home interactions =====
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Hero slideshow: autoplay, arrows, dots, swipe (works on phones too)
  var hero = document.querySelector(".v2-hero");
  if (hero) {
    var slides = hero.querySelectorAll(".v2-hero-slides img");
    var cap = hero.querySelector(".v2-hero-caption");
    var cur = hero.querySelector(".v2-hero-count .cur");
    var dotsWrap = document.createElement("div");
    dotsWrap.className = "v2-hero-dots";
    hero.appendChild(dotsWrap);
    var i = 0, timer;
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    // Slides 2+ wait for the first photo: their real sources sit in data-* attributes
    var prime = function (im) {
      if (!im || !im.hasAttribute("data-src")) return;
      var so = im.parentNode.querySelector("source[data-srcset]");
      if (so) { so.srcset = so.getAttribute("data-srcset"); so.removeAttribute("data-srcset"); }
      if (im.hasAttribute("data-srcset")) { im.srcset = im.getAttribute("data-srcset"); im.removeAttribute("data-srcset"); }
      im.src = im.getAttribute("data-src"); im.removeAttribute("data-src");
    };
    var show = function (n) {
      slides[i].classList.remove("is-active");
      if (dotsWrap.children[i]) dotsWrap.children[i].classList.remove("is-active");
      i = (n + slides.length) % slides.length;
      var im = slides[i];
      prime(im); prime(slides[(i + 1) % slides.length]);
      im.classList.add("is-active");
      if (dotsWrap.children[i]) dotsWrap.children[i].classList.add("is-active");
      if (cap) cap.textContent = im.getAttribute("data-caption") || "";
      if (cur) cur.textContent = pad(i + 1);
    };
    slides.forEach(function (im, n) {
      var d = document.createElement("button");
      d.type = "button";
      d.setAttribute("aria-label", (im.getAttribute("data-caption") || "") + " " + (n + 1) + "/" + slides.length);
      if (n === 0) d.classList.add("is-active");
      d.addEventListener("click", function () { show(n); restart(); });
      dotsWrap.appendChild(d);
    });
    var restart = function () {
      clearInterval(timer);
      timer = setInterval(function () { if (!document.hidden) show(i + 1); }, 5500);
    };
    var p = hero.querySelector(".v2-arrow.prev"), nx = hero.querySelector(".v2-arrow.next");
    if (p) p.addEventListener("click", function () { show(i - 1); restart(); });
    if (nx) nx.addEventListener("click", function () { show(i + 1); restart(); });
    // swipe
    var x0 = null, y0 = null;
    hero.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    hero.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { show(dx < 0 ? i + 1 : i - 1); restart(); }
      x0 = null;
    }, { passive: true });
    var primeAll = function () { slides.forEach(prime); };
    if (document.readyState === "complete") primeAll(); else window.addEventListener("load", primeAll);
    setTimeout(primeAll, 4000);
    restart();
  }
  // Destination panels: open on hover / focus (desktop)
  var panels = document.querySelectorAll(".v2-panel");
  var wide = window.matchMedia("(min-width: 901px)");
  panels.forEach(function (pn) {
    var open = function () {
      if (!wide.matches) return;
      panels.forEach(function (o) { o.classList.toggle("is-open", o === pn); });
    };
    pn.addEventListener("mouseenter", open);
    // Touch tablets: first tap opens the panel, second tap follows the link
    var wasOpen = true;
    pn.addEventListener("touchstart", function () { wasOpen = pn.classList.contains("is-open"); }, { passive: true });
    pn.addEventListener("click", function (e) {
      if (wide.matches && !wasOpen) { e.preventDefault(); open(); }
      wasOpen = true;
    });
    pn.addEventListener("focus", open);
  });
  // Testimonials: autoplay, dots and swipe
  var quotes = document.querySelectorAll(".v2-quote");
  var dots = document.querySelectorAll(".v2-dots button");
  if (quotes.length) {
    var q = 0, qt;
    var go = function (n) {
      quotes[q].classList.remove("is-active"); if (dots[q]) dots[q].classList.remove("is-active");
      q = (n + quotes.length) % quotes.length;
      quotes[q].classList.add("is-active"); if (dots[q]) dots[q].classList.add("is-active"); dots.forEach(function (d, i) { if (i === q) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
    };
    var qrestart = function () { clearInterval(qt); qt = setInterval(function () { if (!document.hidden) go(q + 1); }, 8000); };
    dots.forEach(function (d, n) { d.addEventListener("click", function () { go(n); qrestart(); }); });
    var qp = document.querySelector(".v2-qprev"), qn = document.querySelector(".v2-qnext");
    if (qp) qp.addEventListener("click", function () { go(q - 1); qrestart(); });
    if (qn) qn.addEventListener("click", function () { go(q + 1); qrestart(); });
    var box = document.querySelector(".v2-quotes");
    var sx = null, sy = null;
    if (box) {
      box.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
      box.addEventListener("touchend", function (e) {
        if (sx === null) return;
        var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { go(dx < 0 ? q + 1 : q - 1); qrestart(); }
        sx = null;
      }, { passive: true });
    }
    qrestart();
  }
})();

// WhatsApp chooser: the floating button opens two chats (FR/EN and EN/AR)
(function () {
  var btn = document.querySelector(".wa-float");
  var menu = document.getElementById("wa-menu");
  if (!btn || !menu) return;
  var label = btn.getAttribute("aria-label"), closeLabel = btn.getAttribute("data-close") || "Close";
  function setOpen(open) {
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.setAttribute("aria-label", open ? closeLabel : label);
    if (open) { var first = menu.querySelector("a"); if (first) first.focus({ preventScroll: true }); }
  }
  btn.addEventListener("click", function (e) { e.stopPropagation(); setOpen(menu.hidden); });
  document.querySelectorAll(".js-wa-open").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); setOpen(true); });
  });
  document.addEventListener("click", function (e) { if (!menu.hidden && !menu.contains(e.target)) setOpen(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { setOpen(false); btn.focus(); } });
  menu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { setOpen(false); }); });
})();
