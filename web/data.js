/*
 * What the home screen shows, kept in localStorage so it opens with numbers:
 *  - the picks: what's trending this week and recent releases, only from the streaming apps on this TV (TMDB, with
 *    the person's own free key from config.properties), 3 per hour (up to 6 in Home Settings);
 *  - weather, sunrise and sunset (Open-Meteo, every 30 min) and optional crypto prices (Binance, every 5 min).
 * Settings changed on the TV (Prefs) win over config.properties, as on Android. Built without a city (--generic), the
 * TV's time zone gives the city, and its country the currency and the region (zones.js).
 */
var CONFIG = window.CONFIG || {};

/**
 * Weekday and month names for formatDate on TVs without Intl (strings.js), here where translate.py finds them.
 * "months" is the form next to a day ("28 октября"), as the catalogues' patterns use it.
 */
I18N.dateNames = function (kind) {
  if (kind === 'months') {
    return [tr('monthday|January'), tr('monthday|February'), tr('monthday|March'), tr('monthday|April'),
      tr('monthday|May'), tr('monthday|June'), tr('monthday|July'), tr('monthday|August'), tr('monthday|September'),
      tr('monthday|October'), tr('monthday|November'), tr('monthday|December')];
  }
  if (kind === 'shortMonths') {
    return [tr('month|Jan'), tr('month|Feb'), tr('month|Mar'), tr('month|Apr'), tr('month|May'), tr('month|Jun'),
      tr('month|Jul'), tr('month|Aug'), tr('month|Sep'), tr('month|Oct'), tr('month|Nov'), tr('month|Dec')];
  }
  if (kind === 'weekdays') {
    return [tr('weekday|Sunday'), tr('weekday|Monday'), tr('weekday|Tuesday'), tr('weekday|Wednesday'),
      tr('weekday|Thursday'), tr('weekday|Friday'), tr('weekday|Saturday')];
  }
  return [tr('weekday|Sun'), tr('weekday|Mon'), tr('weekday|Tue'), tr('weekday|Wed'), tr('weekday|Thu'),
    tr('weekday|Fri'), tr('weekday|Sat')];
};

var Place = (function () {
  'use strict';
  var EURO = /^(AT|BE|BG|CY|DE|EE|ES|FI|FR|GR|HR|IE|IT|LT|LU|LV|MT|NL|PT|SI|SK)$/;

  /** A time zone's main city: {country, lat, lon, name}, or null. */
  function zone(name) {
    var all = window.ZONES || {}, v = all[name], hops = 0;
    while (v && v.charAt(0) === '=' && hops++ < 3) { name = v.slice(1); v = all[name]; }
    if (!v) return null;
    var p = v.split(',');
    return {country: p[0], lat: p[1], lon: p[2], name: p[3] || name.slice(name.lastIndexOf('/') + 1).replace(/_/g, ' ')};
  }

  var tz = zone(TV.zone()), set = CONFIG.latitude !== '' && CONFIG.latitude !== undefined;
  var country = (CONFIG.tmdbRegion || (tz ? tz.country : '') || 'US').toUpperCase();
  return {
    lat: set ? CONFIG.latitude : tz ? tz.lat : '40.7128',
    lon: set ? CONFIG.longitude : tz ? tz.lon : '-74.0060',
    city: CONFIG.city || (!set && tz ? tz.name : ''),
    country: country,
    currency: (CONFIG.currency || (country === 'BR' ? 'BRL' : EURO.test(country) ? 'EUR' : 'USD')).toUpperCase(),
    /** Fahrenheit for TVs in the US (by their time zone, or their language when it doesn't tell). */
    fahrenheit: tz ? tz.country === 'US' : /-US$/i.test(navigator.language || '')
  };
})();

