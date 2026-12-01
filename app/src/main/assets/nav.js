/* Logica di navigazione: geometria, manovre, avanzamento. Nessuna dipendenza dal DOM. */
(function (root) {
  'use strict';
  var R = 6371008.8, D2R = Math.PI / 180;

  function dist(a, b) { // a,b = [lat,lon]
    var dLat = (b[0] - a[0]) * D2R, dLon = (b[1] - a[1]) * D2R;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a[0] * D2R) * Math.cos(b[0] * D2R) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  function bearing(a, b) {
    var y = Math.sin((b[1] - a[1]) * D2R) * Math.cos(b[0] * D2R);
    var x = Math.cos(a[0] * D2R) * Math.sin(b[0] * D2R) -
      Math.sin(a[0] * D2R) * Math.cos(b[0] * D2R) * Math.cos((b[1] - a[1]) * D2R);
    return (Math.atan2(y, x) / D2R + 360) % 360;
  }
  function angleDiff(a, b) { var d = (b - a + 540) % 360 - 180; return d; } // -180..180, + = destra

  /* Proiezione equirettangolare locale per distanza punto-segmento */
  function projectOnSegment(p, a, b) {
    var k = Math.cos(p[0] * D2R);
    var ax = a[1] * k, ay = a[0], bx = b[1] * k, by = b[0], px = p[1] * k, py = p[0];
    var dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    var t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
    t = Math.max(0, Math.min(1, t));
    var q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return { t: t, point: q, d: dist(p, q) };
  }

  function cumulative(coords) {
    var c = [0];
    for (var i = 1; i < coords.length; i++) c.push(c[i - 1] + dist(coords[i - 1], coords[i]));
    return c;
  }

  // punto a distanza s lungo il percorso
  function pointAt(coords, cum, s) {
    if (s <= 0) return coords[0];
    var n = coords.length - 1;
    if (s >= cum[n]) return coords[n];
    var lo = 0, hi = n;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    var seg = cum[hi] - cum[lo], t = seg ? (s - cum[lo]) / seg : 0;
    return [coords[lo][0] + (coords[hi][0] - coords[lo][0]) * t, coords[lo][1] + (coords[hi][1] - coords[lo][1]) * t];
  }

  /* Ricava le manovre dalla geometria del percorso */
  function buildManeuvers(coords, cum) {
    var total = cum[cum.length - 1], LOOK = 18, cand = [];
    for (var i = 1; i < coords.length - 1; i++) {
      var s = cum[i];
      if (s < 10 || total - s < 10) continue;
      var bIn = bearing(pointAt(coords, cum, s - LOOK), coords[i]);
      var bOut = bearing(coords[i], pointAt(coords, cum, s + LOOK));
      var a = angleDiff(bIn, bOut);
      if (Math.abs(a) >= 28) cand.push({ i: i, s: s, angle: a });
    }
    // tieni solo il massimo locale entro 25 m
    var out = [];
    cand.forEach(function (c) {
      var last = out[out.length - 1];
      if (last && c.s - last.s < 25 && sign(c.angle) === sign(last.angle)) {
        if (Math.abs(c.angle) > Math.abs(last.angle)) out[out.length - 1] = c;
      } else out.push(c);
    });
    var res = out.map(function (m) {
      var t = turnType(m.angle);
      return { s: m.s, at: coords[m.i], angle: m.angle, type: t.type, arrow: t.arrow, text: t.text };
    });
    res.push({ s: total, at: coords[coords.length - 1], angle: 0, type: 'arrive', arrow: '🏁', text: 'Arrivo a destinazione' });
    return res;
  }
  function sign(x) { return x < 0 ? -1 : 1; }
  function turnType(a) {
    var side = a > 0 ? 'destra' : 'sinistra', abs = Math.abs(a);
    if (abs < 55) return { type: 'slight', arrow: a > 0 ? '↗' : '↖', text: 'Tieni la ' + side };
    if (abs < 125) return { type: 'turn', arrow: a > 0 ? '→' : '←', text: 'Svolta a ' + side };
    if (abs < 165) return { type: 'sharp', arrow: a > 0 ? '↘' : '↙', text: 'Svolta stretta a ' + side };
    return { type: 'uturn', arrow: '↶', text: 'Inversione a U' };
  }

  /* Stato di avanzamento lungo il percorso */
  function Tracker(coords) {
    this.coords = coords;
    this.cum = cumulative(coords);
    this.total = this.cum[this.cum.length - 1];
    this.maneuvers = buildManeuvers(coords, this.cum);
    this.idx = 0;            // indice del segmento corrente
    this.along = 0;          // metri percorsi
    this.offSince = null;
    this.announced = {};     // chiavi delle frasi già pronunciate
  }
  Tracker.prototype.update = function (p, now) {
    var c = this.coords, best = null, bestI = this.idx;
    // cerca prima vicino all'ultima posizione, poi su tutto il percorso
    var from = Math.max(0, this.idx - 5), to = Math.min(c.length - 2, this.idx + 60);
    var scan = function (a, b) {
      for (var i = a; i <= b; i++) {
        var r = projectOnSegment(p, c[i], c[i + 1]);
        if (!best || r.d < best.d) { best = r; bestI = i; }
      }
    };
    scan(from, to);
    if (best.d > 40) scan(0, c.length - 2);
    this.idx = bestI;
    this.along = this.cum[bestI] + (this.cum[bestI + 1] - this.cum[bestI]) * best.t;
    this.offDist = best.d;
    if (now == null) now = Date.now();
    if (best.d > 35) { if (this.offSince === null) this.offSince = now; } else this.offSince = null;
    var next = null;
    for (var k = 0; k < this.maneuvers.length; k++) {
      if (this.maneuvers[k].s > this.along + 3) { next = this.maneuvers[k]; next.k = k; break; }
    }
    return {
      along: this.along,
      remaining: Math.max(0, this.total - this.along),
      offRoute: this.offSince !== null && now - this.offSince > 8000,
      offDist: best.d,
      next: next,
      toNext: next ? next.s - this.along : 0,
      snapped: best.point,
      arrived: this.total - this.along < 20 && best.d < 30
    };
  };
  /* Restituisce la frase da pronunciare (una sola volta per soglia) */
  Tracker.prototype.speech = function (st) {
    if (!st.next) return null;
    var m = st.next, d = st.toNext, key;
    if (m.type === 'arrive') {
      if (d < 25) { key = 'arr'; if (!this.announced[key]) { this.announced[key] = 1; return 'Sei arrivato a destinazione'; } }
      return null;
    }
    if (d <= 30) key = m.k + ':now';
    else if (d <= 160 && d >= 90) key = m.k + ':pre';
    else return null;
    if (this.announced[key]) return null;
    this.announced[key] = 1;
    if (key.slice(-3) === 'now') { this.announced[m.k + ':pre'] = 1; return m.text; }
    return 'Tra ' + roundDist(d) + ', ' + m.text.charAt(0).toLowerCase() + m.text.slice(1);
  };

  function roundDist(m) {
    if (m >= 1000) return (Math.round(m / 100) / 10).toString().replace('.', ',') + ' chilometri';
    return (Math.round(m / 10) * 10) + ' metri';
  }
  function fmtDist(m) {
    if (m >= 1000) return (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace('.', ',') + ' km';
    return (Math.round(m / 10) * 10) + ' m';
  }
  function fmtTime(sec) {
    sec = Math.round(sec / 60);
    if (sec < 60) return sec + ' min';
    return Math.floor(sec / 60) + ' h ' + (sec % 60 ? (sec % 60) + ' min' : '');
  }

  root.Nav = { dist: dist, bearing: bearing, angleDiff: angleDiff, cumulative: cumulative,
    buildManeuvers: buildManeuvers, Tracker: Tracker, fmtDist: fmtDist, fmtTime: fmtTime, roundDist: roundDist };
})(typeof window !== 'undefined' ? window : globalThis);
