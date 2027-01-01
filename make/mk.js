/* 민왕 게임 공방 · 공통 (저장·불러오기, 기기 ID, 테마, 알림)
   - 이름·연락처는 모으지 않아요. 기기별 익명 ID(mw_vid, 민왕게임월드와 같은 값)와 별명만 써요.
   - DB는 Supabase(iux-cloud)의 mk_ 함수로만 드나들어요. → supabase/maker.sql */
(function () {
  'use strict';
  var SB_URL = 'https://flrdiplgoeyuvffwxvhq.supabase.co', SB_KEY = 'sb_publishable_2ksFf_0qhrfq513RhbyEdA_dmGoJNb5';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch (e) { return null } }
  function rid(n) { var s = '', c = 'abcdefghijkmnpqrstuvwxyz23456789'; for (var i = 0; i < n; i++) s += c[Math.random() * c.length | 0]; return s }
  var vid = ls('mw_vid'); if (!vid) { vid = 'v' + rid(15); ls('mw_vid', vid) }

  // 로그인 모드: 열쇠(tok)와 내 정보(me)를 이 기기에 넣어 둬요. 없으면 게스트 모드예요.
  var tok = ls('mk_tok'), me = null; try { me = JSON.parse(ls('mk_me') || 'null') } catch (e) { }
  if (!tok) me = null;
  function setSession(s2) {
    tok = s2 && s2.tok ? s2.tok : (s2 ? tok : null);
    me = s2 ? { id: s2.id, nick: s2.nick, avatar: s2.avatar } : null;
    ls('mk_tok', tok); ls('mk_me', me ? JSON.stringify(me) : null);
  }
  function auth(fn, args) {
    args = args || {}; args.p_tok = tok;
    return rpc(fn, args).catch(function (e) { if (e.code === 'no_login') { setSession(null) } throw e });
  }

  function rpc(fn, args) {
    return fetch(SB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null } catch (e) { }
          if (!r.ok) { var er = new Error((j && j.message) || ('rpc ' + r.status)); er.code = j && j.message; throw er }
          return j;
        });
      });
  }
  var MSG = {
    bad_word: '제목이나 별명에 쓸 수 없는 말이 있어요. 다른 말로 바꿔 주세요.',
    bad_title: '제목은 1~24글자로 써 주세요.', bad_nick: '별명은 1~10글자로 써 주세요.',
    too_many: '오늘은 많이 했어요. 내일 다시 해 봐요!', no_game: '게임을 찾을 수 없어요.',
    no_login: '로그인이 필요해요.', bad_pin: '비밀번호는 숫자 4~6자리로 정해 주세요.', bad_login: '친구 코드나 비밀번호가 맞지 않아요.',
    locked: '여러 번 틀렸어요. 10분 뒤에 다시 해 주세요.', self: '나에게는 친구 신청을 할 수 없어요.', no_user: '그런 친구 코드는 없어요.',
    not_friend: '친구가 된 뒤에 이야기할 수 있어요.', no_contact: '전화번호, 주소, 링크, 다른 앱 이야기는 보낼 수 없어요.',
    slow: '조금 천천히 보내 주세요.', bad_txt: '1~200글자로 써 주세요.', bad_code: '코드가 비어 있어요.', too_big: '작품이 너무 커요. 600,000글자까지 올릴 수 있어요.',
    bad_link: '작품 주소를 다시 확인해 주세요.', bad_avatar: '다른 그림을 골라 주세요.'
  };
  function why(e) { return MSG[e && e.code] || '지금은 연결이 잘 안 돼요. 잠시 뒤에 다시 해 주세요.' }

  // 올리기 전에 한 번 더 걸러요 (서버에서도 걸러요)
  var BAD = ['시발', '씨발', '씨바', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새', '새끼', '좆', '존나', '졸라', '지랄', 'ㅈㄹ', '미친놈', '미친년', '꺼져', '죽어', '죽여', '자살', '섹스', '야동', 'fuck', 'shit', 'sex', 'bitch', 'porn'];
  function isBad(t) { t = String(t || '').toLowerCase().replace(/[\s.\-_*!?~,]/g, ''); return BAD.some(function (w) { return t.indexOf(w) >= 0 }) }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function icons() { try { if (window.lucide) lucide.createIcons() } catch (e) { } }
  var tt;
  function toast(m) {
    var el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el) }
    el.textContent = m; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('on') }, 2200);
  }
  function theme(set) {
    var t = set || ls('mk_theme') || 'dark';
    if (set) ls('mk_theme', set);
    document.documentElement.setAttribute('data-theme', t);
    var b = document.getElementById('themeBtn'); if (b) { b.innerHTML = '<i data-lucide="' + (t === 'dark' ? 'sun' : 'moon') + '"></i>'; icons() }
    return t;
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true }, function () { return false });
    return Promise.resolve(false);
  }
  var KIND = {
    js: { name: '자바스크립트', emo: '⌨️', css: 'linear-gradient(160deg,#f7df1e,#c9a800)' },
    html: { name: 'AI 작품', emo: '🤖', css: 'linear-gradient(160deg,#7c4dff,#1ed760)' },
    scratch: { name: '스크래치', emo: '🧩', css: 'linear-gradient(160deg,#ffab19,#ff6680)' },
    entry: { name: '엔트리', emo: '🧱', css: 'linear-gradient(160deg,#4f80ff,#00b6b1)' }
  };
  function kindName(t) { return KIND[t] ? KIND[t].name : (MKE.TPL[t] ? MKE.TPL[t].name : '') }
  function known(t) { return !!(KIND[t] || MKE.TPL[t]) }
  function card(g) {
    var th = KIND[g.tpl] ? { css: KIND[g.tpl].css, emo: [KIND[g.tpl].emo] } : MKE.thumb(g.tpl, g.cfg);
    return '<a class="card" href="play.html?g=' + encodeURIComponent(g.id) + '">' +
      '<div class="th" style="background:' + th.css + '">' + th.emo.map(function (e) { return '<span>' + e + '</span>' }).join('') +
      '<span class="go"><i data-lucide="play"></i></span></div>' +
      '<h3>' + esc(g.title) + '</h3><p>' + esc(g.nick) + ' · ' + esc(kindName(g.tpl)) + (g.listed === false ? ' · 친구 공개' : '') + '</p>' +
      '<div class="st"><span><i data-lucide="heart"></i>' + (g.likes | 0) + '</span><span><i data-lucide="play"></i>' + (g.plays | 0) + '</span><span><i data-lucide="shuffle"></i>' + (g.remixes | 0) + '</span></div></a>';
  }
  // 민왕월드 게임 카드 (make/mw.js의 목록)
  function mw(id) { return (window.MKW || []).filter(function (g) { return g.id === id })[0] || null }
  function mwCard(g) {
    var bg = g.th ? 'background:#222 url(../thumbs/' + g.id + '.webp) center/cover' : 'background:linear-gradient(160deg,#ff6a13,#ffb347)';
    return '<a class="card" href="play.html?m=' + g.id + '"><div class="th" style="' + bg + '">' + (g.th ? '' : '<span>' + g.e + '</span>') +
      '<span class="go"><i data-lucide="play"></i></span></div><h3>' + esc(g.t) + '</h3><p>민왕 · 민왕월드</p>' +
      '<div class="st"><span>' + esc(g.g) + '</span>' + (g.copy ? '<span><i data-lucide="copy"></i>복사 가능</span>' : '') + '</div></a>';
  }
  function playUrl(id) { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'play.html?g=' + id }
  function qr(el, text) {
    try { var q = qrcode(0, 'M'); q.addData(text); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) } catch (e) { el.style.display = 'none' }
  }

  /* 코딩 작품을 돌리는 격리된 틀.
     - sandbox(allow-same-origin 없음): 작품 코드는 이 사이트의 저장값·로그인 열쇠를 읽지 못해요.
     - CSP: 정해진 CDN에서 스크립트만 받고, 다른 곳으로는 아무것도 보내지 못해요. */
  var CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com https://esm.sh; " +
    "style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; font-src data: https://fonts.gstatic.com https://cdn.jsdelivr.net; " +
    "img-src data: blob:; media-src data: blob:; connect-src https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com https://esm.sh; worker-src blob:; form-action 'none'; base-uri 'none'";
  // 격리된 틀에서는 저장 기능이 막혀 있어서, 저장을 쓰는 게임이 멈추지 않게 임시 저장소를 넣어 줘요(창을 닫으면 사라져요).
  var SHIM = '<script>(function(){function M(){var d={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}' +
    'try{window.localStorage.getItem("x")}catch(e){try{Object.defineProperty(window,"localStorage",{configurable:true,value:M()});Object.defineProperty(window,"sessionStorage",{configurable:true,value:M()})}catch(e2){}}})();<\/script>';
  var HEAD = '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">' + SHIM;
  function wrapHtml(html) {
    html = String(html || '');
    var m = html.match(/^\s*<!doctype[^>]*>/i);
    return m ? m[0] + HEAD + html.slice(m[0].length) : '<!doctype html>' + HEAD + html;
  }
  function wrapJs(code) {
    return '<!doctype html>' + HEAD + '<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<style>html,body{margin:0;height:100%;background:#111;color:#fff;font-family:sans-serif;overflow:hidden}canvas{display:block;width:100%;height:100%;object-fit:contain;touch-action:none}' +
      '#err{position:fixed;left:0;right:0;bottom:0;background:#b3261e;color:#fff;padding:10px 12px;font-size:14px;white-space:pre-wrap;display:none}</style></head><body>' +
      '<canvas id="game" width="480" height="320"></canvas><div id="err"></div>' +
      '<script>window.onerror=function(m,s,l){var e=document.getElementById("err");e.style.display="block";e.textContent="코드에 문제가 있어요"+(l?" ("+(l)+"번째 줄 근처)":"")+"\\n"+m;};<\/script>' +
      '<script>\n' + String(code || '').replace(/<\/script/gi, '<\\/script') + '\n<\/script></body></html>';
  }
  function pid(kind, text) {
    text = String(text || '').trim(); var m;
    if (kind === 'scratch') { m = text.match(/projects\/(\d{1,12})/) || text.match(/^(\d{1,12})$/) }
    else { m = text.match(/(?:project|iframe|ws)\/([0-9a-f]{24})/i) || text.match(/^([0-9a-f]{24})$/i) }
    return m ? m[1].toLowerCase() : null;
  }
  function frame(kind, data) {
    var f = document.createElement('iframe');
    f.setAttribute('allow', 'fullscreen; gamepad'); f.title = '작품 화면';
    if (kind === 'js' || kind === 'html') {
      f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock');
      f.srcdoc = kind === 'js' ? wrapJs(data) : wrapHtml(data);
    } else if (kind === 'scratch') f.src = 'https://scratch.mit.edu/projects/' + encodeURIComponent(data) + '/embed';
    else if (kind === 'entry') f.src = 'https://playentry.org/iframe/' + encodeURIComponent(data);
    return f;
  }
  function openUrl(kind, id) { return kind === 'scratch' ? 'https://scratch.mit.edu/projects/' + id : 'https://playentry.org/project/' + id }

  // 위쪽 줄에 친구·내 정보 버튼을 넣어요
  function nav() {
    var t = document.getElementById('themeBtn'); if (!t || document.getElementById('navMe')) return;
    var a = document.createElement('a'); a.className = 'ib'; a.id = 'navFr'; a.href = 'friends.html'; a.setAttribute('aria-label', '친구와 채팅');
    a.innerHTML = '<i data-lucide="users"></i><span class="dotn" id="navDot" hidden></span>';
    var b = document.createElement('a'); b.id = 'navMe'; b.href = 'me.html';
    if (me) { b.className = 'ib av'; b.textContent = me.avatar; b.setAttribute('aria-label', '내 정보 (' + me.nick + ')') }
    else { b.className = 'btn sec sm'; b.innerHTML = '<i data-lucide="log-in"></i><span class="t">로그인</span>'; b.setAttribute('aria-label', '로그인') }
    t.parentNode.insertBefore(a, t); t.parentNode.insertBefore(b, t); icons();
    if (me) auth('mk_me').then(function (r) {
      if (!r) return; setSession(r); b.textContent = r.avatar;
      var n = (r.unread | 0) + (r.reqs | 0), d = document.getElementById('navDot'); if (n > 0) { d.hidden = false; d.textContent = n > 9 ? '9+' : n }
    }).catch(function (e) { if (e.code === 'no_login') location.reload() });
  }

  theme();
  document.addEventListener('DOMContentLoaded', function () {
    nav();
    theme();
    var b = document.getElementById('themeBtn');
    if (b) b.addEventListener('click', function () { theme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark') });
    icons();
  });
  window.MK = { vid: vid, rpc: rpc, auth: auth, setSession: setSession, me: function () { return me }, KIND: KIND, kindName: kindName, known: known, frame: frame, pid: pid, openUrl: openUrl, mw: mw, mwCard: mwCard, why: why, isBad: isBad, esc: esc, icons: icons, toast: toast, ls: ls, copy: copy, card: card, playUrl: playUrl, qr: qr };
})();
