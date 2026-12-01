/* CicloNav – mappa e navigazione ciclabile */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('cn.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('cn.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- Mappe ---------- */
  var OSM_ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  var BASES = {
    ocm: { name: 'OpenCycleMap', desc: 'Thunderforest · piste e itinerari ciclabili', needsKey: true,
      url: 'https://{s}.tile.thunderforest.com/cycle/{z}/{x}/{y}{r}.png?apikey={key}',
      attr: 'Mappe © <a href="https://www.thunderforest.com">Thunderforest</a>, dati ' + OSM_ATTR, maxZoom: 22 },
    cyclosm: { name: 'CyclOSM', desc: 'Ciclabili, corsie, sterrati e sentieri molto dettagliati',
      url: 'https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
      attr: '<a href="https://www.cyclosm.org">CyclOSM</a> | dati ' + OSM_ATTR, maxZoom: 20 },
    outdoors: { name: 'Outdoors', desc: 'Thunderforest · sentieri e rilievo', needsKey: true,
      url: 'https://{s}.tile.thunderforest.com/outdoors/{z}/{x}/{y}{r}.png?apikey={key}',
      attr: 'Mappe © <a href="https://www.thunderforest.com">Thunderforest</a>, dati ' + OSM_ATTR, maxZoom: 22 },
    osm: { name: 'OpenStreetMap', desc: 'Mappa standard',
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attr: OSM_ATTR, maxZoom: 19, noSub: true }
  };
  var OVERLAYS = {
    ovCycle: 'https://tile.waymarkedtrails.org/cycling/{z}/{x}/{y}.png',
    ovMtb: 'https://tile.waymarkedtrails.org/mtb/{z}/{x}/{y}.png'
  };

  var start = store.get('view', { c: [45.698, 9.677], z: 13 }); // Bergamo come vista iniziale
  var map = L.map('map', { zoomControl: false, attributionControl: true }).setView(start.c, start.z);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);
  map.on('moveend', function () { var c = map.getCenter(); store.set('view', { c: [c.lat, c.lng], z: map.getZoom() }); });

  var baseLayer = null, overlayLayers = {};
  function tfKey() { return (store.get('tfKey', '') || '').trim(); }
  function setBase(id) {
    var b = BASES[id];
    if (!b || (b.needsKey && !tfKey())) id = 'cyclosm', b = BASES.cyclosm;
    if (baseLayer) map.removeLayer(baseLayer);
    baseLayer = L.tileLayer(b.url, {
      key: tfKey(), subdomains: b.noSub ? '' : 'abc', maxZoom: b.maxZoom, maxNativeZoom: Math.min(b.maxZoom, 19),
      attribution: b.attr, detectRetina: false, crossOrigin: true
    }).addTo(map);
    baseLayer.bringToBack();
    store.set('base', id);
    renderBaseList();
  }
  function setOverlay(id, on) {
    if (overlayLayers[id]) { map.removeLayer(overlayLayers[id]); delete overlayLayers[id]; }
    if (on) overlayLayers[id] = L.tileLayer(OVERLAYS[id], { maxZoom: 22, maxNativeZoom: 18, opacity: 0.75,
      attribution: '<a href="https://waymarkedtrails.org">Waymarked Trails</a>' }).addTo(map);
    store.set(id, on);
  }

  function renderBaseList() {
    var cur = store.get('base', 'ocm'), box = $('baseList');
    box.innerHTML = '';
    Object.keys(BASES).forEach(function (id) {
      var b = BASES[id], locked = b.needsKey && !tfKey();
      var el = document.createElement('div');
      el.className = 'base' + (cur === id && !locked ? ' on' : '');
      el.innerHTML = '<div><b>' + b.name + (locked ? ' 🔒' : '') + '</b><span class="muted tiny">' +
        (locked ? 'Inserisci la chiave Thunderforest qui sotto' : b.desc) + '</span></div>';
      el.onclick = function () { if (locked) { $('tfKey').focus(); toast('Serve la chiave gratuita Thunderforest'); return; } setBase(id); };
      box.appendChild(el);
    });
    renderLegend();
  }
  function renderLegend() {
    var id = store.get('base', 'ocm');
    if (BASES[id] && BASES[id].needsKey && !tfKey()) id = 'cyclosm';
    var rows = id === 'cyclosm' ? [
      ['#0d3fd1', 'solid', 'Pista ciclabile in sede propria'],
      ['#3b78ff', 'dashed', 'Corsia ciclabile su strada'],
      ['#8a5a2b', 'dashed', 'Sterrato / sentiero percorribile in bici'],
      ['#7c3aed', 'solid', 'Itinerario ciclabile segnalato']
    ] : id === 'ocm' ? [
      ['#3060d0', 'solid', 'Pista / percorso ciclabile'],
      ['#3060d0', 'dashed', 'Sentiero o sterrato ciclabile'],
      ['#c0392b', 'solid', 'Itinerario ciclabile (nazionale/regionale/locale)']
    ] : [['#999', 'solid', 'Attiva CyclOSM o OpenCycleMap per vedere le ciclabili evidenziate']];
    rows.push(['#1f8a4c', 'solid', 'Il tuo percorso']);
    $('legend').innerHTML = rows.map(function (r) {
      return '<div class="lg"><i style="border-top-color:' + r[0] + ';border-top-style:' + r[1] + '"></i>' + r[2] + '</div>';
    }).join('') + '<p class="muted tiny">I colori sono indicativi: ogni mappa ha la sua legenda ufficiale.</p>';
  }

  /* ---------- UI generica ---------- */
  var toastT;
  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add('hidden'); }, ms || 2800);
  }
  function speak(text) {
    if (!store.get('voice', true) || !text) return;
    try {
      if (window.Android && Android.speak) { Android.speak(text); return; }
      if (window.speechSynthesis) { var u = new SpeechSynthesisUtterance(text); u.lang = 'it-IT'; speechSynthesis.cancel(); speechSynthesis.speak(u); }
    } catch (e) {}
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- Posizione GPS ---------- */
  var me = { pos: null, acc: 0, heading: null, speed: 0, marker: null, circle: null, follow: false, watch: null };
  var meIcon = L.divIcon({ className: '', html: '<div class="me"><div class="cone hidden"></div></div>', iconSize: [22, 22], iconAnchor: [11, 11] });

  function startGps() {
    if (!navigator.geolocation) { toast('GPS non disponibile'); return; }
    if (me.watch !== null) navigator.geolocation.clearWatch(me.watch);
    me.watch = navigator.geolocation.watchPosition(onPos, function (err) {
      if (err.code === 1) toast('Consenti l\'accesso alla posizione per usare il GPS', 4000);
      else if (!me.pos) toast('In attesa del segnale GPS…');
    }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  }
  window.onLocPerm = startGps; // chiamata dal lato Android quando il permesso viene concesso

  function onPos(p) {
    var ll = [p.coords.latitude, p.coords.longitude], prev = me.pos;
    me.acc = p.coords.accuracy || 0;
    me.speed = p.coords.speed || 0;
    if (p.coords.heading !== null && !isNaN(p.coords.heading) && me.speed > 0.8) me.heading = p.coords.heading;
    else if (prev && Nav.dist(prev, ll) > 4) me.heading = Nav.bearing(prev, ll);
    me.pos = ll;
    if (!me.marker) {
      me.circle = L.circle(ll, { radius: me.acc, color: '#1a73e8', weight: 1, fillOpacity: 0.08, interactive: false }).addTo(map);
      me.marker = L.marker(ll, { icon: meIcon, zIndexOffset: 1000, interactive: false }).addTo(map);
    } else { me.marker.setLatLng(ll); me.circle.setLatLng(ll).setRadius(me.acc); }
    var el = me.marker.getElement();
    if (el) {
      var cone = el.querySelector('.cone');
      if (me.heading !== null) { cone.classList.remove('hidden'); cone.style.transform = 'rotate(' + me.heading + 'deg)'; }
      else cone.classList.add('hidden');
    }
    if (me.follow) map.setView(ll, Math.max(map.getZoom(), nav.active ? 17 : 15), { animate: true });
    if (pendingLocate) { pendingLocate = false; map.setView(ll, 16); }
    if (nav.active) navTick();
  }
  var pendingLocate = false;
  $('btnLocate').onclick = function () {
    if (!me.pos) { pendingLocate = true; startGps(); toast('Ricerca posizione…'); return; }
    me.follow = true;
    $('btnLocate').classList.add('on');
    map.setView(me.pos, Math.max(map.getZoom(), nav.active ? 17 : 16));
  };
  map.on('dragstart', function () { if (me.follow) { me.follow = false; $('btnLocate').classList.remove('on'); } });

  /* ---------- Ricerca indirizzi (Nominatim) ---------- */
  var searchT;
  function doSearch() {
    var q = $('q').value.trim();
    if (q.length < 3) { $('results').classList.add('hidden'); return; }
    var c = map.getCenter(), b = map.getBounds().pad(2);
    var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=it&q=' + encodeURIComponent(q) +
      '&viewbox=' + [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].join(',');
    fetch(url, { headers: { 'Accept': 'application/json' } }).then(function (r) { return r.json(); }).then(function (list) {
      var box = $('results'); box.innerHTML = '';
      if (!list.length) { box.innerHTML = '<div class="muted">Nessun risultato</div>'; }
      list.forEach(function (it) {
        var d = document.createElement('div');
        var parts = it.display_name.split(', ');
        d.innerHTML = '<b>' + esc(parts[0]) + '</b><span class="muted">' + esc(parts.slice(1, 4).join(', ')) + '</span>';
        d.onclick = function () {
          box.classList.add('hidden'); $('q').blur(); $('q').value = parts[0];
          setDest([+it.lat, +it.lon], parts[0]);
        };
        box.appendChild(d);
      });
      box.classList.remove('hidden');
    }).catch(function () { toast('Ricerca non disponibile: controlla la connessione'); });
    void c;
  }
  $('q').addEventListener('input', function () { clearTimeout(searchT); searchT = setTimeout(doSearch, 600); });
  $('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { clearTimeout(searchT); doSearch(); } });
  $('qbtn').onclick = doSearch;

  /* ---------- Percorso ---------- */
  var PROFILES = [
    { id: 'trekking', label: '🚲 Ciclabili' },
    { id: 'safety', label: '🛡️ Più sicuro' },
    { id: 'fastbike-lowtraffic', label: '🚴 Bici da strada' },
    { id: 'mtb-zossebart', label: '⛰️ MTB / sentieri' },
    { id: 'shortest', label: '📏 Più corto' }
  ];
  var route = { from: null, to: null, toName: '', line: null, casing: null, startM: null, destM: null, data: null };
  var profile = store.get('profile', 'trekking');

  function pinIcon(cls) { return L.divIcon({ className: '', html: '<div class="pin ' + cls + '"></div>', iconSize: [26, 26], iconAnchor: [4, 26] }); }

  function renderProfiles() {
    var box = $('profiles'); box.innerHTML = '';
    PROFILES.forEach(function (p) {
      var b = document.createElement('button');
      b.textContent = p.label; if (p.id === profile) b.className = 'on';
      b.onclick = function () { profile = p.id; store.set('profile', profile); renderProfiles(); computeRoute(); };
      box.appendChild(b);
    });
  }

  function setDest(ll, name) {
    route.to = ll; route.toName = name || 'Destinazione';
    if (!route.destM) {
      route.destM = L.marker(ll, { icon: pinIcon('dest'), draggable: true }).addTo(map);
      route.destM.on('dragend', function () { var p = route.destM.getLatLng(); route.to = [p.lat, p.lng]; route.toName = 'Punto sulla mappa'; computeRoute(); });
    } else route.destM.setLatLng(ll);
    computeRoute(true);
  }
  map.on('contextmenu', function (e) { setDest([e.latlng.lat, e.latlng.lng], 'Punto sulla mappa'); }); // pressione lunga

  function currentStart() {
    if (route.from) return route.from;
    if (me.pos) return me.pos;
    return null;
  }

  function computeRoute(fit) {
    var from = currentStart();
    if (!from) {
      // nessun GPS: partenza dal centro mappa, spostabile a mano
      var c = map.getCenter(); route.from = [c.lat, c.lng];
      toast('GPS non disponibile: trascina il segnaposto verde per scegliere la partenza', 4500);
      from = route.from;
    }
    if (route.from) {
      if (!route.startM) {
        route.startM = L.marker(route.from, { icon: pinIcon('start'), draggable: true }).addTo(map);
        route.startM.on('dragend', function () { var p = route.startM.getLatLng(); route.from = [p.lat, p.lng]; computeRoute(); });
      } else route.startM.setLatLng(route.from);
    }
    showSheet(true);
    $('routeTitle').textContent = route.toName;
    $('routeStats').textContent = 'Calcolo del percorso…';
    return fetchRoute(from, route.to, profile).then(function (r) {
      drawRoute(r, fit);
      return r;
    }).catch(function (e) {
      $('routeStats').textContent = 'Percorso non trovato. ' + (e && e.message ? e.message : '');
    });
  }

  function brouter(from, to, prof) {
    var url = 'https://brouter.de/brouter?lonlats=' + from[1].toFixed(6) + ',' + from[0].toFixed(6) + '|' +
      to[1].toFixed(6) + ',' + to[0].toFixed(6) + '&profile=' + prof + '&alternativeidx=0&format=geojson';
    return fetch(url).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { throw new Error(t.slice(0, 120)); });
      return r.json();
    }).then(function (g) {
      var f = g.features[0], pr = f.properties;
      return {
        coords: f.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }),
        length: +pr['track-length'], time: +pr['total-time'], ascend: +pr['filtered ascend'], engine: 'BRouter'
      };
    });
  }
  function osrm(from, to) {
    var url = 'https://routing.openstreetmap.de/routed-bike/route/v1/driving/' + from[1] + ',' + from[0] + ';' + to[1] + ',' + to[0] +
      '?overview=full&geometries=geojson';
    return fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.routes || !j.routes.length) throw new Error('nessun percorso');
      var rt = j.routes[0];
      return { coords: rt.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), length: rt.distance, time: rt.duration, ascend: NaN, engine: 'OSRM' };
    });
  }
  function fetchRoute(from, to, prof) {
    return brouter(from, to, prof)
      .catch(function () { return prof !== 'trekking' ? brouter(from, to, 'trekking') : Promise.reject(); })
      .catch(function () { return osrm(from, to); });
  }

  function drawRoute(r, fit) {
    route.data = r;
    if (route.line) { map.removeLayer(route.line); map.removeLayer(route.casing); }
    route.casing = L.polyline(r.coords, { color: '#0b4d2a', weight: 9, opacity: 0.55, interactive: false }).addTo(map);
    route.line = L.polyline(r.coords, { color: '#22c063', weight: 5, opacity: 0.95, interactive: false }).addTo(map);
    var s = Nav.fmtDist(r.length) + ' · ' + Nav.fmtTime(r.time || r.length / 4.5);
    if (!isNaN(r.ascend)) s += ' · ↗ ' + Math.round(r.ascend) + ' m';
    $('routeStats').textContent = s;
    if (fit) map.fitBounds(route.line.getBounds(), { paddingTopLeft: [30, 80], paddingBottomRight: [30, 260] });
    if (nav.active) { nav.tracker = new Nav.Tracker(r.coords); nav.lastSpoken = ''; }
  }

  function clearRoute() {
    stopNav();
    ['line', 'casing', 'startM', 'destM'].forEach(function (k) { if (route[k]) map.removeLayer(route[k]); route[k] = null; });
    route.from = route.to = route.data = null;
    showSheet(false);
  }
  $('btnClear').onclick = clearRoute;

  function showSheet(on) { $('sheet').classList.toggle('hidden', !on); document.body.classList.toggle('sheet-open', on); }

  /* ---------- Navigazione ---------- */
  var nav = { active: false, tracker: null, rerouting: false, lastReroute: 0 };

  $('btnStart').onclick = function () { nav.active ? stopNav() : startNav(); };

  function startNav() {
    if (!route.data) return;
    if (!me.pos) { startGps(); toast('Serve il GPS per la navigazione: attendi il segnale', 4000); return; }
    if (route.from) { // se la partenza era manuale, ricalcola dalla posizione attuale
      route.from = null; if (route.startM) { map.removeLayer(route.startM); route.startM = null; }
      computeRoute().then(function () { if (route.data) beginNav(); });
      return;
    }
    beginNav();
  }
  function beginNav() {
    nav.active = true;
    nav.tracker = new Nav.Tracker(route.data.coords);
    me.follow = true; $('btnLocate').classList.add('on');
    $('btnStart').textContent = '■ Termina navigazione'; $('btnStart').classList.add('stop');
    $('navpanel').classList.remove('hidden'); $('topbar').classList.add('hidden');
    $('profiles').classList.add('hidden'); $('navStats').classList.remove('hidden');
    map.setView(me.pos, 17);
    speak('Navigazione avviata');
    navTick();
  }
  function stopNav() {
    if (!nav.active) return;
    nav.active = false; nav.tracker = null;
    $('btnStart').textContent = '▶ Avvia navigazione'; $('btnStart').classList.remove('stop');
    $('navpanel').classList.add('hidden'); $('topbar').classList.remove('hidden');
    $('profiles').classList.remove('hidden'); $('navStats').classList.add('hidden');
  }

  function navTick() {
    if (!nav.active || !nav.tracker || !me.pos) return;
    var st = nav.tracker.update(me.pos);
    if (st.arrived) {
      $('navArrow').textContent = '🏁'; $('navDist').textContent = 'Arrivato!'; $('navInstr').textContent = route.toName;
      speak('Sei arrivato a destinazione');
      stopNav(); toast('Sei arrivato 🎉', 4000);
      return;
    }
    if (st.offRoute && !nav.rerouting && Date.now() - nav.lastReroute > 15000) {
      nav.rerouting = true; nav.lastReroute = Date.now();
      speak('Ricalcolo del percorso');
      $('navInstr').textContent = 'Ricalcolo del percorso…';
      fetchRoute(me.pos, route.to, profile).then(function (r) { drawRoute(r, false); })
        .catch(function () { toast('Impossibile ricalcolare: controlla la connessione'); })
        .then(function () { nav.rerouting = false; });
    }
    if (st.next) {
      $('navArrow').textContent = st.next.arrow;
      $('navDist').textContent = Nav.fmtDist(st.toNext);
      $('navInstr').textContent = st.offDist > 35 ? 'Torna sul percorso' : st.next.text;
    }
    var speed = me.speed > 1.5 ? me.speed : 4.5; // m/s (≈16 km/h di default)
    $('navStats').textContent = 'Mancano ' + Nav.fmtDist(st.remaining) + ' · circa ' + Nav.fmtTime(st.remaining / speed) +
      (me.speed > 0.5 ? ' · ' + Math.round(me.speed * 3.6) + ' km/h' : '');
    var phrase = nav.tracker.speech(st);
    if (phrase) speak(phrase);
  }

  /* ---------- Pannello mappe ---------- */
  $('btnLayers').onclick = function () { $('layers').classList.remove('hidden'); };
  $('layers').addEventListener('click', function (e) {
    if (e.target === $('layers') || e.target.hasAttribute('data-close')) $('layers').classList.add('hidden');
  });
  $('tfKey').value = tfKey();
  $('tfKey').addEventListener('change', function () {
    store.set('tfKey', $('tfKey').value.trim());
    setBase(tfKey() ? 'ocm' : 'cyclosm');
    toast(tfKey() ? 'Chiave salvata: OpenCycleMap attiva' : 'Chiave rimossa');
  });
  ['ovCycle', 'ovMtb'].forEach(function (id) {
    $(id).checked = store.get(id, false);
    if ($(id).checked) setOverlay(id, true);
    $(id).onchange = function () { setOverlay(id, $(id).checked); };
  });
  $('optVoice').checked = store.get('voice', true);
  $('optVoice').onchange = function () { store.set('voice', $('optVoice').checked); };

  /* ---------- Tasto indietro Android ---------- */
  window.onAndroidBack = function () {
    if (!$('layers').classList.contains('hidden')) { $('layers').classList.add('hidden'); return; }
    if (!$('results').classList.contains('hidden')) { $('results').classList.add('hidden'); return; }
    if (nav.active) { stopNav(); return; }
    if (route.to) { clearRoute(); return; }
    if (window.Android && Android.exit) Android.exit();
  };

  /* ---------- Avvio ---------- */
  setBase(store.get('base', 'ocm'));
  renderProfiles();
  startGps();
  if (!tfKey()) setTimeout(function () { toast('Mappa CyclOSM attiva. Per OpenCycleMap aggiungi la chiave in 🗺️', 4500); }, 1200);
})();
