/* 민왕 게임 공방 · 공통 (저장·불러오기, 기기 ID, 테마, 알림)
   - 이름·연락처는 모으지 않아요. 기기별 익명 ID(mw_vid, 민왕게임월드와 같은 값)와 별명만 써요.
   - DB는 Supabase(iux-cloud)의 mk_ 함수로만 드나들어요. → supabase/maker.sql */
(function () {
  'use strict';
  var SB_URL = 'https://flrdiplgoeyuvffwxvhq.supabase.co', SB_KEY = 'sb_publishable_2ksFf_0qhrfq513RhbyEdA_dmGoJNb5';
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch (e) { return null } }
  function rid(n) { var s = '', c = 'abcdefghijkmnpqrstuvwxyz23456789'; for (var i = 0; i < n; i++) s += c[Math.random() * c.length | 0]; return s }
  var vid = ls('mw_vid'); if (!vid) { vid = 'v' + rid(15); ls('mw_vid', vid) }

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
    too_many: '오늘은 많이 만들었어요. 내일 다시 해 봐요!', no_game: '게임을 찾을 수 없어요.'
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
  function card(g) {
    var th = MKE.thumb(g.tpl, g.cfg);
    return '<a class="card" href="play.html?g=' + encodeURIComponent(g.id) + '">' +
      '<div class="th" style="background:' + th.css + '">' + th.emo.map(function (e) { return '<span>' + e + '</span>' }).join('') +
      '<span class="go"><i data-lucide="play"></i></span></div>' +
      '<h3>' + esc(g.title) + '</h3><p>' + esc(g.nick) + ' · ' + esc(MKE.TPL[g.tpl].name) + '</p>' +
      '<div class="st"><span><i data-lucide="heart"></i>' + (g.likes | 0) + '</span><span><i data-lucide="play"></i>' + (g.plays | 0) + '</span><span><i data-lucide="shuffle"></i>' + (g.remixes | 0) + '</span></div></a>';
  }
  function playUrl(id) { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'play.html?g=' + id }
  function qr(el, text) {
    try { var q = qrcode(0, 'M'); q.addData(text); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) } catch (e) { el.style.display = 'none' }
  }

  theme();
  document.addEventListener('DOMContentLoaded', function () {
    theme();
    var b = document.getElementById('themeBtn');
    if (b) b.addEventListener('click', function () { theme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark') });
    icons();
  });
  window.MK = { vid: vid, rpc: rpc, why: why, isBad: isBad, esc: esc, icons: icons, toast: toast, ls: ls, copy: copy, card: card, playUrl: playUrl, qr: qr };
})();