var Prefs = (function () {
  'use strict';
  var KEY = 'fmtv.prefs';
  var v = {};
  try { v = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function pick(name, fallback) { return v[name] === undefined ? fallback : v[name]; }
  return {
    version: 0,
    language: function () { return pick('language', CONFIG.language || 'auto'); },
    temperature: function () { return pick('temperature', CONFIG.temperature || 'auto'); },
    theme: function () { return pick('theme', CONFIG.theme || 'auto'); },
    weather: function () { return pick('weather', true); },
    /** OK on the screensaver opens the title it shows, in its app; any other key only closes it (off by default). */
    saverWatch: function () { return pick('saverWatch', false) === true; },
    /** Wi-Fi or Ethernet beside the title (off by default). */
    statusIcons: function () { return pick('statusIcons', false) === true; },
    /** Your Immich server's API key: typed on the TV and kept here, never in the package. */
    immichKey: function () { return String(pick('immichKey', '')).trim(); },
    /** With an Immich server: 'default' (the picks' photos), 'immich' (all of it) or 'album' (photoAlbum, photoAlbumName). */
    photoSource: function () { var v = pick('photoSource', 'immich'); return v === 'default' || v === 'album' ? v : 'immich'; },
    photoAlbum: function () { return String(pick('photoAlbum', '')); },
    photoAlbumName: function () { return String(pick('photoAlbumName', '')); },
    /** What the screensaver shows: 'photos' (the picks' photos, as it always has) or 'clock' (a clock and the weather). */
    saver: function () { return pick('saver', 'photos') === 'clock' ? 'clock' : 'photos'; },
    /** Dimming over the picture, for a dark room: 'off', 'low', 'medium', 'high' or 'auto' (medium at night). */
    dim: function () { return pick('dim', 'off'); },
    /** The weather card's forecast: 'hours' (the next 6 hours) or 'days' (the next 5 days). */
    forecast: function () { return pick('forecast', 'hours') === 'days' ? 'days' : 'hours'; },
    quotes: function () { return pick('quotes', CONFIG.showCrypto !== false); },
    /** The Explore/Movies/Shows picks and their photos. Off leaves the home screen with the shelf and the panels only. */
    picks: function () { return pick('picks', true); },
    /** 'dock': the picks above the shelf of apps. 'list': the apps as a vertical list, the time on the right. */
    layout: function () { return pick('layout', 'dock') === 'list' ? 'list' : 'dock'; },
    /** 'glass': the focused app sits on a lit plate. 'type': it grows and the others fade, with no plate. */
    focus: function () { return pick('focus', 'glass') === 'type' ? 'type' : 'glass'; },
    /** 'photo': the first pick's photo behind the home screen. 'light'/'dark': a plain surface. */
    background: function () {
      var b = pick('background', 'photo');
      return b === 'light' || b === 'dark' ? b : 'photo';
    },
    /** The wallpaper behind the home screen (the Photo background): one of window.WALLPAPERS' ids. */
    wallpaper: function () {
      var id = pick('wallpaper', ''), list = window.WALLPAPERS || [];
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return id;
      return list.length ? list[0].id : '';
    },
    /** When the wallpaper last changed, for the rotation below: ms since 1970, or 0 before it was ever set. */
    wallpaperAt: function () { return pick('wallpaperAt', 0); },
    /** 'off': the wallpaper stays. 'open': the next one each time Home opens. The others: the next one every so often. */
    rotation: function () {
      var r = pick('rotation', 'off');
      return r === 'open' || r === 'five' || r === 'quarter' || r === 'hourly' || r === 'daily' ? r : 'off';
    },
    /** What the shelf's apps show: 'icons', 'both' (icon and name) or 'text' (the name only). */
    apps: function () {
      var a = pick('apps', 'icons');
      return a === 'both' || a === 'text' ? a : 'icons';
    },
    /** What the round Live TV/HDMI/Settings buttons show: 'icons', 'both' or 'text'. */
    controls: function () {
      var c = pick('controls', 'icons');
      return c === 'both' || c === 'text' ? c : 'icons';
    },
    /** The finish of the focused plate over a wallpaper: 'soft', 'frost' or 'tint' (clear). */
    material: function () {
      var m = pick('material', 'soft');
      return m === 'frost' || m === 'tint' ? m : 'soft';
    },
    /** The home screen's typeface (the clock, app names and buttons): 'inter', 'manrope', 'geist' or 'newsreader' (a serif). */
    clockFont: function () {
      var f = pick('clockFont', 'inter');
      return f === 'manrope' || f === 'geist' || f === 'newsreader' ? f : 'inter';
    },
    coin: function (i) { var c = pick('coins', null); return c ? c[i] !== false : true; },
    /** Picks per tab: 3 (as it was) up to 6. */
    cards: function () { var n = pick('cards', 3); return n < 3 ? 3 : n > 6 ? 6 : n; },
    /** Cartoons and anime out of the picks (Home Settings), or config.properties' hide_animation. */
    hideAnimation: function () { return pick('hideAnimation', CONFIG.hideAnimation === true) === true; },
    shelf: function () { return pick('shelf', null); },
    /** The shelf_apps of the build that last set the shelf, so a new one wins once over the TV's choice. */
    shelfConfig: function () { return pick('shelfConfig', ''); },
    /** The weather's city, picked on the TV (Home Settings → City), or config.properties' (or the time zone's). */
    city: function () { return pick('city', Place.city); },
    latitude: function () { return pick('latitude', Place.lat); },
    longitude: function () { return pick('longitude', Place.lon); },
    /** The TMDB key typed on the TV (Home Settings → TMDB key), or config.properties' ('' for none). */
    tmdbKey: function () { return String(pick('tmdbKey', CONFIG.tmdbKey || '')).trim(); },
    /** True when the key in use was typed on the TV (Remove takes it back to config.properties'). */
    tmdbKeyOnTV: function () { return v.tmdbKey !== undefined; },
    setCity: function (name, lat, lon) { v.city = name; v.latitude = lat; v.longitude = lon; save(); this.version++; },
    /** Streaming services (keys like "netflix") whose titles are left out of the picks: hide_services until switched on the TV. */
    serviceOff: function (key) {
      if (this.byName(key)) return pick('servicesOn', []).indexOf(key) < 0;
      return pick('servicesOff', CONFIG.hideServices || []).indexOf(key) >= 0;
    },
    setServiceOff: function (key, off) {
      var name = this.byName(key) ? 'servicesOn' : 'servicesOff';
      var list = pick(name, name === 'servicesOff' ? CONFIG.hideServices || [] : []).filter(function (k) { return k !== key; });
      if (this.byName(key) ? !off : off) list.push(key);
      this.set(name, list);
    },
    /** A service found by its app's name is keyed 'app:<id>', and is off until switched on. */
    byName: function (key) { return String(key).indexOf('app:') === 0; },
    openPicks: function () { return pick('openPicks', CONFIG.openPicksIn === 'nuvio' ? 'nuvio' : 'apps'); },
    /** The input the first top button opens, picked on the TV (Home Settings > Live TV button): 'live' (Live TV)
     * or 'hdmi1'..'hdmi4'. */
    boxInput: function () {
      var k = String(pick('boxInput', 'live')).toLowerCase();
      return /^hdmi[1-4]$/.test(k) ? k : 'live';
    },
    /** The Live TV tile in the drawer's inputs, on until turned off on a TV with no antenna; the first top button
     * still opens it. Home Settings > Inputs carries the choice over: this says it only until that's used. */
    liveInput: function () { return pick('liveInput', true) !== false; },
    /** The drawer's inputs in the person's order (Home Settings > Inputs): the shown ones' keys, an input the TV
     * no longer lists keeping its place. Null until the editor is used: the TV's own order then. */
    inputsOrder: function () { var a = pick('inputsOrder', null); return a instanceof Array ? a : null; },
    /** The inputs hidden in Home Settings > Inputs; until that's used, the Live TV switch above is this list. */
    inputsHidden: function () {
      var a = pick('inputsHidden', null);
      return a instanceof Array ? a : (this.liveInput() ? [] : ['live']);
    },
    /** Samsung: Home pressed in an app opened from here brings Free My TV back (a build with samsung_home_button, until
     * turned off on the TV; otherwise Smart Hub's Home). */
    homeReturns: function () { return pick('homeReturns', CONFIG.homeButton === true) === true; },
    /** Home Settings > Clock: '24' or '12', or 'auto' for the language's own; config.properties' clock_format until
     * it's picked on the TV. */
    clockFormat: function () {
      var c = String(pick('clockFormat', CONFIG.clockFormat));
      return c === '24' || c === '12' ? c : 'auto';
    },
    set: function (name, value) { v[name] = value; save(); this.version++; },
    setCoin: function (i, on) {
      var c = (pick('coins', null) || [true, true, true, true]).slice();
      c[i] = on;
      this.set('coins', c);
    }
  };
})();

var Data = (function () {
  'use strict';

  function store(key, value) { try { localStorage.setItem('fmtv.' + key, JSON.stringify(value)); } catch (e) {} }
  function stored(key) { try { return JSON.parse(localStorage.getItem('fmtv.' + key)); } catch (e) { return null; } }

  /** GET a JSON document; done(error, json). */
  function get(url, headers, done) {
    var x = new XMLHttpRequest();
    var over = false;
    x.open('GET', url, true);
    x.timeout = 10000;
    for (var h in headers) if (headers.hasOwnProperty(h)) x.setRequestHeader(h, headers[h]);
    x.onreadystatechange = function () {
      if (x.readyState !== 4 || over) return;
      over = true;
      if (x.status !== 200) { done(new Error(x.status === 401 ? 'TMDB rejected the key' : 'HTTP ' + x.status)); return; }
      var json;
      try { json = JSON.parse(x.responseText); } catch (e) { done(e); return; }
      done(null, json);
    };
    x.ontimeout = x.onerror = function () { if (!over) { over = true; done(new Error('no connection')); } };
    x.send();
  }

  /** Any request: done(status, text), with status 0 when there was no answer. */
  function send(method, url, headers, body, done) {
    var x = new XMLHttpRequest();
    var over = false;
    x.open(method, url, true);
    x.timeout = 20000;
    for (var h in headers) if (headers.hasOwnProperty(h)) x.setRequestHeader(h, headers[h]);
    x.onreadystatechange = function () {
      if (x.readyState !== 4 || over) return;
      over = true;
      done(x.status, x.responseText);
    };
    x.ontimeout = x.onerror = function () { if (!over) { over = true; done(0, ''); } };
    x.send(body === null ? null : JSON.stringify(body));
  }

  function parse(text) { try { return JSON.parse(text); } catch (e) { return null; } }

  /**
   * Open-Meteo, over plain http where https fails: its certificate chains to Let's Encrypt's ISRG root, which 2015 and
   * 2016 TVs (Tizen 2.3 and 2.4) don't trust. Only the city's coordinates and the forecast go in the clear. Each call
   * tries https first, so a newer TV whose request once timed out doesn't stay on http.
   */
  function getMeteo(path, done) {
    get('https://' + path, {}, function (err, body) {
      // A certificate the TV doesn't trust ends as a network error: status 0, or onerror.
      if (err && /^(no connection|HTTP 0)$/.test(err.message)) {
        get('http://' + path, {}, done);
        return;
      }
      done(err, body);
    });
  }

  var listeners = [];
  function changed() { for (var i = 0; i < listeners.length; i++) listeners[i](); }

  // MARK: - Weather

  function place() { return Prefs.latitude() + ',' + Prefs.longitude(); }
  // Both forecasts in one answer, the next 48 hours and today plus 5 days: Home Settings → Forecast switches without
  // asking again, and offline too. 14 steps of 15 minutes tell the card whether rain comes in the next two hours, even
  // from a forecast 30 minutes old (where the time zone is off by half an hour, they start up to 45 minutes back).
  var QUERY = '&current=temperature_2m,weather_code,is_day'
      + '&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,weather_code,uv_index_max'
      + '&minutely_15=precipitation,precipitation_probability&forecast_minutely_15=14'
      + '&hourly=temperature_2m,weather_code,is_day&timezone=auto&forecast_days=6&forecast_hours=48';
  var weather = null, weatherAt = 0, fetchingWeather = false;
  (function () {
    var w = stored('weather');
    // Fetched with another query (an older version): shown, and fetched again now.
    if (w && w.place === place()) { weather = parseWeather(w.body); weatherAt = w.query === QUERY ? w.at : 0; }
  })();

  /** "2026-10-20T18:31" at the location (Open-Meteo's local time) → epoch ms. */
  function localTime(iso, offsetSeconds) {
    var m = /^(\d+)-(\d+)-(\d+)T(\d+):(\d+)/.exec(iso || '');
    if (!m) return 0;
    return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) - offsetSeconds * 1000;
  }

  function parseWeather(o) {
    if (!o || !o.current) return null;
    var off = o.utc_offset_seconds || 0, dl = o.daily, now = Date.now();
    var w = {
      temp: o.current.temperature_2m, code: o.current.weather_code, isDay: o.current.is_day !== 0,
      max: dl.temperature_2m_max[0], min: dl.temperature_2m_min[0],
      uv: dl.uv_index_max ? dl.uv_index_max[0] : null,
      sunrise: localTime(dl.sunrise[0], off), sunset: localTime(dl.sunset[0], off), hours: [], days: []
    };
    // The 15-minute steps, [start, rain]: a step counts as rain from a 50% chance or 0.2 mm of it. rainIn reads them at
    // the moment the card is drawn, not when the forecast came.
    var mr = o.minutely_15;
    if (mr && mr.time) {
      w.steps = [];
      for (var k = 0; k < mr.time.length; k++) {
        var pr = mr.precipitation_probability ? mr.precipitation_probability[k] || 0 : 0;
        var mm = mr.precipitation ? mr.precipitation[k] || 0 : 0;
        w.steps.push([localTime(mr.time[k], off), pr >= 50 || mm >= 0.2]);
      }
    }
    var hr = o.hourly;
    for (var i = 0; hr && i < hr.time.length && w.hours.length < 6; i++) {
      var at = localTime(hr.time[i], off);
      if (at <= now) continue;
      w.hours.push({at: at, temp: hr.temperature_2m[i], code: hr.weather_code[i], day: !hr.is_day || hr.is_day[i] !== 0});
    }
    // The next 5 days, from tomorrow (none in a forecast cached before the days). Only days that haven't started at
    // the city: today, and past days in a forecast cached offline, are left out.
    for (var j = 0; dl.weather_code && j < dl.time.length && w.days.length < 5; j++) {
      if (localTime(dl.time[j] + 'T12:00', off) - 12 * 3600000 <= now) continue;
      var p = dl.time[j].split('-');   // named by its noon on the TV's clock, right even with the city far away
      w.days.push({at: new Date(+p[0], p[1] - 1, +p[2], 12).getTime(), max: dl.temperature_2m_max[j],
        min: dl.temperature_2m_min[j], code: dl.weather_code[j]});
    }
    return w;
  }

  /**
   * Rain in the next two hours at `now`: the minutes until it starts, 0 while the step we're in has it, -1 if no step up
   * to two hours from now has any, null when the steps don't reach that far (an older forecast, offline).
   */
  function rainIn(now) {
    var s = weather && weather.steps, STEP = 15 * 60000, end = now + 2 * 3600000;
    if (!s || !s.length) return null;
    for (var i = 0; i < s.length && s[i][0] < end; i++) {
      if (s[i][0] + STEP <= now) continue;   // already over
      if (s[i][1]) return Math.max(0, Math.round((s[i][0] - now) / 60000));
    }
    return s[s.length - 1][0] + STEP >= end ? -1 : null;
  }

  function refreshWeather() {
    var now = Date.now();
    if (fetchingWeather || (now - weatherAt < 30 * 60000 && now >= weatherAt)) return;
    fetchingWeather = true;
    var at = place();
    getMeteo('api.open-meteo.com/v1/forecast?latitude=' + Prefs.latitude() + '&longitude=' + Prefs.longitude() + QUERY, function (err, body) {
      fetchingWeather = false;
      if (at !== place()) { refreshWeather(); return; }   // another city was picked meanwhile
      if (err) return;
      weather = parseWeather(body);
      weatherAt = Date.now();
      store('weather', {place: at, body: body, at: weatherAt, query: QUERY});
      changed();
    });
  }

  // MARK: - Air quality

  /**
   * Open-Meteo's air-quality endpoint, apart from the forecast: its numbers change slowly, so it has its own half-hour
   * cache and its own key, and a TV that can't reach it still shows the weather.
   */
  var AIR_QUERY = 'current=us_aqi,pm2_5&timezone=auto';
  var air = null, airAt = 0, airTried = 0, fetchingAir = false;
  (function () {
    var a = stored('air');
    if (a && a.place === place() && a.query === AIR_QUERY) { air = a.body; airAt = a.at; }
  })();

  function refreshAir() {
    var now = Date.now();
    // Only for the weather card; a host that didn't answer is asked again 5 minutes later, not at every 30-second tick.
    if (!Prefs.weather() || fetchingAir || (now - airAt < 30 * 60000 && now >= airAt) || (now - airTried < 5 * 60000 && now >= airTried)) return;
    airTried = now;
    fetchingAir = true;
    var at = place();
    getMeteo('air-quality-api.open-meteo.com/v1/air-quality?latitude=' + Prefs.latitude() + '&longitude='
        + Prefs.longitude() + '&' + AIR_QUERY, function (err, body) {
      fetchingAir = false;
      if (at !== place()) { refreshAir(); return; }   // another city was picked meanwhile
      if (err || !body || !body.current) return;
      air = {aqi: body.current.us_aqi, pm25: body.current.pm2_5, at: Date.now()};
      airAt = air.at;
      store('air', {place: at, body: air, at: airAt, query: AIR_QUERY});
      changed();
    });
  }

  /** Places with this name (Open-Meteo, in the app's language): done(error, [{label, city, lat, lon}]). */
  function findCity(name, done) {
    var lang = I18N.lang.replace(/-.*/, '');   // Open-Meteo takes the language without the country
    getMeteo('geocoding-api.open-meteo.com/v1/search?count=10&format=json&language=' + lang + '&name='
        + encodeURIComponent(name.trim()), function (err, body) {
      if (err) { done(err); return; }
      var results = (body && body.results) || [], out = [], seen = {};
      for (var i = 0; i < results.length; i++) {
        var r = results[i], city = r.name || '';
        if (!city || typeof r.latitude !== 'number' || typeof r.longitude !== 'number') continue;
        var label = city, parts = [r.admin1, r.country];
        for (var j = 0; j < parts.length; j++) if (parts[j] && parts[j] !== city) label += ', ' + parts[j];
        if (seen['#' + label]) continue;   // places with the same name, state and country read the same
        seen['#' + label] = true;
        out.push({label: label, city: city, lat: r.latitude.toFixed(4), lon: r.longitude.toFixed(4)});
      }
      done(null, out);
    });
  }

  // MARK: - Prices

  var COINS = ['BTC', 'ETH', 'SOL', 'USDT'];
  var CURRENCY = Place.currency;
  /** A currency Binance lists no pairs in (COP, MXN...): the coins come in USDT and convert with USDT<currency>. */
  var FX = 'USDT' + CURRENCY, inFx = false;
  var QUOTE = CURRENCY === 'USD' ? 'USDT' : CURRENCY;
  /** Binance refuses the whole request when it has no pairs in the currency (INR...): the prices go in dollars then. */
  function inDollars() {
    store('dollarsFor', CURRENCY);
    CURRENCY = 'USD';
    QUOTE = 'USDT';
    inFx = false;   // dollars, not USDT converted: no USDT<currency> in the request any more
  }
  /** No direct pairs: USDT first, dollars only when Binance lists no USDT<currency> pair either. */
  function fromUsdt() {
    inFx = true;
    QUOTE = 'USDT';
  }
  /** A pair with no trade for a day: Binance halted it and keeps answering with the frozen last price (AUD since 2026-10-06). */
  function halted(list) {
    for (var i = 0; list && i < list.length; i++) if (list[i].closeTime > 0 && Date.now() - list[i].closeTime > 864e5) return true;
    return false;
  }
  if (stored('dollarsFor') === CURRENCY && CURRENCY !== 'USD') {
    CURRENCY = 'USD';
    QUOTE = 'USDT';
  } else if (stored('fxFor') === CURRENCY && CURRENCY !== 'USD') {
    fromUsdt();
  }
  var prices = [NaN, NaN, NaN, NaN], changes = [NaN, NaN, NaN, NaN], pricesAt = 0, fetchingPrices = false;

  /** The dollar card shows the USDT rate when there is one to show (reais, or a currency converted from USDT). */
  function dollarRow() {
    return CURRENCY !== 'USD' && (CURRENCY === 'BRL' || inFx);
  }

  /** Indexes in COINS of the coins that are on (and the dollar where there's a rate for it). */
  function activeCoins() {
    var out = [];
    if (!Prefs.quotes()) return out;
    for (var i = 0; i < COINS.length; i++) if (Prefs.coin(i) && (i < 3 || dollarRow())) out.push(i);
    return out;
  }

  function parsePrices(list) {
    var found = 0, fx = NaN, fxOpen = NaN, got = [false, false, false, false];
    for (var i = 0; list && i < list.length; i++) {
      if (inFx && list[i].symbol === FX) {
        fx = parseFloat(list[i].lastPrice);
        fxOpen = parseFloat(list[i].openPrice);
        continue;
      }
      for (var k = 0; k < COINS.length; k++) {
        if (list[i].symbol !== COINS[k] + QUOTE) continue;
        found++;
        var last = parseFloat(list[i].lastPrice), open = parseFloat(list[i].openPrice);
        prices[k] = last;
        changes[k] = open > 0 ? (last - open) / open * 100 : NaN;
        got[k] = true;
      }
    }
    if (inFx) {
      if (!(fx > 0)) return 0;   // no rate in the answer: as for any answer without prices
      for (var c = 0; c < 3; c++) if (got[c]) prices[c] *= fx;
      prices[3] = fx;
      changes[3] = fxOpen > 0 ? (fx - fxOpen) / fxOpen * 100 : NaN;
      return found + 1;
    }
    return found;
  }

  (function () {
    var p = stored('prices');
    if (p && p.quote === (inFx ? FX : QUOTE) && parsePrices(p.body)) pricesAt = p.at;
  })();

  function refreshPrices() {
    var coins = activeCoins(), now = Date.now(), symbols = [];
    if (!coins.length || fetchingPrices || (now - pricesAt < 5 * 60000 && now >= pricesAt)) return;
    fetchingPrices = true;
    for (var i = 0; i < coins.length; i++) if (!(inFx && coins[i] === 3)) symbols.push('%22' + COINS[coins[i]] + QUOTE + '%22');
    if (inFx) symbols.push('%22' + FX + '%22');
    var path = '/api/v3/ticker/24hr?type=MINI&symbols=%5B' + symbols.join(',') + '%5D';
    // Binance.com refuses the US (HTTP 451); Binance.US answers the same call in dollars. data-api.binance.vision is
    // Binance's own address for public market data, with Binance.com's pairs on another domain and certificate chain:
    // it answers where a network blocks or intercepts api.binance.com (#375). A refusal skips it.
    var hosts = ['https://api.binance.com', 'https://data-api.binance.vision', 'https://api.binance.us'];
    (function next(h, refused) {
      get(hosts[h] + path, {}, function (err, body) {
        // A pair Binance doesn't list (HTTP 400): direct pairs, then USDT converted, then dollars, and no further: a
        // 400 in dollars stops here. Binance.US has only dollar pairs: its 400 counts only where Binance.com refuses
        // the US (HTTP 451), not after a timeout or a 5xx there.
        if (err && err.message === 'HTTP 400' && (inFx || QUOTE !== 'USDT') && (h < 2 || refused)) {
          fetchingPrices = false;
          if (inFx) inDollars(); else fromUsdt();
          refreshPrices();
          return;
        }
        // Halted: dollars for this run, not saved like the 400's (the market may open again).
        if (!err && !inFx && QUOTE !== 'USDT' && halted(body)) { fetchingPrices = false; CURRENCY = 'USD'; QUOTE = 'USDT'; refreshPrices(); return; }
        if (err || !parsePrices(body)) {
          var refusal = !!err && err.message === 'HTTP 451';
          if (h + 1 < hosts.length && !(err && err.message === 'HTTP 400')) next(refusal ? 2 : h + 1, refused || refusal);
          else fetchingPrices = false;
          return;
        }
        fetchingPrices = false;
        pricesAt = Date.now();
        store('prices', {quote: inFx ? FX : QUOTE, body: body, at: pricesAt});
        if (inFx) store('fxFor', CURRENCY);
        changed();
      });
    })(0);
  }

  // MARK: - Formula 1

  // The season's schedule, then the top three of each race from Jolpica (Ergast's successor): no key, and it allows
  // any page to read it, so the TV's own file:// home screen can.
  var F1 = 'https://api.jolpi.ca/ergast/f1/current';
  var F1_STALE = 6 * 3600000;   // a race weekend changes it; six hours keeps the row current without asking often
  // The teams' colours, for the bar beside each driver (2026's; a new team reads grey until it's added).
  var TEAMS = {mercedes: '#27F4D2', ferrari: '#E8002D', red_bull: '#3671C6', mclaren: '#FF8000',
    aston_martin: '#229971', alpine: '#FF87BC', williams: '#64C4FF', rb: '#6692FF', racing_bulls: '#6692FF',
    sauber: '#52E252', audi: '#F50537', haas: '#B6BABD', cadillac: '#C6A664'};
  var races = null, racesAt = 0, racesVersion = 0, fetchingRaces = false, racesRetryAt = 0;

  (function () {
    var c = stored('races');
    // Only a season with the weekend's sessions (an older cache is fetched again at once).
    if (c && c.list && c.list.length && c.list[0].sessions) { races = c.list; racesAt = c.at || 0; racesVersion = 1; }
  })();

  /** The weekend's sessions, in the order the schedule lists them; `Race` is the race itself. */
  var SESSIONS = [['FirstPractice', 'fp1'], ['SecondPractice', 'fp2'], ['ThirdPractice', 'fp3'],
    ['SprintQualifying', 'sq'], ['SprintShootout', 'sq'], ['Sprint', 'sprint'], ['Qualifying', 'q']];

  /** A session's time in ms: its date and UTC time, or noon local when the time isn't known (or it's 0). */
  function sessionTime(s) {
    var d = /^(\d+)-(\d+)-(\d+)/.exec((s && s.date) || '');
    if (!d) return 0;
    var t = /^(\d+):(\d+)/.exec((s && s.time) || '');
    return t ? Date.UTC(+d[1], d[2] - 1, +d[3], +t[1], +t[2]) : new Date(+d[1], d[2] - 1, +d[3], 12).getTime();
  }

  /** The season from the schedule: [{round, season, name, date, at, city, country, podium: [], sessions: []}]. */
  function parseSchedule(body) {
    var list = body && body.MRData && body.MRData.RaceTable && body.MRData.RaceTable.Races, out = [];
    for (var i = 0; list && i < list.length; i++) {
      var r = list[i], loc = (r.Circuit && r.Circuit.Location) || {}, d = /^(\d+)-(\d+)-(\d+)$/.exec(r.date || '');
      // The sessions as the weekend has them: practice, a sprint's own qualifying, the sprint, qualifying.
      var sessions = [];
      for (var s = 0; s < SESSIONS.length; s++) {
        if (r[SESSIONS[s][0]]) sessions.push({k: SESSIONS[s][1], at: sessionTime(r[SESSIONS[s][0]])});
      }
      sessions.push({k: 'race', at: sessionTime(r)});
      sessions.sort(function (a, b) { return (a.at || 1e15) - (b.at || 1e15); });
      out.push({
        round: parseInt(r.round, 10),
        season: r.season || '',
        name: r.raceName || '',
        // The race's own date, at noon, so a clock change at the circuit can't move it to another day.
        date: d ? new Date(+d[1], d[2] - 1, +d[3], 12).getTime() : 0,
        at: sessionTime(r),
        city: loc.locality || '', country: loc.country || '', podium: [], sessions: sessions
      });
    }
    return out;
  }

  /** One place of each race (a results/1, /2 or /3 page), into the season already parsed. */
  function parsePodium(body, list) {
    var found = body && body.MRData && body.MRData.RaceTable && body.MRData.RaceTable.Races;
    for (var i = 0; found && i < found.length; i++) {
      var r = found[i], x = r.Results && r.Results[0], place = parseInt(r.round, 10), race = null;
      if (!x) continue;
      for (var j = 0; j < list.length; j++) if (list[j].round === place) race = list[j];
      var p = parseInt(x.position, 10);
      if (!race || !(p >= 1 && p <= 3)) continue;
      var dr = x.Driver || {}, name = dr.familyName || dr.driverId || '';
      race.podium[p - 1] = {
        p: p,
        code: dr.code || name.substring(0, 3).toUpperCase(),
        name: name,
        team: (x.Constructor && x.Constructor.constructorId) || '',
        teamName: (x.Constructor && x.Constructor.name) || ''
      };
    }
  }

  /** A race's classification, in order: [{p, code, name, full, teamId, teamName, time}]. */
  function parseResults(body) {
    var found = body && body.MRData && body.MRData.RaceTable && body.MRData.RaceTable.Races;
    var list = found && found[0] && found[0].Results, out = [];
    for (var i = 0; list && i < list.length; i++) {
      var x = list[i], dr = x.Driver || {}, team = x.Constructor || {}, name = dr.familyName || dr.driverId || '';
      if (!dr.driverId) continue;
      out.push({
        p: parseInt(x.position, 10) || 0,
        code: dr.code || name.substring(0, 3).toUpperCase(),
        name: name,
        full: ((dr.givenName || '') + ' ' + (dr.familyName || '')).replace(/^\s+|\s+$/g, ''),
        teamId: team.constructorId || '',
        teamName: team.name || '',
        // The winner's race time, a gap for the rest, or why they stopped (a lap down, retired).
        time: (x.Time && x.Time.time) || x.status || ''
      });
    }
    return out;
  }

  // A finished race never changes, so its classification is kept for good: a window opened again is instant.
  var raceWaiting = {}, raceTried = {};

  /** A race's full classification, already fetched once: raceResults(race, done), or done([]) if it isn't there. */
  function raceResults(race, done) {
    var key = 'race.' + race.season + '.' + race.round, c = stored(key);
    if (c && c.list && c.list.length) { done(c.list); return; }
    // A failed fetch is tried again a minute later, not on every key press.
    if (raceTried[key] && Date.now() - raceTried[key] < 60000) { done([]); return; }
    if (raceWaiting[key]) { raceWaiting[key].push(done); return; }
    raceWaiting[key] = [done];
    function finish(list) {
      var fns = raceWaiting[key] || [];
      delete raceWaiting[key];
      if (list && list.length) store(key, {list: list});
      for (var i = 0; i < fns.length; i++) fns[i](list || []);
    }
    get(F1 + '/' + race.round + '/results.json?limit=100', {}, function (err, body) {
      if (err) { raceTried[key] = Date.now(); finish(null); return; }
      finish(parseResults(body));
    });
  }

  function refreshRaces() {
    var now = Date.now();
    if (fetchingRaces || now < racesRetryAt) return;
    if (races && now >= racesAt && now - racesAt < F1_STALE) return;
    fetchingRaces = true;
    get(F1 + '.json', {}, function (err, body) {
      if (err) { fetchingRaces = false; racesRetryAt = Date.now() + 15 * 60000; return; }
      var list = parseSchedule(body), page = 1, missed = 0;
      (function next() {
        if (page > 3) {
          fetchingRaces = false;
          races = list;
          racesVersion++;
          // A results page that failed: the season is shown, and asked for again in a quarter of an hour.
          racesAt = missed ? 0 : Date.now();
          if (missed) racesRetryAt = Date.now() + 15 * 60000;
          store('races', {list: list, at: racesAt});
          changed();
          return;
        }
        get(F1 + '/results/' + page + '.json', {}, function (e, b) {
          if (e) missed++; else parsePodium(b, list);
          page++;
          next();
        });
      })();
    });
  }

  // MARK: - Picks (TMDB)

  var KEY = Prefs.tmdbKey();
  var REGION = Place.country;
  var API = 'https://api.tmdb.org/3';   // TMDB's own mirror of api.themoviedb.org: some ISPs block the other name (#327)

  /** Service name on TMDB (part of it, lowercase) → our key, how to find its app on the TV (id, name), its name. */
  var SERVICES = [
    ['netflix', 'netflix', /^netflix$/, /netflix/i, 'Netflix'],
    ['prime video', 'prime', /^amazon$/, /prime video|amazon/i, 'Prime Video'],
    ['disney', 'disney', /disney/, /disney/i, 'Disney+'],
    ['hulu', 'hulu', /^hulu/, /hulu/i, 'Hulu'],
    ['paramount', 'paramount', /paramount|cbs/, /paramount/i, 'Paramount+'],
    ['peacock', 'peacock', /peacock/, /peacock/i, 'Peacock'],
    ['globoplay', 'globoplay', /globoplay/, /globoplay/i, 'Globoplay'],
    ['max', 'max', /hbo|wbd|\.max/, /^(hbo )?max$|hbo max/i, 'Max'],
    ['apple tv', 'appletv', /appletv|apple\.tv/, /apple tv/i, 'Apple TV'],
    ['hotstar', 'hotstar', /hotstar/, /hotstar/i, 'JioHotstar'],
    ['crunchyroll', 'crunchyroll', /crunchyroll/, /crunchyroll/i, 'Crunchyroll'],
    ['now tv', 'now', /nowtv|now\.tv/, /^now( tv)?$/i, 'NOW']
  ];

  var installed = [];   // the TV's apps, from TV.apps()

  /**
   * Services SERVICES doesn't know, found by name: a TMDB service in REGION named like an app on the TV ("Oldflix"), as
   * SERVICES rows [plain TMDB name, 'app:<id>', null, null, the app's name], from the last list. They start off in Picks from.
   */
  var byName = stored('byName') || [];

  /** Not by name: Plex's TMDB entry is its free catalogue, not the person's library; YouTube would join on almost every TV. */
  var NOT_BY_NAME = /^(plex|youtube)$/;

  /** "Oldflix" and "OLDFLIX", "Claro video" and "Claro Vídeo": compared without case, accents or punctuation. */
  function plain(name) {
    var n = String(name || '');
    if (n.normalize) n = n.normalize('NFKD');   // not on Tizen 2
    return n.toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/\+/g, ' plus')
        .replace(/[\u0000-\u002f\u003a-\u0040\u005b-\u0060\u007b-\u00bf]+/g, ' ').replace(/^ +| +$/g, '');
  }

  function knownApp(app) {
    for (var s = 0; s < SERVICES.length; s++) if (SERVICES[s][2].test(app.id) || SERVICES[s][3].test(app.title)) return true;
    return false;
  }

  /** A service whose app is on the TV and that the person hasn't switched off in Home Settings (Picks from). */
  function usable(key) { return !!appFor(key) && !Prefs.serviceOff(key); }

  /** The streaming services whose app is on this TV, as {key, name}, for Home Settings. */
  function services() {
    var out = [];
    var rows = SERVICES.concat(byName);
    for (var s = 0; s < rows.length; s++) if (appFor(rows[s][1])) out.push({key: rows[s][1], name: rows[s][4]});
    return out;
  }

  /** The installed app for a service key, or null. */
  function appFor(key) {
    if (Prefs.byName(key)) {
      for (var b = 0; b < installed.length; b++) if ('app:' + installed[b].id === key) return installed[b];
      return null;
    }
    for (var s = 0; s < SERVICES.length; s++) {
      if (SERVICES[s][1] !== key) continue;
      for (var i = 0; i < installed.length; i++) {
        if (SERVICES[s][2].test(installed[i].id) || SERVICES[s][3].test(installed[i].title)) return installed[i];
      }
    }
    return null;
  }

  /** "… Amazon Channel" is sold inside another app; Apple TV is only the streaming service (350; 2 is the store). */
  function builtin(providerName, providerId) {
    var n = (providerName || '').toLowerCase();
    if (n.indexOf(' channel') >= 0) return null;
    for (var i = 0; i < SERVICES.length; i++) {
      var s = SERVICES[i];
      if (s[1] === 'appletv' && providerId !== 350) continue;
      if (s[0] === 'max' ? /\bmax\b/.test(n) : n.indexOf(s[0]) >= 0) return s;
    }
    return null;
  }

  /** The service for a TMDB provider: one SERVICES knows, else one found by name in the last list. */
  function service(providerName, providerId) {
    var s = builtin(providerName, providerId);
    if (s || (providerName || '').toLowerCase().indexOf(' channel') >= 0) return s;
    for (var i = 0; i < byName.length; i++) if (byName[i][0] === plain(providerName)) return byName[i];
    return null;
  }

  var titlesKnown = {}, titlesAt = 0;   // hasTitles' answers for a day, by provider: a TV without the known services lists again often

  /**
   * Whether a title's own list has the service by subscription. /discover alone can't say: it matches the service and
   * the type separately, so a store that only rents a title also comes back when someone else streams it.
   */
  function hasTitles(provider, done) {
    var now = Date.now();
    if (now - titlesAt > 864e5 || now < titlesAt) { titlesKnown = {}; titlesAt = now; }
    if (titlesKnown[provider] !== undefined) { done(titlesKnown[provider]); return; }
    var found = false, failed = false;
    each(['movie', 'tv'], function (kind, next) {
      if (found || failed) { next(); return; }
      tmdb('/discover/' + kind + '?language=' + lang() + '&watch_region=' + REGION + '&with_watch_monetization_types=flatrate'
          + '&include_adult=false&sort_by=popularity.desc&with_watch_providers=' + provider, function (err, r) {
        if (err || !r || !r.results) { failed = true; next(); return; }
        each(r.results.slice(0, 5), function (t, n) {
          if (found || failed) { n(); return; }
          tmdb('/' + kind + '/' + t.id + '/watch/providers?language=' + lang(), function (e, w) {
            var here = !e && w && w.results && w.results[REGION], flat = here && here.flatrate;
            if (e) failed = true;
            for (var j = 0; flat && j < flat.length; j++) if (flat[j].provider_id === provider) found = true;
            n();
          });
        }, next);
      });
    }, function () {
      if (found || !failed) titlesKnown[provider] = found;   // an error isn't kept: the next list asks again
      done(found);
    });
  }

  function tmdb(path, done, key) {
    key = key || KEY;
    var bearer = key.indexOf('eyJ') === 0;   // read access token (v4) or API key (v3)
    var url = API + path + (bearer ? '' : (path.indexOf('?') >= 0 ? '&' : '?') + 'api_key=' + encodeURIComponent(key));
    get(url, bearer ? {Authorization: 'Bearer ' + key, Accept: 'application/json'} : {Accept: 'application/json'}, done);
  }

  // MARK: - Watchmode: the title's own page in its app (watchmode_key), as on Android (Recs.findLink)

  var WATCHMODE = 'https://api.watchmode.com/v1', wmRefused = false, wmRetryAt = 0;
  var WM_KEPT = 400;   // links remembered (about 60 KB of the storage the settings and the picks share), the newest ones

  /**
   * The pick's page in its app: done(web address or ''), within 4 s. Looked up when a pick is opened, not as it's shown:
   * the web app has no background job, and this keeps the free plan's 2,500 requests a month for what's watched (2
   * requests a title, then remembered, '' too). Without a key, after a refused key or a failed lookup (10 min), ''.
   */
  function titleLink(p, done) {
    var key = String(CONFIG.watchmodeKey || '').trim();
    if (!key || wmRefused || !p || !p.app || !(p.id > 0) || Date.now() < wmRetryAt) { done(''); return; }
    var links = stored('wm') || {}, id = p.kind + ':' + p.id + ':' + p.app;
    if (typeof links[id] === 'string') { done(links[id]); return; }
    var answered = false;
    function answer(link) { if (!answered) { answered = true; done(link); } }
    setTimeout(function () { answer(''); }, 4000);   // a slow answer opens the app at home; what comes later is kept
    function keep(link) {
      links = stored('wm') || {};
      links[id] = link;
      var ids = Object.keys(links);   // in the order they were looked up: the oldest go
      for (var d = 0; d < ids.length - WM_KEPT; d++) delete links[ids[d]];
      store('wm', links);
      answer(link);
    }
    function failed(e) {
      if (e && /rejected/.test(e.message)) wmRefused = true;   // get() calls any 401 "rejected the key"
      else wmRetryAt = Date.now() + 10 * 60000;   // quota or network: not again right away
      answer('');
    }
    var k = '&apiKey=' + encodeURIComponent(key);
    get(WATCHMODE + '/search/?search_field=tmdb_' + p.kind + '_id&search_value=' + p.id + k, {}, function (e, r) {
      if (e) { failed(e); return; }
      var found = r && r.title_results && r.title_results[0];
      if (!found) { keep(''); return; }
      get(WATCHMODE + '/title/' + found.id + '/sources/?regions=' + REGION + k, {}, function (e2, sources) {
        if (e2) { failed(e2); return; }
        keep(sourceLink(sources || [], p.app));
      });
    });
  }

  /** The subscription's https page among Watchmode's sources for the service with this key ("netflix"), or ''. */
  function sourceLink(sources, app) {
    var want = '';
    for (var s = 0; s < SERVICES.length; s++) if (SERVICES[s][1] === app) want = SERVICES[s][0].replace(/ /g, '');
    if (!want) return '';
    for (var i = 0; i < sources.length; i++) {
      var words = String(sources[i].name || '').toLowerCase(), name = words.replace(/ /g, '');
      // Not a channel sold inside another app ("AppleTV+ Amazon Channel", "Paramount+ (Via Amazon Prime)"): that page
      // opens Amazon's or Apple's app, not the one the pick is for.
      var resold = name.indexOf('channel') >= 0 || name.indexOf('(via') >= 0;
      // Max as a word, as for TMDB's providers: Watchmode calls it "HBO Max" again, and Cinemax isn't it.
      var same = !resold && (want === 'max' ? /\bmax\b/.test(words) : name.indexOf(want) >= 0);
      var url = String(sources[i].web_url || '');
      if (same && sources[i].type === 'sub' && url.indexOf('https://') === 0) return url;
    }
    return '';
  }

  /** Asks TMDB whether a key works before it's saved: done(error), with error.rejected when TMDB said no. */
  function checkKey(key, done) {
    tmdb('/configuration', function (err) {
      if (err && /rejected/.test(err.message)) err.rejected = true;
      done(err || null);
    }, key);
  }

  // MARK: - Trakt: the picks start with what you're in the middle of, bring your watchlist and leave out what you've watched

  var TRAKT = 'https://api.trakt.tv', TRAKT_EVERY = 10 * 60000, TRAKT_MAX = 6, TRAKT_WATCHLIST = 12, TRAKT_RECOMMENDED = 10, TRAKT_UP_NEXT = 8;
  var PROGRESS = 1, LIKED = 2;   // pick.mine: in the middle of it; on the watchlist or recommended
  var trakt = stored('trakt') || {};   // {access, refresh, expires, user}: this app's own storage, like the TMDB key
  var traktCode = null, traktUrl = '', traktMessage = '', traktBusy = false, traktRun = 0, renewing = null;

  function traktId() { return String(CONFIG.traktClientId || '').replace(/\s+/g, ''); }
  function traktSignedIn() { return !!traktId() && !!trakt.refresh; }
  function saveTrakt() { store('trakt', trakt); }

  /** SHA-256 of an ASCII string, as bytes (PKCE; old TVs have no crypto.subtle). */
  function sha256(text) {
    var K = [], H = [], bytes = [], c = 0, n, i, j;
    for (n = 2; c < 64; n++) {
      var prime = true;
      for (i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
      if (!prime) continue;
      if (c < 8) H[c] = (Math.pow(n, 0.5) * 4294967296) | 0;
      K[c++] = (Math.pow(n, 1 / 3) * 4294967296) | 0;
    }
    for (i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i) & 255);
    var bits = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bits >>> (i * 8)) & 255);
    function rotr(x, k) { return (x >>> k) | (x << (32 - k)); }
    for (var off = 0; off < bytes.length; off += 64) {
      var w = [];
      for (i = 0; i < 16; i++) w[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var v = H.slice();
      for (i = 0; i < 64; i++) {
        var t1 = (v[7] + (rotr(v[4], 6) ^ rotr(v[4], 11) ^ rotr(v[4], 25)) + ((v[4] & v[5]) ^ (~v[4] & v[6])) + K[i] + w[i]) | 0;
        var t2 = ((rotr(v[0], 2) ^ rotr(v[0], 13) ^ rotr(v[0], 22)) + ((v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]))) | 0;
        v = [(t1 + t2) | 0, v[0], v[1], v[2], (v[3] + t1) | 0, v[4], v[5], v[6]];
      }
      for (j = 0; j < 8; j++) H[j] = (H[j] + v[j]) | 0;
    }
    var out = [];
    for (j = 0; j < 8; j++) out.push((H[j] >>> 24) & 255, (H[j] >>> 16) & 255, (H[j] >>> 8) & 255, H[j] & 255);
    return out;
  }

  function base64Url(bytes) {
    return btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function randomBytes(count) {
    var out = [], i;
    try {
      var a = new Uint8Array(count);
      window.crypto.getRandomValues(a);
      for (i = 0; i < count; i++) out.push(a[i]);
      return out;
    } catch (e) {}
    // shortcut: Math.random where the TV has no crypto.getRandomValues; the verifier only has to be unguessable for 10 minutes
    for (i = 0; i < count; i++) out.push(Math.floor(Math.random() * 256));
    return out;
  }

  function traktSend(method, path, body, token, done) {
    var headers = {'Content-Type': 'application/json', 'trakt-api-version': '2', 'trakt-api-key': traktId()};
    if (token) headers.Authorization = 'Bearer ' + token;
    send(method, TRAKT + path, headers, body, done);
  }

  function traktSave(o) {
    var created = o.created_at || Math.floor(Date.now() / 1000);
    trakt.access = o.access_token;
    trakt.refresh = o.refresh_token;
    trakt.expires = (created + (o.expires_in || 86400)) * 1000;
    saveTrakt();
  }

  /** A valid access token, renewed when it's about to expire (Trakt's last a day); one renewal at a time. done(error, token). */
  function traktToken(done) {
    if (!trakt.refresh) { done(new Error('not signed in')); return; }
    if (Date.now() < trakt.expires - 3600000) { done(null, trakt.access); return; }
    if (renewing) { renewing.push(done); return; }
    renewing = [done];
    var refresh = trakt.refresh;
    function finish(err, token) {
      var waiting = renewing;
      renewing = null;
      for (var i = 0; i < waiting.length; i++) waiting[i](err, token);
    }
    // Trakt now registers new apps with http://localhost only; older ones have the urn: one. The one that works is kept.
    var uris = trakt.redirect ? [trakt.redirect] : ['http://localhost', 'urn:ietf:wg:oauth:2.0:oob'];
    (function attempt(i) {
      traktSend('POST', '/oauth/token', {refresh_token: refresh, client_id: traktId(), redirect_uri: uris[i],
        grant_type: 'refresh_token'}, null, function (status, text) {
        if ((status === 400 || status === 401) && i + 1 < uris.length) { attempt(i + 1); return; }
        if (status === 400 || status === 401) { trakt = {}; saveTrakt(); changed(); finish(new Error('Trakt signed this TV out')); return; }
        var o = status === 200 ? parse(text) : null;
        if (!o) { finish(new Error('Trakt returned HTTP ' + status)); return; }
        if (refresh !== trakt.refresh) { finish(new Error('not signed in')); return; }   // signed out (or in again) on the way
        traktSave(o);
        trakt.redirect = uris[i];
        saveTrakt();
        finish(null, trakt.access);
      });
    })(0);
  }

  function traktGet(path, done) {
    traktToken(function (err, token) {
      if (err) { done(err); return; }
      traktSend('GET', path, null, token, function (status, text) {
        var o = status === 200 ? parse(text) : null;
        done(o === null ? new Error(status === 401 ? 'Trakt refused the sign-in' : 'Trakt returned HTTP ' + status) : null, o);
      });
    });
  }

  /** Trakt's device sign-in: a code to type at trakt.tv/activate, with PKCE so no secret is needed. */
  function traktSignIn() {
    if (traktBusy || !traktId()) return;
    var run = ++traktRun, verifier = base64Url(randomBytes(48)), challenge = base64Url(sha256(verifier));
    traktBusy = true;
    traktCode = null;
    traktMessage = '';
    changed();
    function end(message) {
      if (run !== traktRun) return;
      traktBusy = false;
      traktCode = null;
      traktMessage = message;
      changed();
    }
    traktSend('POST', '/oauth/device/code', {client_id: traktId(), code_challenge: challenge, code_challenge_method: 'S256'}, null,
      function (status, text) {
        if (run !== traktRun) return;
        var start = status === 200 ? parse(text) : null;
        if (!start || !start.device_code) { end(trf("Couldn't sign in: {error}", {error: status ? 'HTTP ' + status : 'no connection'})); return; }
        traktCode = start.user_code;
        traktUrl = String(start.verification_url || 'https://trakt.tv/activate').replace(/^https?:\/\//, '');
        changed();
        var interval = Math.max(5, start.interval || 5) * 1000, until = Date.now() + (start.expires_in || 600) * 1000;
        (function poll() {
          setTimeout(function () {
            if (run !== traktRun) return;
            if (Date.now() >= until) { end(tr('The code expired. Press OK for a new one.')); return; }
            traktSend('POST', '/oauth/device/token', {code: start.device_code, client_id: traktId(), code_verifier: verifier}, null,
              function (st, tx) {
                if (run !== traktRun) return;
                var tokens = st === 200 ? parse(tx) : null;
                if (tokens) { signedIn(tokens); return; }
                if (st === 400 || st === 0) { poll(); return; }            // not typed yet (0: the network blinked)
                if (st === 429) { interval += 1000; poll(); return; }      // too fast
                if (st === 418) { end(tr('Sign-in declined on Trakt.')); return; }
                if (st === 410) { end(tr('The code expired. Press OK for a new one.')); return; }
                end(trf("Couldn't sign in: {error}", {error: 'HTTP ' + st}));
              });
          }, interval);
        })();
      });
  }

  function signedIn(tokens) {
    traktSave(tokens);
    trakt.user = '';
    saveTrakt();
    traktBusy = false;
    traktCode = null;
    traktMessage = '';
    changed();
    traktGet('/users/settings', function (err, o) {
      trakt.user = (!err && o && o.user && o.user.username) || '';
      saveTrakt();
      changed();
      refreshRecs();
    });
  }

  /** Forgets the account here and tells Trakt to drop the token (best effort). */
  function traktSignOut() {
    var token = trakt.access;
    traktRun++;
    traktBusy = false;
    traktCode = null;
    traktMessage = '';
    trakt = {};
    saveTrakt();
    changed();
    refreshRecs();
    if (token) traktSend('POST', '/oauth/revoke', {token: token, client_id: traktId()}, null, function () {});
  }

  /** {"movie": {"ids": {"tmdb": 603}}} → "movie:603" (Trakt's "show" is TMDB's "tv"); the recommendations come without the wrapper. */
  function traktKey(item, type) {
    var o = item && (item[type] || item), ids = o && o.ids;
    return ids && ids.tmdb > 0 ? (type === 'show' ? 'tv' : 'movie') + ':' + ids.tmdb : null;
  }

  function newestFirst(field) {
    return function (a, b) { return a[field] < b[field] ? 1 : a[field] > b[field] ? -1 : 0; };
  }

  function chain(steps, done) {
    var i = 0;
    (function next(err) {
      if (err || i >= steps.length) { done(err || null); return; }
      steps[i++](next);
    })(null);
  }

  /** The watched titles, what's in progress, the watchlist and the recommendations, as keys ("movie:603", "tv:1396"). */
  function traktLists(done) {
    var out = {watched: {}, activity: '', progress: [], watchlist: {movie: [], show: []}, recommended: {movie: [], show: []}};
    var watchedAt = {}, shows = [];

    function has(key) { for (var i = 0; i < out.progress.length; i++) if (out.progress[i].key === key) return true; return false; }

    // Also when each was last watched or marked watched: marking a show watched "on its release date" leaves
    // last_watched_at in the past, but last_updated_at is when it was marked.
    function watched(path, type) {
      return function (next) {
        traktGet(path, function (err, list) {
          if (err) { next(err); return; }
          for (var i = 0; i < list.length; i++) {
            var key = traktKey(list[i], type);
            if (!key) continue;
            var a = list[i].last_watched_at || '', b = list[i].last_updated_at || '';
            out.watched[key] = true;
            watchedAt[key] = a > b ? a : b;
            var onTrakt = type === 'show' ? list[i].show.ids.trakt : 0;
            if (onTrakt > 0) shows.push({key: key, at: watchedAt[key], trakt: onTrakt});
          }
          next(null);
        });
      };
    }

    // Movies and episodes stopped partway, the newest first; one watched since it was paused is left out.
    function playback(next) {
      traktGet('/sync/playback?limit=20', function (err, list) {
        if (err) { next(null); return; }
        list.sort(newestFirst('paused_at'));
        for (var i = 0; i < list.length; i++) {
          var movie = list[i].type === 'movie', key = traktKey(list[i], movie ? 'movie' : 'show'), ep = movie ? null : list[i].episode;
          if (!key || has(key) || (watchedAt[key] && watchedAt[key] >= (list[i].paused_at || ''))) continue;
          out.progress.push({key: key, season: ep ? ep.season || 0 : 0, episode: ep ? ep.number || 0 : 0, paused: true});
        }
        next(null);
      });
    }

    // The next episode of the shows watched most recently, when one is out.
    function upNext(next) {
      shows.sort(newestFirst('at'));
      var asked = 0;
      (function step(i) {
        if (i >= shows.length || asked >= TRAKT_UP_NEXT) { next(null); return; }
        if (has(shows[i].key)) { step(i + 1); return; }
        asked++;
        traktGet('/shows/' + shows[i].trakt + '/progress/watched?specials=false&count_specials=false', function (err, o) {
          var ep = !err && o && o.next_episode;
          if (ep && !(o.completed >= o.aired)) out.progress.push({key: shows[i].key, season: ep.season || 0, episode: ep.number || 0, paused: false});
          step(i + 1);
        });
      })(0);
    }

    function watchlist(type) {
      return function (next) {
        traktGet('/sync/watchlist/' + type + 's', function (err, list) {
          if (err) { next(err); return; }
          list.sort(newestFirst('listed_at'));
          for (var i = 0; i < list.length && out.watchlist[type].length < TRAKT_WATCHLIST; i++) {
            var key = traktKey(list[i], type);
            if (key && out.watchlist[type].indexOf(key) < 0) out.watchlist[type].push(key);
          }
          next(null);
        });
      };
    }

    function recommended(type) {
      return function (next) {
        traktGet('/recommendations/' + type + 's?ignore_collected=true&limit=' + TRAKT_RECOMMENDED * 2, function (err, list) {
          for (var i = 0; !err && i < list.length && out.recommended[type].length < TRAKT_RECOMMENDED; i++) {
            var key = traktKey(list[i], type);
            if (key && out.recommended[type].indexOf(key) < 0) out.recommended[type].push(key);
          }
          next(null);
        });
      };
    }

    // The activity, playback, up next and recommendations fail on their own; the watched titles and the watchlist fail the whole.
    chain([
      function (next) { traktGet('/sync/last_activities', function (err, o) { if (!err && o) out.activity = o.all || ''; next(null); }); },
      watched('/sync/watched/movies', 'movie'), watched('/sync/watched/shows?extended=noseasons', 'show'),
      playback, upNext, watchlist('movie'), watchlist('show'), recommended('movie'), recommended('show')
    ], function (err) { done(err, out); });
  }

  /** Lists when signed in (and Trakt answers), else null: the picks are TMDB's alone. */
  function withTrakt(done) {
    if (!traktSignedIn()) { done(null); return; }
    traktLists(function (err, lists) {
      if (err) { done(null); return; }
      traktSeen = lists.activity;
      traktCheckedAt = Date.now();
      done(lists);
    });
  }

  var traktSeen = '', traktCheckedAt = 0;   // Trakt's last change when the list was made, and when it was last asked

  var cache = stored('recs') || {};
  var picks = cache.picks || [], listAt = cache.listAt || 0, period = cache.period, listLang = cache.lang || '', stamp = cache.stamp || '';
  var fetchingRecs = false, failedAt = 0, recsError = '';
  traktSeen = cache.traktSeen || '';

  function saveRecs() { store('recs', {picks: picks, listAt: listAt, period: period, lang: listLang, stamp: stamp, traktSeen: traktSeen}); }

  function hourPeriod(d) {
    var h = d.getHours();
    return h >= 5 && h < 12 ? 0 : h >= 12 && h < 18 ? 1 : 2;
  }

  function sourceStamp() {
    var s = KEY.length + ':' + KEY.slice(-6) + ':' + REGION + (Prefs.hideAnimation() ? ':no-animation' : '');
    for (var i = 0; i < SERVICES.length; i++) s += usable(SERVICES[i][1]) ? '1' : '0';
    // Switched on, one found by name counts; off, finding it changes nothing, so nothing is fetched again.
    for (var b = 0; b < byName.length; b++) if (usable(byName[b][1])) s += ':' + byName[b][1];
    return s + (traktSignedIn() ? ':trakt ' + trakt.user : '');
  }

  function franchise(title) {
    var t = (title || '').toLowerCase(), cut = t.indexOf(':');
    if (cut < 0) cut = t.indexOf(' - ');
    return (cut > 0 ? t.slice(0, cut) : t).replace(/^\s+|\s+$/g, '');
  }

  /** Up to `max` in `out`, starting `start` into `from` (wrapping around), one per franchise. */
  function take(out, seen, from, start, max) {
    for (var i = 0; i < from.length && out.length < max; i++) {
      var p = from[(start + i) % from.length], f = franchise(p.title);
      if (!seen[f]) { seen[f] = true; out.push(p); }
    }
  }

  /**
   * This hour's picks (Prefs.cards()): movies ("movie"), shows ("tv") or both (null). Trakt's first: what you're in the
   * middle of, up to 2 in 5, then the watchlist and Trakt's recommendations, up to 3 in 5 with those; then TMDB's.
   */
  function now(kind) {
    var list = [], progress = [], liked = [];
    if (!KEY || !Prefs.picks()) return list;
    for (var i = 0; i < picks.length; i++) {
      var p = picks[i];
      if ((kind === null || kind === p.kind) && (!p.detailed || (p.app && usable(p.app)))) {
        (p.mine === PROGRESS ? progress : p.mine === LIKED ? liked : list).push(p);
      }
    }
    var hour = Math.floor(Date.now() / 3600000), out = [], seen = {}, n = Prefs.cards();
    take(out, seen, progress, 0, Math.max(1, Math.floor(n * 2 / 5)));
    take(out, seen, liked, hour * n, Math.max(2, Math.floor(n * 3 / 5)));
    take(out, seen, list, hour * n, n);
    take(out, seen, progress, 0, n);
    take(out, seen, liked, hour * n, n);
    return out;
  }

  /** TMDB's language, as on Android: Latin American Spanish unless the TV is in Spain, and Germany's German. */
  function lang() {
    if (I18N.lang === 'es') return /-ES\b/i.test(navigator.language || '') ? 'es-ES' : 'es-MX';
    if (I18N.lang === 'de') return 'de-DE';   // TMDB's de-AT and de-CH have few translations of their own
    return I18N.locale().replace(/-u-.*$/, '');   // language-COUNTRY, as TMDB takes it: not Arabic's calendar and digits
  }

  function day(offset) {
    var d = new Date(Date.now() + offset * 86400000);
    function two(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  /** TMDB's genres that it leaves in English in some languages. */
  function genre(name) {
    switch (name) {
      case 'Action & Adventure': return tr('genre|Action & Adventure');
      case 'Sci-Fi & Fantasy': return tr('genre|Sci-Fi & Fantasy');
      case 'War & Politics': return tr('genre|War & Politics');
      case 'Kids': return tr('genre|Kids');
      case 'News': return tr('genre|News');
      case 'Soap': return tr('genre|Soap');
      case 'Talk': return tr('genre|Talk');
      default: return name;
    }
  }

  /** The best backdrop: no text over it, the largest, then the best rated. */
  function bestBackdrop(images) {
    var list = images && images.backdrops, best = null, score = -1;
    for (var i = 0; list && i < list.length; i++) {
      var b = list[i];
      if (!b.file_path) continue;
      var s = (b.iso_639_1 === null ? 1e7 : 0) + Math.min(b.width || 0, 3840) * 100 + (b.vote_average || 0);
      if (s > score) { score = s; best = b.file_path; }
    }
    return best;
  }

  /** Genre, runtime or seasons, and the service it's on among the TV's apps. */
  function details(p, done) {
    tmdb('/' + p.kind + '/' + p.id + '?language=' + lang() + '&append_to_response=watch/providers,images&include_image_language=null,'
        + I18N.base + ',en', function (err, o) {
      if (err) { done(err); return; }
      var best = bestBackdrop(o.images);
      if (best) p.backdrop = best;
      if (o.poster_path) p.poster = o.poster_path;
      var parts = [];
      if (p.kind === 'tv') parts.push(tr('Series'));
      if (o.genres && o.genres.length) {
        parts.push(genre(o.genres[0].name));
      }
      if (p.kind === 'movie' && o.runtime > 0) {
        var h = Math.floor(o.runtime / 60), m = o.runtime % 60;
        parts.push(h ? trf('{h}h {m}m', {h: h, m: m}) : trf('{m}m', {m: m}));
      } else if (p.kind === 'tv' && o.number_of_seasons > 0) {
        parts.push(plural('plural|one:{n} season|other:{n} seasons', o.number_of_seasons));
      }
      var wp = o['watch/providers'], here = wp && wp.results && wp.results[REGION], flat = here && here.flatrate;
      p.app = null;
      for (var i = 0; flat && i < flat.length && !p.app; i++) {
        var s = service(flat[i].provider_name, flat[i].provider_id);
        if (s && usable(s[1])) { p.app = s[1]; p.service = s[4]; }
      }
      if (p.service && p.app) parts.push(I18N.name(p.service));
      if (p.tag) parts.unshift(p.tag);   // Trakt: "Up next: S2 E5", "On your watchlist"…
      p.meta = parts.join(' · ');
      title(p, o, function () {
        p.detailed = true;
        done(null);
      });
    });
  }

  /**
   * Without a title in the TV's language TMDB answers with the original one, so a Korean series on a German TV reads
   * "닥터X: 하얀 마피아의 시대". Then the English title, when TMDB has one (one more request, only for those).
   */
  function title(p, o, done) {
    var field = p.kind === 'movie' ? 'title' : 'name', own = o[field] || p.title;
    p.title = own;
    if (I18N.lang === 'en' || !own || own !== o['original_' + field] || o.original_language === I18N.base
        || o.original_language === 'en') { done(); return; }
    tmdb('/' + p.kind + '/' + p.id + '?language=en-US', function (err, en) {
      if (!err && en && en[field]) p.title = en[field];
      done();
    });
  }

  /** TMDB's Animation genre (movies and shows: cartoons and anime), left out with Cartoons and anime off. */
  var ANIMATION = 16;

  function animated(o) {
    for (var i = 0; o.genre_ids && i < o.genre_ids.length; i++) if (o.genre_ids[i] === ANIMATION) return true;
    return false;
  }

  function addPick(list, o, kind) {
    if (!o.backdrop_path) return;
    if (Prefs.hideAnimation() && animated(o)) return;
    list.push({id: o.id, kind: kind, title: kind === 'movie' ? o.title : o.name, backdrop: o.backdrop_path, poster: o.poster_path || '', meta: '', app: null, detailed: false});
  }

  function keyOf(p) { return p.kind + ':' + p.id; }

  function alternate(out, seen, a, b, max) {
    for (var i = 0; i < Math.max(a.length, b.length) && out.length < max; i++) {
      if (i < a.length && !seen[keyOf(a[i])]) { seen[keyOf(a[i])] = true; out.push(a[i]); }
      if (i < b.length && out.length < max && !seen[keyOf(b[i])]) { seen[keyOf(b[i])] = true; out.push(b[i]); }
    }
  }

  /** Runs fn on each item one after the other (the TV's network is shared with what's playing). */
  function each(items, fn, done) {
    var i = 0;
    (function next() {
      if (i >= items.length) { done(); return; }
      fn(items[i++], next);
    })();
  }

  /** Trakt's titles with their details, kept when they're on one of the TV's apps: {progress, watchlist, recommended}. */
  function traktPicks(lists, done) {
    var out = {progress: [], watchlist: {movie: [], tv: []}, recommended: {movie: [], tv: []}};
    if (!lists) { done(out); return; }
    // shortcut: every Trakt title is looked up again at each fetch (no reuse of the last list's details), about 20 requests
    function lookup(key, tag, mine, into, next) {
      var cut = key.indexOf(':'), p = {id: parseInt(key.slice(cut + 1), 10), kind: key.slice(0, cut), title: '', backdrop: '', poster: '',
        meta: '', app: null, detailed: false, tag: tag, mine: mine};
      details(p, function (err) {
        if (!err && p.app && p.backdrop) into.push(p);
        next(!err && !!p.app && !!p.backdrop);
      });
    }
    function progressTag(pr) {
      return pr.season === 0 ? tr('Continue watching')
        : pr.paused ? trf('Continue: S{s} E{e}', {s: pr.season, e: pr.episode}) : trf('Up next: S{s} E{e}', {s: pr.season, e: pr.episode});
    }
    var few = Math.floor(TRAKT_MAX * 2 / 5), count = {movie: 0, tv: 0};
    each(lists.progress, function (pr, next) {
      var kind = pr.key.indexOf('movie:') === 0 ? 'movie' : 'tv';
      if (count[kind] >= few) { next(); return; }
      lookup(pr.key, progressTag(pr), PROGRESS, out.progress, function (ok) { if (ok) count[kind]++; next(); });
    }, function () {
      var share = Math.floor((TRAKT_MAX - out.progress.length + 1) / 2), wl = out.watchlist, rec = out.recommended;
      // Each title costs a request: once a kind has enough, the rest aren't looked up.
      function fill(keys, tag, into, room, next) {
        each(keys, function (k, n) {
          if (!room() || lists.watched[k]) { n(); return; }
          lookup(k, tag, LIKED, into, function () { n(); });
        }, next);
      }
      fill(lists.watchlist.movie, tr('On your watchlist'), wl.movie, function () { return wl.movie.length < share; }, function () {
        fill(lists.watchlist.show, tr('On your watchlist'), wl.tv, function () { return wl.tv.length < share; }, function () {
          fill(lists.recommended.movie, tr('Recommended on Trakt'), rec.movie, function () { return wl.movie.length + rec.movie.length < share; }, function () {
            fill(lists.recommended.show, tr('Recommended on Trakt'), rec.tv, function () { return wl.tv.length + rec.tv.length < share; }, function () {
              done(out);
            });
          });
        });
      });
    });
  }

  function fetchList(done) {
    withTrakt(function (lists) { fetchTmdb(lists, done); });
  }

  function fetchTmdb(lists, done) {
    var watched = lists ? lists.watched : {};
    tmdb('/watch/providers/movie?language=' + lang() + '&watch_region=' + REGION, function (err, res) {
      if (err) { done(err); return; }
      var ids = [], found = [], candidates = [], apps = {};
      // The TV's other apps by name: a service SERVICES doesn't know is theirs when the names are the same.
      for (var a = 0; a < installed.length; a++) {
        var label = plain(installed[a].title);
        if (label && !NOT_BY_NAME.test(label) && !knownApp(installed[a])) apps[label] = installed[a];
      }
      for (var i = 0; res.results && i < res.results.length; i++) {
        var r0 = res.results[i], s = builtin(r0.provider_name, r0.provider_id);
        if (s) { if (usable(s[1])) ids.push(r0.provider_id); }
        else if (apps[plain(r0.provider_name)]) candidates.push({id: r0.provider_id, name: r0.provider_name, app: apps[plain(r0.provider_name)]});
      }
      each(candidates, function (c, next) {
        // A name that only rents or buys waits until it has titles.
        hasTitles(c.id, function (yes) {
          if (yes) {
            var row = [plain(c.name), 'app:' + c.app.id, null, null, c.app.title];
            found.push(row);
            if (!Prefs.serviceOff(row[1])) ids.push(c.id);   // one found just now starts off
          }
          next();
        });
      }, function () {
        byName = found;
        store('byName', found);
        if (!ids.length) { done(new Error("none of the TV's streaming apps are on TMDB (or switched on in Picks from)")); return; }
        fetchWith(ids, watched, lists, done);
      });
    });
  }

  function fetchWith(ids, watched, lists, done) {
    var common = '&language=' + lang() + '&watch_region=' + REGION + '&with_watch_monetization_types=flatrate&include_adult=false'
        + '&sort_by=popularity.desc&with_watch_providers=' + encodeURIComponent(ids.join('|'))
        + (Prefs.hideAnimation() ? '&without_genres=' + ANIMATION : '');
    var hot = {movie: [], tv: []}, fresh = {movie: [], tv: []};
    each(['movie', 'tv'], function (kind, next) {
      tmdb('/trending/' + kind + '/week?language=' + lang(), function (e, r) {
        var candidates = [];
        for (var j = 0; !e && j < r.results.length && j < 16; j++) addPick(candidates, r.results[j], kind);
        // Trending is only kept when it's on one of the TV's apps: the details say where.
        each(candidates, function (p, n) {
          if (watched[keyOf(p)]) { n(); return; }
          details(p, function (de) { if (!de && p.app) hot[kind].push(p); n(); });
        }, next);
      });
    }, function () {
      tmdb('/discover/movie?vote_count.gte=30&primary_release_date.gte=' + day(-365) + '&primary_release_date.lte=' + day(0) + common, function (e1, r1) {
        for (var j = 0; !e1 && j < r1.results.length; j++) addPick(fresh.movie, r1.results[j], 'movie');
        tmdb('/discover/tv?vote_count.gte=20&air_date.gte=' + day(-90) + '&air_date.lte=' + day(0) + common, function (e2, r2) {
          for (var k = 0; !e2 && k < r2.results.length; k++) addPick(fresh.tv, r2.results[k], 'tv');
          function unwatched(p) { return !watched[keyOf(p)]; }
          fresh.movie = fresh.movie.filter(unwatched);
          fresh.tv = fresh.tv.filter(unwatched);
          traktPicks(lists, function (mine) {
            // Trakt's (in progress, the watchlist, the recommendations), then trending and the new releases; movies and
            // shows alternating, without repeats.
            var list = [], seen = {}, i;
            for (i = 0; i < mine.progress.length; i++) {
              if (!seen[keyOf(mine.progress[i])]) { seen[keyOf(mine.progress[i])] = true; list.push(mine.progress[i]); }
            }
            alternate(list, seen, mine.watchlist.movie, mine.watchlist.tv, TRAKT_MAX);
            alternate(list, seen, mine.recommended.movie, mine.recommended.tv, TRAKT_MAX);
            var ours = list.length;
            alternate(list, seen, hot.movie, hot.tv, ours + 24);
            alternate(list, seen, fresh.movie, fresh.tv, ours + 24);
            if (!list.length) { done(new Error('TMDB returned no recommendations')); return; }
            picks = list;
            done(null);
          });
        });
      });
    });
  }

  /** Signed in to Trakt: every 10 minutes one small request asks whether the account changed (marked watched, the watchlist). */
  function refreshRecs() {
    if (!KEY || !Prefs.picks() || fetchingRecs || !installed.length) return;
    var t = Date.now();
    if (traktSignedIn() && sourceStamp() === stamp && traktSeen && (t - traktCheckedAt > TRAKT_EVERY || t < traktCheckedAt)) {
      traktCheckedAt = t;
      fetchingRecs = true;
      traktGet('/sync/last_activities', function (err, o) {
        fetchingRecs = false;
        if (!err && o && o.all && o.all !== traktSeen) listAt = 0;   // the account changed: the list is made again
        refreshNow();
      });
      return;
    }
    refreshNow();
  }

  /** Fetches the list when stale (6 h, a new period of the day, language, key, apps or account), then this hour's details. */
  function refreshNow() {
    if (!KEY || !Prefs.picks() || fetchingRecs || !installed.length) return;
    var t = Date.now(), p = hourPeriod(new Date()), st = sourceStamp();
    if (st === stamp && failedAt && t - failedAt < 10 * 60000 && t >= failedAt) return;
    var stale = st !== stamp || p !== period || t - listAt > 6 * 3600000 || t < listAt || !picks.length || listLang !== I18N.lang;
    var wanted = all(), missing = false;
    for (var i = 0; i < wanted.length; i++) missing = missing || !wanted[i].detailed;
    if (!stale && !missing) return;
    fetchingRecs = true;
    stamp = st;
    function finish(err) {
      fetchingRecs = false;
      if (err) { recsError = err.message; failedAt = Date.now(); } else { recsError = ''; failedAt = 0; }
      saveRecs();
      changed();
    }
    function detailWanted() {
      var todo = all().filter(function (x) { return !x.detailed; });
      each(todo, function (x, next) { details(x, function () { next(); }); }, function () { finish(null); });
    }
    if (stale) {
      fetchList(function (err) {
        if (err) { finish(err); return; }
        listAt = Date.now();
        period = p;
        listLang = I18N.lang;
        detailWanted();
      });
    } else {
      detailWanted();
    }
  }

  /** This hour's picks for the three tabs, without repeats (the screensaver shows them too). */
  function all() {
    var out = [], seen = {}, kinds = [null, 'movie', 'tv'];
    for (var k = 0; k < kinds.length; k++) {
      var list = now(kinds[k]);
      for (var i = 0; i < list.length; i++) if (!seen[keyOf(list[i])]) { seen[keyOf(list[i])] = true; out.push(list[i]); }
    }
    return out;
  }

  // MARK: - Immich: your own photos on the screensaver, from your server (immich_server), with the key typed on the TV

  var IMMICH_EVERY = 6 * 3600000, IMMICH_COUNT = 40, IMMICH_MIN_SIDE = 1080;
  var photoCache = stored('immich') || {};   // {ids, at, stamp}: the ids only, the key never leaves Prefs
  var fetchingPhotos = false, photoFailedAt = 0, albums = [];

  function immichServer() { return CONFIG.immichServer || ''; }
  function immichOn() { return !!immichServer() && !!Prefs.immichKey(); }
  function photoStamp() { return Prefs.immichKey().slice(-6) + ':' + Prefs.photoSource() + ':' + Prefs.photoAlbum(); }

  /** A request to the server with the key; never followed to another host (XHR would send the key along). */
  function immich(method, path, key, body, done) {
    send(method, immichServer() + path, {'x-api-key': key, Accept: 'application/json', 'Content-Type': 'application/json'}, body, done);
  }

  /** Whether the server takes this key (and the albums, to pick from): done(error), with error.rejected when it said no. */
  function checkImmichKey(key, done) {
    immich('GET', '/api/albums', key, null, function (status, text) {
      var list = status === 200 ? parse(text) : null;
      if (!list) {
        var err = new Error(status ? 'HTTP ' + status : 'no connection');
        err.rejected = status === 401 || status === 403;
        done(err);
        return;
      }
      readAlbums(list);
      done(null);
    });
  }

  function readAlbums(list) {
    albums = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].assetCount > 0) albums.push({id: String(list[i].id), name: String(list[i].albumName || '')});
    }
    albums.sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
  }

  function loadAlbums() {
    if (!immichOn() || albums.length) return;
    checkImmichKey(Prefs.immichKey(), function (err) { if (!err) changed(); });
  }

  /** A random choice of the server's photos every 6 hours (or of one album), the large ones only. */
  function refreshPhotos() {
    if (!immichOn() || Prefs.photoSource() === 'default' || fetchingPhotos) return;
    var t = Date.now(), st = photoStamp();
    var fresh = photoCache.stamp === st && photoCache.ids && photoCache.ids.length && t >= photoCache.at && t - photoCache.at < IMMICH_EVERY;
    if (fresh || (photoFailedAt && t >= photoFailedAt && t - photoFailedAt < 30 * 60000 && photoCache.stamp === st)) return;
    var query = {size: IMMICH_COUNT * 2, type: 'IMAGE', withExif: true};
    if (Prefs.photoSource() === 'album' && Prefs.photoAlbum()) query.albumIds = [Prefs.photoAlbum()];
    fetchingPhotos = true;
    immich('POST', '/api/search/random', Prefs.immichKey(), query, function (status, text) {
      fetchingPhotos = false;
      var found = status === 200 ? parse(text) : null, ids = [];
      for (var i = 0; found && i < found.length && ids.length < IMMICH_COUNT; i++) {
        var a = found[i], exif = a.exifInfo, w = exif && exif.exifImageWidth, h = exif && exif.exifImageHeight;
        if (a.type !== 'IMAGE' || !/^[0-9a-fA-F-]{8,64}$/.test(a.id)) continue;
        if (w > 0 && h > 0 && Math.min(w, h) < IMMICH_MIN_SIDE) continue;
        ids.push(a.id);
      }
      if (!ids.length) { photoFailedAt = Date.now(); return; }   // the photos from before stay
      photoFailedAt = 0;
      photoCache = {ids: ids, at: Date.now(), stamp: st};
      store('immich', photoCache);
      changed();
    });
  }

  /** The screensaver's photos from Immich ([{src}]), or none (not set up, or the picks' photos picked). */
  function immichPhotos() {
    if (!immichOn() || Prefs.photoSource() === 'default' || photoCache.stamp !== photoStamp() || !photoCache.ids) return [];
    var out = [], base = immichServer() + '/api/assets/', tail = '/thumbnail?size=preview&apiKey=' + encodeURIComponent(Prefs.immichKey());
    for (var i = 0; i < photoCache.ids.length; i++) out.push({src: base + photoCache.ids[i] + tail, title: ''});
    return out;
  }

  // MARK: - Formatting

  function fmt(v, digits) {
    // Old WebKit (Tizen 2) has no Intl: toLocaleString ignores its options and prints every digit, without failing.
    // English separators there; a per-language table if someone asks.
    if (typeof Intl === 'undefined') return I18N.digits(v.toFixed(digits).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
    try { return v.toLocaleString(I18N.locale(), {minimumFractionDigits: digits, maximumFractionDigits: digits}); } catch (e) { return I18N.digits(v.toFixed(digits)); }
  }

  var SYMBOLS = {USD: '$', BRL: 'R$ ', EUR: '€', GBP: '£', JPY: '¥'};

  return {
    COINS: COINS,
    get city() { return Prefs.city(); },
    currency: CURRENCY,
    onChange: function (fn) { listeners.push(fn); },
    setApps: function (apps) { installed = apps; },
    appFor: appFor,
    titleLink: titleLink,
    usable: usable,
    services: services,
    refresh: function () { refreshWeather(); refreshAir(); refreshPrices(); refreshRaces(); refreshRecs(); refreshPhotos(); },
    settingsChanged: function () { pricesAt = 0; refreshPrices(); changed(); },
    findCity: findCity,
    /** Another city picked: its weather now (none shown until it comes). */
    cityChanged: function () { weather = null; weatherAt = 0; air = null; airAt = 0; airTried = 0; refreshWeather(); refreshAir(); changed(); },
    get weather() { return weather; },
    get air() { return air; },
    rainIn: rainIn,
    get weatherAt() { return weatherAt; },
    prices: prices,
    changes: changes,
    get pricesAt() { return pricesAt; },
    activeCoins: activeCoins,
    /** The Formula 1 season: [{round, season, name, date, at, city, country, podium: [{p, code, name, team, teamName}], sessions: [{k, at}]}], or null. */
    get races() { return races; },
    /** Bumped each time a new season arrives, so the row is drawn again. */
    get racesVersion() { return racesVersion; },
    raceResults: raceResults,
    teamColor: function (id) { return TEAMS[id] || '#8E8E93'; },
    /** Trakt (a Client ID in config.properties): the sign-in's state for Settings, and its two actions. */
    traktAvailable: function () { return !!traktId(); },
    traktSignedIn: traktSignedIn,
    traktUser: function () { return trakt.user || ''; },
    traktCode: function () { return traktBusy ? traktCode : null; },
    traktUrl: function () { return traktUrl; },
    traktBusy: function () { return traktBusy; },
    traktMessage: function () { return traktMessage; },
    traktSignIn: traktSignIn,
    traktSignOut: traktSignOut,
    immichServer: immichServer,
    immichKey: checkImmichKey,
    /** A key typed (or removed): the albums and the photos come again with it. */
    immichChanged: function () { albums = []; photoFailedAt = 0; loadAlbums(); refreshPhotos(); changed(); },
    immichAlbums: function () { loadAlbums(); return albums; },
    immichPhotos: immichPhotos,
    hasKey: function () { return !!KEY; },
    checkKey: checkKey,
    /** A key typed (or removed) on the TV: the picks come again with it, or go. */
    keyChanged: function () { KEY = Prefs.tmdbKey(); recsError = ''; failedAt = 0; refreshRecs(); changed(); },
    recsError: function () { return recsError; },
    picks: now,
    showcase: all,
    image: function (path, size) { return path ? 'https://image.tmdb.org/t/p/' + (size || 'w1280') + path : ''; },

    /** Night at the location: from sunset to sunrise (the last forecast; without one, 6:00 and 18:00). */
    isNight: function (at) {
      var theme = Prefs.theme();
      if (theme === 'dark') return true;
      if (theme === 'light') return false;
      var d = new Date(at), mins = d.getHours() * 60 + d.getMinutes();
      function hm(t, fallback) { if (!t) return fallback; var x = new Date(t); return x.getHours() * 60 + x.getMinutes(); }
      var rise = hm(weather && weather.sunrise, 360), set = hm(weather && weather.sunset, 1080);
      return mins < rise || mins >= set;
    },

    compact: function (v) {
      if (isNaN(v)) return '—';
      if (v >= 1000000) return fmt(v / 1000000, 2) + 'M';
      if (v >= 10000) return fmt(v / 1000, 1) + 'k';
      if (v >= 1000) return fmt(v / 1000, 2) + 'k';
      if (v >= 100) return fmt(v, 0);
      return fmt(v, 2);
    },
    money: function (v) {
      var s = SYMBOLS[CURRENCY] || CURRENCY + ' ';
      if (isNaN(v)) return s + '—';
      return s + (v >= 1000 ? fmt(v, 0) : fmt(v, 2));
    },
    change: function (v) { return isNaN(v) ? '' : (v >= 0 ? '+' : '−') + fmt(Math.abs(v), 1) + '%'; },
    degrees: function (v) {
      if (v === undefined || v === null || isNaN(v)) return '—';
      var unit = Prefs.temperature();
      var f = unit === 'F' || (unit === 'auto' && Place.fahrenheit);
      return I18N.digits(Math.round(f ? v * 9 / 5 + 32 : v)) + '°';
    },
    /** "3 PM", "15:00", "15 Uhr": the hourly forecast. */
    hour: function (at) { return formatDate('format|h a', at); },
    /** "Seg", "Mon", "Lun", "Mo", "Пн": the short day of the week, capitalized and without the abbreviation's dot. */
    weekday: function (at) {
      var s = formatDate('format|EEE', at).replace(/\.$/, '');
      return s.charAt(0).toUpperCase() + s.substring(1);
    },
    /** "5:21 AM", "05:21": the clock, sunrise and sunset. */
    time: function (at) { return formatDate('format|h:mm a', at); },
    /** "12 min ago" when the data is old (no internet), or empty. */
    staleness: function (at, every) {
      if (!at) return '';
      var age = Date.now() - at;
      if (age < every * 2) return '';
      var m = Math.floor(age / 60000), h = Math.floor(m / 60);
      return m < 60 ? trf('{n} min ago', {n: m}) : trf('{n} h ago', {n: h});
    },
    condition: function (code, day) {
      if (code === undefined || code === null || code < 0) return '';
      if (code === 0) return day ? tr('Clear') : tr('night|Clear');
      if (code === 1) return day ? tr('Mostly Sunny') : tr('Mostly Clear');
      if (code === 2) return tr('Partly Cloudy');
      if (code === 3) return tr('Cloudy');
      if (code === 45 || code === 48) return tr('Fog');
      if (code >= 51 && code <= 57) return tr('Drizzle');
      if (code === 65 || code === 67 || code === 82) return tr('Heavy Rain');
      if ((code >= 71 && code <= 77) || code === 85 || code === 86) return tr('Snow');
      if (code >= 95) return tr('Thunderstorms');
      return tr('Rain');
    },
    symbol: function (code, day) {
      if (code <= 1) return day ? 'sunny' : 'clear_night';
      if (code === 2) return day ? 'partly_cloudy_day' : 'partly_cloudy_night';
      if (code === 3) return 'cloud';
      if (code === 45 || code === 48) return 'foggy';
      if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snowflake';
      if (code >= 95) return 'thunderstorm';
      return 'rainy';
    },
    coinName: function (i) { return i === 3 ? tr('Dollar') : ['Bitcoin', 'Ethereum', 'Solana'][i]; }
  };
})();
