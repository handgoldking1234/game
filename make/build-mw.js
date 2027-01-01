/* 민왕월드 게임 목록(index.html의 GAMES)을 게임 공방용 목록(make/mw.js)으로 옮겨 적어요.
   게임을 추가하거나 설명을 고친 뒤에 저장소 맨 위에서 실행해요:  node make/build-mw.js
   - copy: 공방에서 '복사해서 고치기'를 할 수 있나 (60만 글자 이하이고, 게임 파일 하나로 돌아가는 것만)
   - 빼는 것: NOLIST(공방 목록에 안 올림) */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const a = html.indexOf('var GAMES=['), b = html.indexOf('\n];', a);
if (a < 0 || b < 0) throw new Error('index.html에서 GAMES 목록을 찾지 못했어요');
const GAMES = new Function(html.slice(a, b + 3) + '; return GAMES;')();
const NOCOPY = { titan: '3D 모델 파일을 따로 쓰는 게임', titan2: '3D 모델 파일을 따로 쓰는 게임', titan3: '3D 모델 파일을 따로 쓰는 게임', nightwatch: '중학생 이상 권장 게임' };
const NOLIST = {};
const LIMIT = 600000;
const out = GAMES.filter(g => !NOLIST[g.id] && fs.existsSync(path.join(root, 'games', g.id + '.html'))).map(g => {
  const n = fs.readFileSync(path.join(root, 'games', g.id + '.html'), 'utf8').length;
  const o = { id: g.id, t: g.t, e: g.e, g: g.g, d: g.d, th: fs.existsSync(path.join(root, 'thumbs', g.id + '.webp')) };
  if (g.mp) o.mp = g.mp;
  if (NOCOPY[g.id]) o.why = NOCOPY[g.id]; else if (n > LIMIT) o.why = '파일이 너무 큰 게임'; else o.copy = true;
  return o;
});
fs.writeFileSync(path.join(__dirname, 'mw.js'),
  '/* 자동으로 만든 파일이에요. 고치지 말고 node make/build-mw.js 를 다시 실행해요. */\nwindow.MKW = ' + JSON.stringify(out, null, 1) + ';\n');
console.log(out.length + '개 · 복사 가능 ' + out.filter(x => x.copy).length + '개 · 불가: ' + out.filter(x => !x.copy).map(x => x.id).join(', '));
