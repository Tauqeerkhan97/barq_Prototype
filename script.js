/* BARQ – booking demo + visitor tracking */
(function () {
  var $ = function (id) { return document.getElementById(id); };

  /* ========== SETTINGS ========== */
  // When your backend is ready, put its URL here (example: "https://api.barq.pk/visit").
  // Every visit is then sent there as JSON. Leave empty to keep data in this browser only.
  var ENDPOINT = "/api/visit"; // works when you run: node server.js

  /* ========== BOOKING DEMO ========== */
  var svc = "Ride";
  var fare = $("fare"), offers = $("offers"), st = $("status"), go = $("go"), timers = [];
  var basePrice = { Ride: 400, Bike: 200, Rickshaw: 300, Sharing: 250 };
  var drivers = [
    ["Ahmed R.", "Suzuki Cultus", "4.9", 3],
    ["Bilal K.", "Toyota Yaris", "4.8", 5],
    ["Sana M.", "Honda City", "5.0", 6],
    ["Usman T.", "Suzuki Alto", "4.7", 2]
  ];
  var delta = [0, 30, -10, 50];

  function clearOffers() {
    timers.forEach(clearTimeout);
    timers = [];
    offers.innerHTML = "";
  }

  document.querySelectorAll(".tabs button").forEach(function (b) {
    b.onclick = function () {
      document.querySelectorAll(".tabs button").forEach(function (x) {
        x.setAttribute("aria-pressed", x === b);
      });
      svc = b.dataset.s;
      fare.value = basePrice[svc];
      $("seatbox").hidden = svc !== "Sharing";
      $("farelbl").textContent = svc === "Sharing" ? "Your fare per seat (PKR)" : "Your fare (PKR)";
      clearOffers();
      st.textContent = "";
      go.disabled = false;
      track("tab_" + svc);
    };
  });

  $("minus").onclick = function () { fare.value = Math.max(30, (+fare.value || 0) - 10); };
  $("plus").onclick = function () { fare.value = (+fare.value || 0) + 10; };

  go.onclick = function () {
    var f = +fare.value;
    clearOffers();
    if (!$("from").value.trim() || !$("to").value.trim()) { st.textContent = "Enter pickup and destination."; return; }
    if (!f || f < 30) { st.textContent = "Enter a fare of at least Rs 30."; return; }
    st.textContent = "Sending your request to nearby drivers...";
    go.disabled = true;
    track("search_" + svc);

    drivers.forEach(function (d, i) {
      timers.push(setTimeout(function () {
        var price = Math.max(30, Math.round((f + delta[i]) / 10) * 10);
        var el = document.createElement("div"); el.className = "offer";
        var av = document.createElement("div"); av.className = "av"; av.textContent = d[0][0];
        var who = document.createElement("div"); who.className = "who";
        var name = document.createElement("strong"); name.textContent = d[0];
        var info = document.createElement("span"); info.textContent = d[1] + " · ★ " + d[2] + " · " + d[3] + " min away";
        who.append(name, info);
        var pr = document.createElement("b"); pr.textContent = "Rs " + price;
        var bt = document.createElement("button"); bt.className = "btn"; bt.type = "button"; bt.textContent = "Accept";
        bt.onclick = function () {
          clearOffers();
          var dn = document.createElement("div"); dn.className = "done";
          dn.textContent = d[0] + " is on the way, " + d[3] + " min. Fare: Rs " + price + ".";
          offers.append(dn);
          st.textContent = "";
          go.disabled = false;
          track("accept_" + svc);
        };
        el.append(av, who, pr, bt);
        offers.append(el);
        st.textContent = offers.children.length + " offer(s) received. Pick a driver.";
        if (i === drivers.length - 1) go.disabled = false;
      }, 900 + i * 1100));
    });
  };

  $("apply").onclick = function (e) {
    e.preventDefault();
    this.textContent = "Thanks! We will contact you soon.";
    track("driver_apply");
  };

  /* ========== VISITOR TRACKING ========== */
  var KEY = "barq_visits";
  var sid = Math.random().toString(36).slice(2, 10);
  var vid;
  try {
    vid = localStorage.getItem("barq_vid");
    if (!vid) { vid = Math.random().toString(36).slice(2, 12); localStorage.setItem("barq_vid", vid); }
  } catch (e) { vid = sid; }

  var start = Date.now(), secs = 0, tick = Date.now();
  var seen = { home: 1 }, events = {};
  var ref = "Direct";
  try { if (document.referrer) ref = new URL(document.referrer).hostname || "Link"; } catch (e) { ref = "Link"; }
  var device = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Mobile" : "Desktop";

  function record() {
    return {
      sid: sid, vid: vid, start: start, last: Date.now(), secs: Math.round(secs),
      dev: device, ref: ref,
      sec: Object.keys(seen).join(", "), ev: Object.keys(events).join(", ")
    };
  }

  function save() {
    var r = record();
    try {
      var all = JSON.parse(localStorage.getItem(KEY) || "{}");
      all[sid] = r;
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch (e) {}
    if (ENDPOINT && navigator.sendBeacon) {
      try { navigator.sendBeacon(ENDPOINT, JSON.stringify(r)); } catch (e) {}
    }
  }

  function track(name) { events[name] = 1; save(); }

  function addTime() {
    var n = Date.now();
    if (document.visibilityState === "visible") secs += (n - tick) / 1000;
    tick = n;
  }

  setInterval(function () { addTime(); save(); }, 10000);
  document.addEventListener("visibilitychange", function () { addTime(); save(); });
  window.addEventListener("pagehide", function () { addTime(); save(); });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var s = e.target.dataset.sec;
        if (e.isIntersecting && !seen[s]) { seen[s] = 1; save(); }
      });
    }, { threshold: 0.4 });
    document.querySelectorAll("[data-sec]").forEach(function (s) { io.observe(s); });
  }
  save();

  /* ========== ADMIN VIEW (open index.html#admin) ========== */
  function fmt(s) { s = Math.round(s); return s < 60 ? s + "s" : Math.floor(s / 60) + "m " + (s % 60) + "s"; }

  function showAdmin() {
    if (location.hash !== "#admin") return;
    $("admin").classList.add("on");
    $("anote").textContent = ENDPOINT
      ? "Showing visits from this browser only. Full data is on your server."
      : "Showing visits from this browser only. Open /admin.html for all visitors.";
    var all = {};
    try { all = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
    var v = Object.keys(all).map(function (k) { return all[k]; }).sort(function (a, b) { return b.start - a.start; });
    var now = Date.now(), uniq = {}, total = 0, online = 0;
    v.forEach(function (x) { uniq[x.vid] = 1; total += x.secs || 0; if (now - x.last < 25000) online++; });
    $("k-now").textContent = online;
    $("k-vis").textContent = v.length;
    $("k-uni").textContent = Object.keys(uniq).length;
    $("k-avg").textContent = fmt(v.length ? total / v.length : 0);
    var tb = $("rows"); tb.textContent = "";
    v.slice(0, 50).forEach(function (x) {
      var tr = document.createElement("tr");
      [new Date(x.start).toLocaleString(), fmt(x.secs || 0), x.dev, x.ref, (x.sec || "") + (x.ev ? " | actions: " + x.ev : "")]
        .forEach(function (t) { var td = document.createElement("td"); td.textContent = t; tr.append(td); });
      tb.append(tr);
    });
  }
  showAdmin();
  window.addEventListener("hashchange", showAdmin);
})();
