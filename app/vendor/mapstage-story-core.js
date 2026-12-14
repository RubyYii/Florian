/*
 * Selected timing, camera and validation functions from MapStage.
 * https://github.com/hopechen067/MapStage/blob/de55c81d1aa3f2ada429a1c3d5eb920a74e4c36a/mapstage/tuner/assets/mapstage-story.js
 * Extracted lines 33-39, 66-68, 256-551. Local wrapper omits the renderer
 * and optional vector basemap module. No network access is required.
 *
MIT License

Copyright (c) 2026 MapStage contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(function(){
  'use strict';
  var DEFAULT_MOVE = 2.2;
  var LIMITS = { primary: 1, reaction: 2, active: 2, names: 2 };
  var ROLES = ['primary', 'reaction', 'background', 'residual', 'callout'];
  var SIDES = ['red', 'enemy', 'ally', 'neutral'];
  var TIERS = ['capital', 'large', 'medium', 'small', 'pass', 'station', 'ordos'];
  var CARD_KINDS = ['place', 'name', 'stamp', 'pair', 'table', 'photo', 'telegram', 'doc'];
  var CONFIDENCE = ['A', 'B', 'C'];
  function tunerVector() { return null; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function smoothstep(t) { t = clamp01(t); return t * t * (3 - 2 * t); }

  function cameraAt(shots, time) {
    if (!shots.length) return null;
    if (time <= shots[0].t) return pick(shots[0], 0);
    for (var i = 1; i < shots.length; i++) {
      var a = shots[i - 1];
      var b = shots[i];
      var moveStart = b.t - (b.move != null ? b.move : Math.min(DEFAULT_MOVE, b.t - a.t));
      if (time < moveStart) return pick(a, (time - a.t) / Math.max(0.001, moveStart - a.t));
      if (time <= b.t) {
        var k = smoothstep((time - moveStart) / Math.max(0.001, b.t - moveStart));
        var pa = pick(a, 1);
        return {
          center: [lerp(pa.center[0], b.center[0], k), lerp(pa.center[1], b.center[1], k)],
          zoom: lerp(pa.zoom, b.zoom, k),
          pitch: lerp(pa.pitch, b.pitch || 0, k),
          bearing: lerp(pa.bearing, b.bearing || 0, k),
        };
      }
    }
    return pick(shots[shots.length - 1], 1);

    function pick(s, holdT) {
      var h = smoothstep(holdT);
      return {
        center: s.center.slice(),
        zoom: s.zoom + (s.push || 0) * h,
        pitch: (s.pitch || 0) + (s.tilt || 0) * h,
        bearing: s.bearing || 0,
      };
    }
  }

  // ── Story 数据：规范化与时间窗 ────────────────────────────
  function indexById(list) {
    var m = {};
    (list || []).forEach(function (x) { if (x && x.id != null) m[x.id] = x; });
    return m;
  }

  function moveOf(shot) { return shot.move != null ? shot.move : DEFAULT_MOVE; }

  /** 路线上图的时间窗 [from, to)；callout 不上图，返回 null */
  function routeWindow(route, duration) {
    if (route.role === 'callout') return null;
    var d = route.draw || [0, 0];
    var role = route.role || 'primary';
    // residual 画完后一直留到片尾；其余按 hold（缺省 = 画完即收）
    var to = role === 'residual' ? duration + 1 : (route.hold != null ? route.hold : d[1]);
    return [d[0], to];
  }

  function routePoints(route, sitesById) {
    if (route.coords) return route.coords.map(function (c) { return c.slice(); });
    return (route.via || []).map(function (id) { return sitesById[id] ? sitesById[id].lngLat.slice() : null; });
  }

  /** 每个地点在 t 时的三态：active 当句 · normal 讲过 · dim 还没讲到 */
  function labelStates(story, t) {
    var beats = (story.beats || []).slice().sort(function (a, b) { return a.t - b.t; });
    var mentioned = {};
    var later = {};
    var cur = null;
    beats.forEach(function (b) {
      (b.active || []).forEach(function (id) {
        if (b.t <= t) mentioned[id] = true;
        else later[id] = true;
      });
      if (b.t <= t) cur = b;
    });
    var active = {};
    var forcedDim = {};
    if (cur) {
      (cur.active || []).forEach(function (id) { active[id] = true; });
      (cur.dim || []).forEach(function (id) { forcedDim[id] = true; });
    }
    var out = {};
    (story.sites || []).forEach(function (s) {
      if (active[s.id]) out[s.id] = 'active';
      else if (forcedDim[s.id]) out[s.id] = 'dim';
      else if (mentioned[s.id]) out[s.id] = 'normal';
      else out[s.id] = later[s.id] ? 'dim' : 'normal';
    });
    return out;
  }

  /** t 时刻的同屏计数：primary / reaction / active / names */
  function countsAt(story, t) {
    var dur = story.duration;
    var c = { primary: 0, reaction: 0, active: 0, names: 0 };
    (story.routes || []).forEach(function (r) {
      var w = routeWindow(r, dur);
      if (!w || t < w[0] || t >= w[1]) return;
      if (r.role === 'primary' || r.role == null) c.primary++;
      else if (r.role === 'reaction') c.reaction++;
    });
    var st = labelStates(story, t);
    Object.keys(st).forEach(function (id) { if (st[id] === 'active') c.active++; });
    (story.cards || []).forEach(function (k) { if (k.kind === 'name' && t >= k.t0 && t < k.t1) c.names++; });
    return c;
  }

  /** 采样所有时间窗端点，逐区间检查同屏上限（区间内计数恒定） */
  function limitErrors(story) {
    var errs = [];
    var dur = story.duration;
    var pts = { 0: true };
    (story.routes || []).forEach(function (r) {
      var w = routeWindow(r, dur);
      if (w) { pts[w[0]] = true; pts[w[1]] = true; }
    });
    (story.beats || []).forEach(function (b) { pts[b.t] = true; });
    (story.cards || []).forEach(function (k) { pts[k.t0] = true; pts[k.t1] = true; });
    var times = Object.keys(pts).map(Number).filter(function (t) { return t >= 0 && t < dur; }).sort(function (a, b) { return a - b; });
    var seen = {};
    times.forEach(function (t) {
      var c = countsAt(story, t);
      [['primary', '主线路线'], ['reaction', '敌方反应路线'], ['active', '同屏 active 地名'], ['names', '部队名牌']].forEach(function (p) {
        if (c[p[0]] > LIMITS[p[0]] && !seen[p[0]]) {
          seen[p[0]] = true;
          errs.push('t=' + t + 's：' + p[1] + ' 同屏 ' + c[p[0]] + ' 个，上限 ' + LIMITS[p[0]]);
        }
      });
    });
    return errs;
  }

  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function isLngLat(p) { return Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90; }

  /** 返回错误数组（不抛）。空数组 = 通过 */
  function lintStory(story) {
    var errs = [];
    if (!story || typeof story !== 'object') return ['story 必须是对象'];
    if (story.version !== 1) errs.push('version 必须是 1');
    if (!isNum(story.duration) || story.duration <= 0) errs.push('duration 必须是正数（秒）');
    ['sites', 'routes', 'beats', 'shots', 'cards'].forEach(function (k) {
      if (story[k] != null && !Array.isArray(story[k])) errs.push(k + ' 必须是数组');
    });
    if (errs.length) return errs;
    var dur = story.duration;
    var sites = story.sites || [];
    var routes = story.routes || [];
    var siteIds = indexById(sites);
    var routeIds = indexById(routes);

    // 唯一 id
    [['sites', sites], ['routes', routes]].forEach(function (p) {
      var seen = {};
      p[1].forEach(function (x) {
        if (!x.id) errs.push(p[0] + ' 里有条目缺 id');
        else if (seen[x.id]) errs.push(p[0] + ' 里 id 重复：' + x.id);
        seen[x.id] = true;
      });
    });

    // sites
    sites.forEach(function (s) {
      if (!isLngLat(s.lngLat)) errs.push('site ' + s.id + '：lngLat 必须是 [经度, 纬度]');
      if (!s.name) errs.push('site ' + s.id + '：缺 name');
      if (s.tier && TIERS.indexOf(s.tier) < 0) errs.push('site ' + s.id + '：tier 不认识（' + s.tier + '）');
      if (s.confidence && CONFIDENCE.indexOf(s.confidence) < 0) errs.push('site ' + s.id + '：confidence 只能是 A / B / C');
      if (s.confidence === 'C' && s.approx !== true) errs.push('site ' + s.id + '：confidence C 的地点必须 approx: true（不得精确落点）');
    });

    // routes
    routes.forEach(function (r) {
      var tag = 'route ' + r.id + '：';
      var role = r.role || 'primary';
      if (ROLES.indexOf(role) < 0) errs.push(tag + 'role 不认识（' + r.role + '）');
      if (r.side && SIDES.indexOf(r.side) < 0) errs.push(tag + 'side 不认识（' + r.side + '）');
      if ((r.via && r.coords) || (!r.via && !r.coords)) {
        errs.push(tag + 'via 和 coords 二选一');
      } else if (r.via) {
        r.via.forEach(function (id) { if (!siteIds[id]) errs.push(tag + 'via 引用了不存在的地点 ' + id); });
        if (r.via.length < 2) errs.push(tag + 'via 至少两个地点');
      } else if (!Array.isArray(r.coords) || r.coords.length < 2 || !r.coords.every(isLngLat)) {
        errs.push(tag + 'coords 必须是至少两个 [经度, 纬度]');
      }
      if (role !== 'callout' || r.draw) {
        var d = r.draw;
        if (!Array.isArray(d) || d.length !== 2 || !isNum(d[0]) || !isNum(d[1])) {
          if (role !== 'callout') errs.push(tag + 'draw 必须是 [t0, t1]');
        } else {
          if (d[0] < 0 || d[1] > dur || d[0] >= d[1]) errs.push(tag + 'draw ' + JSON.stringify(d) + ' 必须满足 0 ≤ t0 < t1 ≤ duration');
          if (r.hold != null && r.hold < d[1]) errs.push(tag + 'hold (' + r.hold + ') 不能早于画完时刻 ' + d[1]);
          if (r.hold != null && r.hold > dur) errs.push(tag + 'hold (' + r.hold + ') 超出 duration');
        }
      }
    });

    // hold 不越段：同角色（primary / reaction）里，后一段 draw 开始前，前一段必须已收
    ['primary', 'reaction'].forEach(function (role) {
      var list = routes.filter(function (r) { return (r.role || 'primary') === role && Array.isArray(r.draw); })
        .sort(function (a, b) { return a.draw[0] - b.draw[0]; });
      for (var i = 0; i < list.length - 1; i++) {
        var a = list[i];
        var b = list[i + 1];
        var hold = a.hold != null ? a.hold : a.draw[1];
        if (hold > b.draw[0]) {
          errs.push('route ' + a.id + '：hold ' + hold + ' 越进下一段 ' + b.id + ' 的 draw（' + b.draw[0] + '），hold 要按段末收');
        }
      }
    });

    // beats
    (story.beats || []).forEach(function (b, i) {
      if (!isNum(b.t) || b.t < 0 || b.t > dur) errs.push('beats[' + i + ']：t 必须在 0..duration');
      ['active', 'dim'].forEach(function (k) {
        (b[k] || []).forEach(function (id) { if (!siteIds[id]) errs.push('beats[' + i + '].' + k + ' 引用了不存在的地点 ' + id); });
      });
    });

    // shots
    var shots = (story.shots || []);
    shots.forEach(function (s, i) {
      var tag = 'shots[' + i + ']：';
      if (!isNum(s.t) || s.t < 0 || s.t > dur) errs.push(tag + 't 必须在 0..duration');
      if (i > 0 && isNum(s.t) && isNum(shots[i - 1].t) && s.t <= shots[i - 1].t) errs.push(tag + 't 必须严格升序');
      if (s.fit == null && !s.center) errs.push(tag + '需要 fit 或 center/zoom');
      if (typeof s.fit === 'string') {
        var m = /^route:(.+)$/.exec(s.fit);
        if (!m) errs.push(tag + 'fit 字符串必须是 route:<id>');
        else if (!routeIds[m[1]]) errs.push(tag + 'fit 引用了不存在的路线 ' + m[1]);
      } else if (Array.isArray(s.fit)) {
        if (!s.fit.length) errs.push(tag + 'fit 不能为空');
        s.fit.forEach(function (id) { if (!siteIds[id]) errs.push(tag + 'fit 引用了不存在的地点 ' + id); });
      }
      if (s.center && !isLngLat(s.center)) errs.push(tag + 'center 必须是 [经度, 纬度]');
      if (i > 0 && isNum(s.t) && isNum(shots[i - 1].t) && s.t > shots[i - 1].t) {
        var gap = s.t - shots[i - 1].t;
        if (gap < moveOf(s)) errs.push(tag + '与上一镜头只隔 ' + gap.toFixed(2) + 's，小于 move ' + moveOf(s) + 's（一句一动，动完停稳）');
      }
    });

    // cards
    (story.cards || []).forEach(function (k, i) {
      var tag = 'cards[' + i + ']：';
      if (CARD_KINDS.indexOf(k.kind) < 0) errs.push(tag + 'kind 不认识（' + k.kind + '）');
      if (!isNum(k.t0) || !isNum(k.t1) || k.t0 < 0 || k.t1 > dur || k.t0 >= k.t1) errs.push(tag + '时间窗必须满足 0 ≤ t0 < t1 ≤ duration');
      if (!k.text) errs.push(tag + '缺 text');
      var isStrs = function (a) { return Array.isArray(a) && a.length > 0 && a.every(function (x) { return typeof x === 'string'; }); };
      if (k.kind === 'photo' && (typeof k.src !== 'string' || !k.src)) errs.push(tag + 'photo 必须给 src（没有可靠照片就用 name 名牌，不用 AI 生成人像）');
      if (k.kind === 'table') {
        var rows = k.rows;
        if (!Array.isArray(rows) || !rows.length || !rows.every(isStrs)) {
          errs.push(tag + 'table 必须给 rows（非空的字符串行数组）');
        } else {
          var cols = rows[0].length;
          if (!rows.every(function (r) { return r.length === cols; })) errs.push(tag + 'table 每行列数必须一致');
          if (k.header !== undefined && !(isStrs(k.header) && k.header.length === cols)) errs.push(tag + 'table.header 必须是 ' + cols + ' 个字符串');
        }
      }
      if (k.lines !== undefined && !isStrs(k.lines)) errs.push(tag + 'lines 必须是非空的字符串数组');
    });

    // compliance
    var comp = story.compliance;
    if (comp && comp.full) {
      comp.full.forEach(function (w, i) {
        if (!Array.isArray(w) || w.length !== 2 || w[0] < 0 || w[1] > dur || w[0] >= w[1]) errs.push('compliance.full[' + i + ']：必须是 [t0, t1] 且在 duration 内');
      });
    }
    if (comp && comp.tenDash !== undefined && typeof comp.tenDash !== 'boolean') errs.push('compliance.tenDash：必须是 true / false');

    // look
    var look = story.look;
    if (look != null && (typeof look !== 'object' || Array.isArray(look))) errs.push('look 必须是对象');
    else if (look && look.basemap != null) {
      var TV = tunerVector();
      if (look.basemap === 'satellite') errs.push('look.basemap：叙事运行时没有卫星底图，去掉 basemap 即为默认皮肤外观');
      else if (typeof look.basemap !== 'string') errs.push('look.basemap 必须是字符串');
      else if (TV && !TV.BASEMAP_STYLES.some(function (b) { return b.id === look.basemap; })) {
        errs.push('look.basemap 不认识（' + look.basemap + '），可选：' +
          TV.BASEMAP_STYLES.filter(function (b) { return !b.satellite; }).map(function (b) { return b.id; }).join(' / '));
      }
    }

    try {
      errs = errs.concat(limitErrors(story));
    } catch (e) {
      errs.push('同屏上限检查失败（数据结构不完整）：' + e.message);
    }
    return errs;
  }

  /** 渲染前校验：任何一条不过都抛错（error.errors 是数组），不带病出片 */
  function validateStory(story) {
    var errs = lintStory(story);
    if (errs.length) {
      var e = new Error('Story 校验未通过（' + errs.length + ' 条）：\n' + errs.map(function (m, i) { return '  ' + (i + 1) + '. ' + m; }).join('\n'));
      e.name = 'StoryValidationError';
      e.errors = errs;
      throw e;
    }
    return { ok: true, errors: [] };
  }

  const core = { cameraAt, labelStates, validateStory };
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  else window.MapStageCore = core;
})();

