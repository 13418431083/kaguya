'use strict';
/* =========================================================
   肤愈 · 湿疹日记 —— galgame 风格版
   localStorage：打卡 / 设置 / POEM / 成就   IndexedDB：照片
   ========================================================= */

/* ---------- 云同步配置（Supabase） ----------
   填入项目地址与 anon key 后启用；留空 = 同步完全禁用，行为与原版一致。
   需要云端资源：表 fuyu_state(user_id uuid 主键, data jsonb, updated_at timestamptz)
   + 私有 Storage bucket「fuyu-photos」。 */
const SYNC_CFG = { url: 'https://pbhaerpqqohokbgchxxf.supabase.co', anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBiaGFlcnBxcW9ob2tiZ2NoeHhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMjMyMzMsImV4cCI6MjExMTU5OTIzM30.B4zjhwrwJU_9lK_9eN4dVKsgrsNxE9dfj_x-VCs_K8k' };

/* ---------- 工具函数 ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const diffDays = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);
const today = () => keyOf(new Date());
const WEEK = '日一二三四五六';
const fmtDay = k => { const d = parseKey(k); return `${d.getMonth() + 1}月${d.getDate()}日 周${WEEK[d.getDay()]}`; };
const fmtShort = k => { const d = parseKey(k); return `${d.getMonth() + 1}/${d.getDate()}`; };
const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
const round1 = v => (v == null ? '–' : (Math.round(v * 10) / 10).toFixed(1));
const daysBack = (end, n) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
const f1 = v => v.toFixed(1);
const toggleIn = (arr, v) => { const i = arr.indexOf(v); i < 0 ? arr.push(v) : arr.splice(i, 1); };
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

/* ---------- 常量 ---------- */
const AREAS = ['面部', '眼周', '颈部', '头皮', '手部', '手臂', '肘窝', '躯干', '腘窝', '腿部', '脚部'];
const TRIGGERS = ['海鲜', '乳制品', '辛辣', '饮酒', '甜食', '出汗', '熬夜', '压力大', '热水澡', '天气干燥', '换季', '新衣物/洗衣液', '接触宠物', '忍不住抓挠'];
const MED_TYPES = { steroid: '外用激素', tci: '非激素外用', oral: '口服药', bio: '生物制剂', other: '其他' };
const SLEEP = ['没影响', '醒了 1–2 次', '严重影响'];
const MOIST = [['早晨', '☀️'], ['洗澡后', '🚿'], ['睡前', '🌙']];
const ITCH_WORDS = ['完全不痒', '几乎不痒', '偶尔有点痒', '轻微瘙痒', '有点痒', '中等瘙痒', '明显瘙痒', '比较痒', '很痒', '非常痒', '痒到难以忍受'];
const POEM_Q = [
  '皮肤因湿疹而<b>瘙痒</b>的天数？',
  '因湿疹导致<b>夜间睡眠受影响</b>的天数？',
  '皮肤<b>出血</b>的天数？',
  '皮肤<b>渗液或流出透明液体</b>的天数？',
  '皮肤<b>皲裂</b>的天数？',
  '皮肤<b>脱屑、起皮</b>的天数？',
  '皮肤感觉<b>干燥或粗糙</b>的天数？',
];
const POEM_OPTS = ['0 天', '1–2 天', '3–4 天', '5–6 天', '每天'];
const poemLevel = s =>
  s <= 2 ? { t: '几乎无', c: '#2fae86' } :
  s <= 7 ? { t: '轻度', c: '#8bbd3f' } :
  s <= 16 ? { t: '中度', c: '#e7a43b' } :
  s <= 24 ? { t: '重度', c: '#ec7146' } : { t: '极重度', c: '#d9486a' };
const itchColor = v => `hsl(${Math.round(160 - v * 16)} 62% 52%)`;
const LOGO = $('.brand svg').outerHTML.replace(/lg-logo/g, 'lg-logo2');

/* ---------- 看板娘 & 奖励配置 ---------- */
const EXPR = ['normal', 'happy', 'worried', 'cheer', 'shy', 'proud'];
const charaSrc = e => `assets/chara/${e}.webp`;
const bustSrc = e => `assets/chara/bust_${e}.webp`;

const LEVELS = [
  { at: 0, t: '初次见面' }, { at: 150, t: '渐渐熟悉' }, { at: 400, t: '值得信赖' }, { at: 800, t: '亲密伙伴' },
  { at: 1400, t: '心有灵犀' }, { at: 2200, t: '形影不离' }, { at: 3200, t: '命中注定' }, { at: 4500, t: '永恒羁绊' },
];
const LEVEL_LINES = [
  '', '', '最近和你说话越来越自然了呢……嘿嘿。', '有你在身边，我也变得更有干劲了！',
  '不用说我也知道，你今天一定又很努力吧？', '不管去哪里，我都想陪着你。',
  '能遇见你，大概是命中注定吧……啊、我什么都没说！', '谢谢你，一直一直坚持下来。以后也请多指教。',
];

const CGS = [
  { id: 'cg1', name: '樱花树下', line: '「呐，我们一起走下去吧。不管多久，我都会陪着你。」', how: '达成「一周的约定」' },
  { id: 'cg2', name: '一起涂保湿', line: '「来，伸出手——要轻轻地、慢慢地涂开哦。这样皮肤就会好好喝饱水啦。」', how: '达成「水润一周」' },
  { id: 'cg3', name: '星空约定', line: '「拉钩！等你的皮肤好起来，我们再一起来看星星。」', how: '好感度达到 Lv.4「亲密伙伴」' },
  { id: 'cg4', name: '咖啡馆的庆祝', line: '「POEM 分数降了这么多！今天要好好庆祝一下，蛋糕我请客～」', how: '达成「看得见的进步」' },
  { id: 'cg5', name: '夏日海边', line: '「一个月了哦！海风好舒服……你的努力，就像这片海一样闪闪发光。」', how: '达成「满月之誓」' },
  { id: 'cg6', name: '夕阳下的谢谢', line: '「一百天……谢谢你没有放弃。这束花，送给努力的你。」', how: '达成「百日奇迹」' },
];
const cgSrc = id => `assets/cg/${id}.webp`;

const TIER = { bronze: '铜', silver: '银', gold: '金', rainbow: '虹' };
// 每个成就：id, 名称, 描述, 图标, 稀有度, 奖励星星, 条件, [解锁 CG], [隐藏]
const ACHVS = [
  ['first', '初次见面', '完成第一次打卡', '🌱', 'bronze', 20, c => c.doneDays >= 1],
  ['s3', '三日之约', '连续打卡 3 天', '🔥', 'bronze', 30, c => c.maxStreak >= 3],
  ['s7', '一周的约定', '连续打卡 7 天', '🌸', 'silver', 60, c => c.maxStreak >= 7, 'cg1'],
  ['s14', '半月同行', '连续打卡 14 天', '🎐', 'silver', 100, c => c.maxStreak >= 14],
  ['s30', '满月之誓', '连续打卡 30 天', '🌕', 'gold', 200, c => c.maxStreak >= 30, 'cg5'],
  ['s60', '季节更替', '连续打卡 60 天', '🍁', 'gold', 300, c => c.maxStreak >= 60],
  ['s100', '百日奇迹', '连续打卡 100 天', '👑', 'rainbow', 500, c => c.maxStreak >= 100, 'cg6'],
  ['d50', '积少成多', '累计打卡 50 天', '📅', 'silver', 100, c => c.doneDays >= 50],
  ['m1', '水润一天', '一天内完成 3 次保湿', '💧', 'bronze', 20, c => c.fullMoistDays >= 1],
  ['m7', '水润一周', '连续 7 天每天保湿 3 次', '🌊', 'gold', 150, c => c.maxFullMoistStreak >= 7, 'cg2'],
  ['m100', '保湿大师', '累计保湿 100 次', '🧴', 'silver', 120, c => c.totalMoist >= 100],
  ['p1', '认识自己', '完成第一次 POEM 自评', '📋', 'bronze', 20, c => c.poemCount >= 1],
  ['p4', '坚持自评', '完成 4 次 POEM 自评', '📊', 'silver', 80, c => c.poemCount >= 4],
  ['pi', '看得见的进步', 'POEM 分数比第一次降低 5 分以上', '📉', 'gold', 200, c => c.poemImprove >= 5, 'cg4'],
  ['c1', '平静的一天', '某天瘙痒 ≤ 2 分', '🍃', 'bronze', 20, c => c.calmDays >= 1],
  ['c7', '安稳一周', '连续 7 天瘙痒 ≤ 3 分', '☁️', 'gold', 200, c => c.maxCalmStreak >= 7],
  ['ph1', '留下记录', '上传第一张患处照片', '📷', 'bronze', 20, c => c.photoCount >= 1],
  ['ph10', '时光相册', '累计 10 张照片', '🖼️', 'silver', 80, c => c.photoCount >= 10],
  ['tr20', '小侦探', '20 天记录了可能的诱因', '🔍', 'silver', 80, c => c.triggerDays >= 20],
  ['n10', '日记作家', '10 天写了备注', '✍️', 'silver', 60, c => c.noteDays >= 10],
  ['rep', '就诊准备', '生成一次就诊报告', '🩺', 'bronze', 30, c => c.flags.report],
  ['bak', '有备无患', '导出一次数据备份', '💾', 'bronze', 30, c => c.flags.backup],
  ['poke', '戳戳', '???', '💗', 'bronze', 10, c => c.pokes >= 10, null, true],
].map(([id, name, desc, icon, tier, pts, test, cg, hidden]) => ({ id, name, desc, icon, tier, pts, test, cg, hidden }));

const DEFAULT_REWARDS = [
  { icon: '🧋', name: '奶茶一杯', cost: 300 },
  { icon: '📚', name: '买一本漫画', cost: 800 },
  { icon: '🎬', name: '看一场电影', cost: 1500 },
  { icon: '🎎', name: '心仪的手办', cost: 5000 },
];

/* ---------- 数据存储 ---------- */
const KEY = 'fuyu-eczema.v1';
function defaultState() {
  return {
    version: 2,
    syncTs: 0,          // 云同步：本地状态最后修改时间（毫秒）
    photoMeta: {},      // 云同步：照片元信息 {id: {date, area, createdAt}}，blob 本体在 IndexedDB / 云端 Storage
    deletedPhotos: [],  // 云同步：已删除照片的墓碑 id，防止同步时复活
    settings: {
      meds: [
        { id: uid(), name: '外用激素药膏', type: 'steroid', maxDays: 14 },
        { id: uid(), name: '非激素药膏', type: 'tci', maxDays: 0 },
      ],
      reminders: [
        { id: uid(), time: '08:00', label: '早晨涂保湿霜' },
        { id: uid(), time: '21:30', label: '睡前保湿 + 湿疹打卡' },
      ],
      customTriggers: [],
      nickname: '',
      petals: true,
      theme: 'auto',
    },
    entries: {},
    poem: [],
    game: { achv: {}, seenLevel: 0, pokes: 0, flags: {}, rewards: DEFAULT_REWARDS.map(r => ({ id: uid(), ...r })), redeemed: [], newAchv: false },
  };
}
function normalize(s) {
  const d = defaultState();
  return {
    ...d, ...s,
    settings: { ...d.settings, ...(s.settings || {}) },
    entries: s.entries || {},
    poem: Array.isArray(s.poem) ? s.poem : [],
    game: { ...d.game, ...(s.game || {}), flags: { ...(s.game?.flags || {}) } },
  };
}
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.entries) return normalize(raw);
  } catch { /* ignore */ }
  return defaultState();
}
let state = load();
/* 云同步钩子：由文件后部的云同步模块赋值；未启用同步时保持 null，save() 行为不变 */
let syncSaveHook = null;
function save() {
  state.syncTs = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { toast('保存失败：浏览器存储空间不足'); }
  if (syncSaveHook) syncSaveHook();
}
/* 仅写本地：不更新 syncTs、不触发推送（云同步模块应用合并结果时用） */
function saveLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 忽略 */ }
}
const blankEntry = () => ({ itch: null, sleep: null, moist: [false, false, false], meds: [], areas: [], triggers: [], note: '' });
function getEntry(k, create) {
  let e = state.entries[k];
  if (!e && create) e = state.entries[k] = blankEntry();
  return e || null;
}
const isDone = k => { const e = state.entries[k]; return !!e && e.itch != null; };
function update(fn) { fn(getEntry(ui.date, true)); save(); }

/* 照片：IndexedDB */
const PhotoDB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('fuyu-photos', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction('photos', mode);
      const out = fn(t.objectStore('photos'));
      t.oncomplete = () => res(out ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  },
  all() { return this.tx('readonly', s => s.getAll()); },
  put(p) { return this.tx('readwrite', s => { s.put(p); }); },
  del(id) { return this.tx('readwrite', s => { s.delete(id); }); },
  clear() { return this.tx('readwrite', s => { s.clear(); }); },
};
/* 云同步：保留原始方法供同步模块内部使用（避免重复维护元信息） */
const _photoPutRaw = PhotoDB.put.bind(PhotoDB);
const _photoDelRaw = PhotoDB.del.bind(PhotoDB);
/* 包装 put/del：顺带维护 state.photoMeta 与删除墓碑，供云端同步重建/防复活 */
PhotoDB.put = async p => {
  const r = await _photoPutRaw(p);
  if (p && p.id) {
    if (!state.photoMeta) state.photoMeta = {};
    state.photoMeta[p.id] = { date: p.date, area: p.area, createdAt: p.createdAt };
    if (Array.isArray(state.deletedPhotos)) state.deletedPhotos = state.deletedPhotos.filter(id => id !== p.id);
    save();
  }
  return r;
};
PhotoDB.del = async id => {
  const r = await _photoDelRaw(id);
  if (state.photoMeta) delete state.photoMeta[id];
  if (!Array.isArray(state.deletedPhotos)) state.deletedPhotos = [];
  if (!state.deletedPhotos.includes(id)) state.deletedPhotos.push(id);
  save();
  return r;
};
let photos = [];
const urlCache = new Map();
const photoURL = p => { if (!urlCache.has(p.id)) urlCache.set(p.id, URL.createObjectURL(p.blob)); return urlCache.get(p.id); };
const sortPhotos = () => photos.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
async function loadPhotos() {
  try { photos = await PhotoDB.all(); sortPhotos(); } catch (e) { console.warn(e); photos = []; }
}

/* ---------- 统计 ---------- */
function streak() {
  const keys = Object.keys(state.entries).filter(isDone).sort();
  if (!keys.length) return { count: 0, shields: 1, max: 0 };
  const t = today();
  let count = 0, shields = 1, max = 0;
  for (let k = keys[0]; k <= t; k = addDays(k, 1)) {
    if (isDone(k)) { count++; if (count % 7 === 0) shields = Math.min(shields + 1, 3); }
    else if (k === t) { /* 今天还没打卡，不算断 */ }
    else if (shields > 0) shields--;
    else { count = 0; shields = 1; }
    max = Math.max(max, count);
  }
  return { count, shields, max };
}
function maxRun(pred) {
  const keys = Object.keys(state.entries).sort();
  if (!keys.length) return 0;
  let run = 0, best = 0;
  for (let k = keys[0]; k <= keys.at(-1); k = addDays(k, 1)) {
    const e = state.entries[k];
    if (e && e.itch != null && pred(e)) { run++; best = Math.max(best, run); } else run = 0;
  }
  return best;
}
function consecutive(medId, k) {
  let n = 0;
  while (state.entries[k]?.meds?.includes(medId)) { n++; k = addDays(k, -1); }
  return n;
}
const sortedPoem = () => [...state.poem].sort((a, b) => a.date.localeCompare(b.date));

/* ---------- 积分：好感度（累计）& 星星（可消费） ---------- */
function dayTasks(e) {
  e = e || blankEntry();
  const m = e.moist.filter(Boolean).length;
  return [
    { t: '记录瘙痒程度', pts: 10, done: e.itch != null },
    { t: `保湿 3 次（${m}/3）`, pts: 15, done: m === 3, part: m * 5 },
    { t: '记录用药', pts: 5, done: e.meds.length > 0 },
    { t: '记录部位或诱因', pts: 5, done: e.areas.length + e.triggers.length > 0 },
    { t: '写一句备注', pts: 5, done: !!e.note?.trim() },
    { t: '全勤奖励：瘙痒 + 3 次保湿', pts: 10, done: e.itch != null && m === 3, bonus: true },
  ];
}
function dayPoints(e) {
  if (!e || e.itch == null) return 0;
  return dayTasks(e).reduce((s, t) => s + (t.done ? t.pts : t.part || 0), 0);
}
function earned() {
  const days = Object.values(state.entries).reduce((s, e) => s + dayPoints(e), 0);
  const poem = state.poem.length * 30;
  const photoDays = new Set(photos.map(p => p.date)).size * 15;
  const achv = ACHVS.filter(a => state.game.achv[a.id]).reduce((s, a) => s + a.pts, 0);
  return days + poem + photoDays + achv;
}
const spent = () => state.game.redeemed.reduce((s, r) => s + r.cost, 0);
const stars = () => earned() - spent();
function levelOf(pts) {
  let i = 0;
  while (i < LEVELS.length - 1 && pts >= LEVELS[i + 1].at) i++;
  const next = LEVELS[i + 1];
  return { lv: i + 1, title: LEVELS[i].t, pct: next ? ((pts - LEVELS[i].at) / (next.at - LEVELS[i].at)) * 100 : 100, toNext: next ? next.at - pts : 0 };
}
function cgUnlocked(id) {
  if (id === 'cg3') return levelOf(earned()).lv >= 4;
  const a = ACHVS.find(x => x.cg === id);
  return !!(a && state.game.achv[a.id]);
}

function achvContext() {
  const done = Object.keys(state.entries).filter(isDone);
  const ents = done.map(k => state.entries[k]);
  const poems = sortedPoem();
  return {
    doneDays: done.length,
    maxStreak: streak().max,
    fullMoistDays: ents.filter(e => e.moist.every(Boolean)).length,
    maxFullMoistStreak: maxRun(e => e.moist.every(Boolean)),
    totalMoist: ents.reduce((s, e) => s + e.moist.filter(Boolean).length, 0),
    poemCount: poems.length,
    poemImprove: poems.length > 1 ? poems[0].score - Math.min(...poems.slice(1).map(p => p.score)) : 0,
    calmDays: ents.filter(e => e.itch <= 2).length,
    maxCalmStreak: maxRun(e => e.itch <= 3),
    photoCount: photos.length,
    triggerDays: ents.filter(e => e.triggers.length).length,
    noteDays: ents.filter(e => e.note?.trim()).length,
    flags: state.game.flags,
    pokes: state.game.pokes,
  };
}

const unlockQueue = [];
function checkAchievements() {
  const c = achvContext(), g = state.game;
  let changed = false;
  ACHVS.forEach(a => {
    if (!g.achv[a.id] && a.test(c)) { g.achv[a.id] = today(); unlockQueue.push({ type: 'achv', a }); changed = true; g.newAchv = true; }
  });
  const lv = levelOf(earned()).lv;
  if (lv > g.seenLevel) {
    if (g.seenLevel > 0) for (let l = g.seenLevel + 1; l <= lv; l++) unlockQueue.push({ type: 'level', lv: l });
    g.seenLevel = lv; changed = true;
  }
  if (changed) { save(); setTimeout(showNextUnlock, 450); }
}

/* ---------- 界面状态 & 渲染 ---------- */
const ui = { tab: location.hash.slice(1) || 'today', date: today(), range: 30, area: '全部', sel: [] };
const VIEWS = { today: viewToday, trends: viewTrends, achv: viewAchv, photos: viewPhotos, me: viewMe };
const chartStore = {};
let lastToday = today();

function render(anim = false) {
  if (!VIEWS[ui.tab]) ui.tab = 'today';
  checkAchievements();
  if (ui.tab === 'achv' && state.game.newAchv) { state.game.newAchv = false; save(); }
  const v = $('#view');
  v.classList.toggle('anim', anim);
  v.innerHTML = VIEWS[ui.tab]();
  $$('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  updateHud();
  if (ui.tab === 'trends') bindCharts();
}
function updateHud() {
  const done = isDone(today());
  const pill = $('#todayPill');
  pill.textContent = done ? '✓ 已打卡' : '未打卡';
  pill.classList.toggle('done', done);
  $('#starCount').textContent = stars();
  const L = levelOf(earned());
  $('#affLv').textContent = `Lv.${L.lv}`;
  $('#affTitle').textContent = L.title;
  $('#affBar').style.width = `${L.pct}%`;
  $('#achvDot').hidden = !state.game.newAchv;
}

/* =========================================================
   看板娘 · 对话系统
   ========================================================= */
const dlg = { lines: [], i: 0, timer: null, typing: false, full: '' };
EXPR.forEach(e => { const i = new Image(); i.src = charaSrc(e); });

function setExpr(e) {
  const img = $('#chara');
  const src = charaSrc(EXPR.includes(e) ? e : 'normal');
  if (img.getAttribute('src') === src) return;
  img.classList.remove('pop'); void img.offsetWidth; img.classList.add('pop');
  img.src = src;
}
$('#chara').addEventListener('error', function () { if (!this.src.endsWith('normal.webp')) this.src = charaSrc('normal'); });

function say(lines, expr = 'normal') {
  if (!Array.isArray(lines)) lines = [lines];
  dlg.lines = lines.map(l => (typeof l === 'string' ? { t: l, e: expr } : l));
  dlg.i = 0;
  showLine();
}
function showLine() {
  const L = dlg.lines[dlg.i];
  if (!L) return;
  setExpr(L.e);
  const box = $('#dialogText');
  clearInterval(dlg.timer);
  dlg.full = L.t; dlg.typing = true;
  playVoice(L.t);
  $('#dialogNext').classList.remove('show');
  const chars = [...L.t];
  let n = 0;
  box.textContent = '';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { n = chars.length; }
  dlg.timer = setInterval(() => {
    n += 1;
    box.textContent = chars.slice(0, n).join('');
    if (n >= chars.length) finishLine();
  }, 32);
}
function finishLine() {
  clearInterval(dlg.timer);
  dlg.typing = false;
  $('#dialogText').textContent = dlg.full;
  $('#dialogNext').classList.toggle('show', dlg.i < dlg.lines.length - 1);
}
function advance() {
  if (dlg.typing) { finishLine(); return; }
  if (dlg.i < dlg.lines.length - 1) { dlg.i++; showLine(); }
  else say(idleLines());
}
const nick = () => state.settings.nickname?.trim();
function greet() {
  const h = new Date().getHours();
  const g = h < 5 ? '这么晚还没睡吗' : h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  return nick() ? `${g}，${nick()}` : g;
}
function idleLines() {
  return [pick([
    { t: '要记得多喝水哦，身体里面也要保湿～', e: 'normal' },
    { t: '指甲剪短一点，晚上不小心抓到也不容易伤到皮肤。', e: 'proud' },
    { t: '洗澡水不要太烫，温温的就好啦。', e: 'proud' },
    { t: '纯棉的衣服对皮肤最温柔了！', e: 'happy' },
    { t: '压力大的时候，深呼吸……对，就是这样。', e: 'normal' },
    { t: '我、我才不是因为想见你才一直在这里的！', e: 'shy' },
    { t: '今天也辛苦了。有我陪着你呢。', e: 'happy' },
    { t: '出门前别忘了防晒哦，紫外线对现在的皮肤可不友好。', e: 'normal' },
    { t: '枕套被套勤换洗，睡个干净舒服的觉～', e: 'happy' },
    { t: '夜深了就早点休息吧。睡着的时候，皮肤也在悄悄努力修复呢。', e: 'normal' },
    { t: '管住嘴也是修行哦……辣的甜的，先让皮肤缓一缓。', e: 'cheer' },
  ])];
}
function stageScript() {
  const t = today(), e = state.entries[t], st = streak(), h = new Date().getHours();
  switch (ui.tab) {
    case 'today': {
      if (!isDone(t)) {
        return [
          { t: `${greet()}！今天也来记录一下吧～`, e: h >= 23 || h < 5 ? 'worried' : 'happy' },
          { t: '先拖动下面的瘙痒滑块，告诉我今天感觉怎么样？', e: 'normal' },
          { t: st.count ? `我们已经一起坚持了 ${st.count} 天了哦，今天也不能断！` : '从今天开始，我会一直陪着你的！', e: 'cheer' },
        ];
      }
      if (e.itch >= 7) return [{ t: '今天好像很难受呢……', e: 'worried' }, { t: '忍住不要抓哦，可以冷敷一下，或者按医生说的用药。', e: 'worried' }, { t: '我会一直在这里陪你的。', e: 'normal' }];
      const m = e.moist.filter(Boolean).length;
      if (m < 3) return [{ t: `打卡完成！还差 ${3 - m} 次保湿就能拿到全勤奖励哦～`, e: 'cheer' }];
      return [{ t: '今天的任务全部完成啦！', e: 'happy' }, { t: '你真的很努力呢……我都有好好看在眼里哦。', e: 'shy' }];
    }
    case 'trends': {
      const a = avg(daysBack(t, 14).filter(isDone).map(k => state.entries[k].itch));
      const b = avg(daysBack(addDays(t, -14), 14).filter(isDone).map(k => state.entries[k].itch));
      if (a == null) return [{ t: '这里会显示你的变化曲线。先记录几天看看吧！', e: 'normal' }];
      if (b != null && a < b - 0.3) return [{ t: `最近两周的平均瘙痒比之前降了 ${(b - a).toFixed(1)} 分！`, e: 'proud' }, { t: '看吧，努力是会有回报的～', e: 'happy' }];
      if (b != null && a > b + 0.3) return [{ t: '最近好像有点反复呢……', e: 'worried' }, { t: '看看下面的「诱因线索」，说不定能找到原因。', e: 'normal' }];
      return [{ t: `最近两周平均瘙痒 ${a.toFixed(1)} 分，保持稳定也是一种进步哦。`, e: 'normal' }];
    }
    case 'achv': {
      const L = levelOf(earned());
      return [
        { t: `我们现在的关系是「${L.title}」哦。`, e: 'shy' },
        { t: L.toNext ? `再攒 ${L.toNext} 点好感度就能升级了，到时候……有惊喜！` : '已经是最高等级了……以后也要一直在一起哦。', e: 'happy' },
        { t: `你现在有 ${stars()} 颗星星，可以去兑换自己设定的奖励！`, e: 'cheer' },
      ];
    }
    case 'photos':
      return [{ t: '照片要在同样的光线和角度下拍，对比才准确哦。', e: 'proud' }, { t: '照片只保存在你自己的设备上，放心吧～', e: 'normal' }];
    case 'me':
      return [{ t: '这里可以管理药物、提醒，还有告诉我该怎么称呼你～', e: 'normal' }, { t: '记得定期导出备份哦，不然……我会把你忘掉的。（小声）', e: 'shy' }];
    default: return idleLines();
  }
}
const REACT = {
  moist: ['保湿 +5⭐！皮肤喝饱水啦～', '好棒！洗澡后马上涂效果最好哦。', '滋润滋润～ 摸起来一定软软的。', '涂好啦！等它慢慢吸收，再穿衣服哦。', '薄薄一层、均匀涂开，这样刚刚好～'],
  med: ['按时用药，真乖～', '药要按医生说的量涂哦。', '一步一步来，按医生交代的做准没错。'],
  trig: t => `「${t}」吗……我记下了，之后帮你分析看看。`,
  poke: [
    { t: '呀！突、突然戳我干什么啦……', e: 'shy' },
    { t: '嗯？有什么事吗？', e: 'normal' },
    { t: '再戳的话……我要生气了哦！（其实没有）', e: 'worried' },
    { t: '……要好好涂药哦，这才是正事！', e: 'proud' },
    { t: '诶嘿嘿～', e: 'happy' },
    { t: '你、你是不是很闲啊？那就去涂一次保湿吧！', e: 'cheer' },
    { t: '戳、戳……好啦，我知道你在这里。', e: 'normal' },
    { t: '被你抓到我在发呆了……就一下下嘛。', e: 'shy' },
    { t: '轻、轻一点！我的脸蛋又不是按钮……', e: 'worried' },
  ],
};

/* ========== 今日 ========== */
function viewToday() {
  const k = ui.date, t = today(), isT = k === t;
  const e = getEntry(k) || blankEntry();
  const st = streak();
  const trig = [...TRIGGERS, ...state.settings.customTriggers];
  const itch = e.itch;
  const tasks = dayTasks(e), dp = dayPoints(isDone(k) ? e : null);

  const dots = daysBack(t, 7).map(d => {
    const v = state.entries[d]?.itch;
    const style = v != null ? `background:${itchColor(v)};border-color:transparent;color:#fff` : '';
    return `<button class="wdot ${d === k ? 'cur' : ''}" data-act="goto" data-k="${d}">
      <span>${d === t ? '今' : WEEK[parseKey(d).getDay()]}</span><i style="${style}">${v ?? ''}</i></button>`;
  }).join('');

  return `
  <section class="card hero">
    <div class="datebar">
      <button class="icon-btn" data-act="prev" aria-label="前一天">‹</button>
      <div class="date-title"><b>${isT ? '今天' : fmtDay(k)}</b><small>${isT ? fmtDay(k) : (isDone(k) ? '修改这天的记录' : '补记这一天')}</small></div>
      <button class="icon-btn" data-act="next" ${isT ? 'disabled' : ''} aria-label="后一天">›</button>
    </div>
    <div class="streak">
      <div class="ring" style="--p:${((st.count % 7) / 7) * 100}"><b>${st.count}</b><small>天</small></div>
      <div class="streak-text">
        <b>${st.count ? `已连续打卡 ${st.count} 天` : '从今天开始记录吧'}</b>
        <small>${st.count ? `再坚持 ${7 - (st.count % 7)} 天获得一张断签保护卡` : '每坚持 7 天获得一张断签保护卡'}</small>
        <span class="shields" title="断签保护卡：漏记一天不会清零">${'<i class="on">🛡</i>'.repeat(st.shields)}${'<i>🛡</i>'.repeat(3 - st.shields)}</span>
      </div>
    </div>
    <div class="week">${dots}</div>
  </section>

  <section class="card quests">
    <div class="card-head"><h3>每日任务</h3><span class="quest-pts">⭐ <b>${dp}</b> / 50</span></div>
    <div class="qbar"><i style="width:${(dp / 50) * 100}%"></i></div>
    <ul class="qlist">${tasks.map(q => `<li class="${q.done ? 'done' : ''} ${q.bonus ? 'bonus' : ''}"><span class="qcheck">${q.done ? '✓' : ''}</span><span class="qt">${q.t}</span><em>+${q.pts}</em></li>`).join('')}</ul>
    ${dp >= 50 ? '<div class="stamp">PERFECT!</div>' : ''}
  </section>

  ${steroidAlerts(k)}
  ${poemDueCard()}

  <section class="card">
    <div class="card-head"><h3>瘙痒程度</h3><span class="hint">0 不痒 · 10 难以忍受</span></div>
    <div class="itch-display ${itch == null ? 'empty' : ''}" id="itchDisplay" style="--c:${itch == null ? 'var(--muted)' : itchColor(itch)}">
      <b id="itchNum">${itch ?? '–'}</b><span id="itchWord">${itch == null ? '拖动滑块记录今天的感受' : ITCH_WORDS[itch]}</span>
    </div>
    <input type="range" min="0" max="10" step="1" value="${itch ?? 0}" id="itch" class="itch-range ${itch == null ? 'unset' : ''}" style="--c:${itch == null ? '#ccc' : itchColor(itch)}" aria-label="瘙痒程度">
    <div class="scale"><span>0</span><span>5</span><span>10</span></div>
  </section>

  <div class="grid2">
    <section class="card">
      <div class="card-head"><h3>睡眠</h3><span class="hint">昨晚因痒醒来了吗</span></div>
      <div class="seg col-sm">${SLEEP.map((s, i) => `<button data-act="sleep" data-v="${i}" class="${e.sleep === i ? 'on' : ''}">${s}</button>`).join('')}</div>
    </section>
    <section class="card">
      <div class="card-head"><h3>保湿</h3><span class="hint">${e.moist.filter(Boolean).length}/3</span></div>
      <div class="moist">${MOIST.map(([n, ic], i) => `
        <button class="tile ${e.moist[i] ? 'on' : ''}" data-act="moist" data-i="${i}">
          <span class="ic">${ic}</span><b>${n}</b><small>${e.moist[i] ? '已涂 ✓' : '+5⭐'}</small>
        </button>`).join('')}</div>
    </section>
  </div>

  <section class="card">
    <div class="card-head"><h3>用药</h3><a class="hint" href="#me">管理药物</a></div>
    ${state.settings.meds.length
      ? `<div class="chips">${state.settings.meds.map(m => `<button class="chip ${e.meds.includes(m.id) ? 'on' : ''}" data-act="med" data-id="${m.id}">${esc(m.name)}<em>${MED_TYPES[m.type]}</em></button>`).join('')}</div>`
      : '<p class="empty-tip">还没有添加药物，<a href="#me">去添加</a></p>'}
  </section>

  <section class="card">
    <div class="card-head"><h3>发作部位</h3><span class="hint">可多选</span></div>
    <div class="chips">${AREAS.map(a => `<button class="chip ${e.areas.includes(a) ? 'on' : ''}" data-act="area" data-v="${a}">${a}</button>`).join('')}</div>
  </section>

  <section class="card">
    <div class="card-head"><h3>可能的诱因</h3><span class="hint">坚持记录，规律会浮现</span></div>
    <div class="chips">${trig.map(a => `<button class="chip warm ${e.triggers.includes(a) ? 'on' : ''}" data-act="trig" data-v="${esc(a)}">${esc(a)}</button>`).join('')}
      <button class="chip add" data-act="addTrig">＋ 自定义</button></div>
  </section>

  <section class="card">
    <div class="card-head"><h3>备注</h3><span class="hint">+5⭐</span></div>
    <textarea id="note" rows="3" maxlength="500" placeholder="今天有什么特别的？吃了什么、皮肤状态、情绪……">${esc(e.note)}</textarea>
  </section>
  <p class="autosave">✿ 所有修改自动保存在本机 ✿</p>`;
}

function steroidAlerts(k) {
  return state.settings.meds.filter(m => m.type === 'steroid' && m.maxDays > 0).map(m => {
    const n = consecutive(m.id, k) || consecutive(m.id, addDays(k, -1));
    if (!n) return '';
    const pct = Math.min(100, (n / m.maxDays) * 100), over = n >= m.maxDays, near = n >= m.maxDays * 0.7;
    return `<section class="card alert ${over ? 'danger' : near ? 'warn' : ''}">
      <div class="alert-row"><b>${esc(m.name)}</b><span>已连续使用 <strong>${n}</strong> / ${m.maxDays} 天</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${over ? '<p>已到达你设定的连续使用上限，建议联系医生评估是否减量或调整方案。</p>'
        : near ? '<p>快到你设定的上限了，留意皮肤变化，可以准备复诊。</p>' : ''}
    </section>`;
  }).join('');
}

function poemDueCard() {
  const lp = sortedPoem().at(-1);
  const since = lp ? diffDays(lp.date, today()) : null;
  if (lp && since < 7) return '';
  return `<section class="card poem-cta">
    <div class="poem-ic">📋</div>
    <div><b>每周自评 · POEM <em class="tagx">+30⭐</em></b><small>${lp ? `距上次评估已 ${since} 天` : '国际通用量表，7 道题约 1 分钟'}</small></div>
    <button class="btn primary" data-act="poem">开始</button>
  </section>`;
}

/* ---------- POEM 弹窗 ---------- */
let poemDraft = null;
function openPoem() {
  poemDraft = Array(7).fill(null);
  openModal(`
    <div class="modal-head"><h3>POEM 湿疹自评</h3><button class="icon-btn" data-act="close" aria-label="关闭">✕</button></div>
    <p class="muted small">回想<b>过去 7 天</b>，下面这些情况各出现了几天？</p>
    ${POEM_Q.map((q, i) => `<div class="pq"><p><span class="qn">${i + 1}</span>${q}</p>
      <div class="seg small">${POEM_OPTS.map((o, j) => `<button data-act="pq" data-i="${i}" data-v="${j}">${o}</button>`).join('')}</div></div>`).join('')}
    <div class="poem-foot" id="poemFoot"></div>`);
  updatePoemFoot();
}
function updatePoemFoot() {
  const answered = poemDraft.filter(v => v != null).length;
  const score = poemDraft.reduce((s, v) => s + (v || 0), 0);
  const lv = poemLevel(score);
  $('#poemFoot').innerHTML = `
    <div class="pscore"><small>总分 (0–28)</small><b style="color:${lv.c}">${score}</b><span class="badge" style="background:${lv.c}">${answered === 7 ? lv.t : `${answered}/7`}</span></div>
    <button class="btn primary" data-act="poemSave" ${answered === 7 ? '' : 'disabled'}>保存</button>`;
}

/* ========== 趋势 ========== */
function viewTrends() {
  const n = ui.range, t = today();
  const keys = daysBack(t, n), prevKeys = daysBack(addDays(t, -n), n);
  const val = k => state.entries[k]?.itch ?? null;
  const cur = keys.map(val).filter(v => v != null), prev = prevKeys.map(val).filter(v => v != null);
  const a = avg(cur), b = avg(prev), delta = a != null && b != null ? a - b : null;
  const done = keys.filter(isDone);
  const moistRate = done.length ? done.reduce((s, k) => s + state.entries[k].moist.filter(Boolean).length, 0) / (done.length * 3) : null;
  const badSleep = done.filter(k => state.entries[k].sleep >= 1).length;

  return `
  <div class="seg range">${[14, 30, 90].map(r => `<button data-act="range" data-v="${r}" class="${n === r ? 'on' : ''}">近 ${r} 天</button>`).join('')}</div>
  <section class="stats">
    <div class="stat"><small>平均瘙痒</small><b style="${a != null ? `color:${itchColor(a)}` : ''}">${round1(a)}</b>
      <span class="${delta == null ? '' : delta <= 0 ? 'good' : 'bad'}">${delta == null ? '暂无对比数据' : `${delta <= 0 ? '↓' : '↑'} ${Math.abs(delta).toFixed(1)} 较前 ${n} 天`}</span></div>
    <div class="stat"><small>打卡天数</small><b>${done.length}<em>/${n}</em></b><span>完成率 ${Math.round((done.length / n) * 100)}%</span></div>
    <div class="stat"><small>保湿完成率</small><b>${moistRate == null ? '–' : `${Math.round(moistRate * 100)}<em>%</em>`}</b><span>每天 3 次为满分</span></div>
    <div class="stat"><small>睡眠受影响</small><b>${badSleep}<em>天</em></b><span>${done.length ? `占记录日 ${Math.round((badSleep / done.length) * 100)}%` : '–'}</span></div>
  </section>

  <section class="card">
    <div class="card-head"><h3>瘙痒趋势</h3><span class="hint">柱条 = 当天保湿次数</span></div>
    ${cur.length ? lineChart(keys, 'trend') : '<div class="chart-empty">这段时间还没有记录<br><a href="#today">去打卡 →</a></div>'}
  </section>

  <section class="card">
    <div class="card-head"><h3>打卡日历</h3><span class="hint">近 18 周 · 点击查看</span></div>
    ${heatmap()}
  </section>

  <section class="card">
    <div class="card-head"><h3>POEM 每周评分</h3><button class="link" data-act="poem">＋ 新评估</button></div>
    ${poemChart()}
  </section>

  <div class="grid2 wide-only">
    <section class="card">
      <div class="card-head"><h3>诱因线索</h3><span class="hint">基于全部记录</span></div>
      ${triggerAnalysis()}
    </section>
    <section class="card">
      <div class="card-head"><h3>用药天数</h3><span class="hint">近 ${n} 天</span></div>
      ${medUsage(keys)}
    </section>
  </div>`;
}

// SVG 宽度跟随容器，保证手机和电脑上文字大小都合适
const chartW = () => {
  const w = $('#view')?.clientWidth || window.innerWidth;
  return Math.round(Math.min(760, Math.max(280, w - 44)));
};

function lineChart(keys, id, interactive = true) {
  const W = interactive ? chartW() : 640, H = 236, L = 30, R = 14, T = 14, PB = 150, BT = 166, BB = 200;
  const n = keys.length, step = (W - L - R) / Math.max(1, n - 1);
  const x = i => L + i * step, y = v => PB - (v / 10) * (PB - T);
  const ents = keys.map(k => state.entries[k]);
  const pts = ents.map((e, i) => (e?.itch != null ? [x(i), y(e.itch)] : null)).filter(Boolean);
  const d = pts.map((p, i) => {
    if (!i) return `M${f1(p[0])},${f1(p[1])}`;
    const q = pts[i - 1], mx = (q[0] + p[0]) / 2;
    return `C${f1(mx)},${f1(q[1])} ${f1(mx)},${f1(p[1])} ${f1(p[0])},${f1(p[1])}`;
  }).join('');
  const areaD = pts.length > 1 ? `${d}L${f1(pts.at(-1)[0])},${PB}L${f1(pts[0][0])},${PB}Z` : '';
  const bw = Math.min(14, Math.max(2, step * 0.62));
  const bars = ents.map((e, i) => {
    if (!e || e.itch == null) return '';
    const c = e.moist.filter(Boolean).length, h = ((BB - BT) * c) / 3;
    return `<rect x="${f1(x(i) - bw / 2)}" y="${BT}" width="${f1(bw)}" height="${BB - BT}" rx="${Math.min(3, bw / 2)}" class="bar-bg"/>` +
      (c ? `<rect x="${f1(x(i) - bw / 2)}" y="${f1(BB - h)}" width="${f1(bw)}" height="${f1(h)}" rx="${Math.min(3, bw / 2)}" class="bar-fg"/>` : '');
  }).join('');
  const every = Math.ceil(n / Math.max(3, Math.floor((W - L - R) / 64)));
  const labels = keys.map((k, i) => ((n - 1 - i) % every === 0
    ? `<text x="${f1(x(i))}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" class="axis">${fmtShort(k)}</text>` : '')).join('');
  const dots = n <= 45 ? ents.map((e, i) => (e?.itch != null
    ? `<circle cx="${f1(x(i))}" cy="${f1(y(e.itch))}" r="3.6" class="dot" stroke="${itchColor(e.itch)}"/>` : '')).join('') : '';
  const grid = [0, 5, 10].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="axis">${v}</text>`).join('');

  if (interactive) chartStore[id] = { keys, W, L, step, y };
  return `<div class="chart" ${interactive ? `data-chart="${id}"` : ''}>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="瘙痒趋势图">
      <defs>
        <linearGradient id="lg-${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${T}" x2="0" y2="${PB}">
          <stop offset="0" stop-color="${itchColor(10)}"/><stop offset=".5" stop-color="${itchColor(5)}"/><stop offset="1" stop-color="${itchColor(0)}"/>
        </linearGradient>
        <linearGradient id="ag-${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ff8fc0" stop-opacity=".25"/><stop offset="1" stop-color="#a48bff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      ${areaD ? `<path d="${areaD}" fill="url(#ag-${id})"/>` : ''}
      <path d="${d}" fill="none" stroke="url(#lg-${id})" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}${bars}${labels}
      ${interactive ? `<line class="guide" x1="0" x2="0" y1="${T}" y2="${BB}"/><circle class="hover-dot" r="6" cx="0" cy="0"/>` : ''}
    </svg>
    ${interactive ? '<div class="tip-box"></div>' : ''}
  </div>`;
}

function bindCharts() {
  $$('.chart[data-chart]').forEach(el => {
    const c = chartStore[el.dataset.chart];
    if (!c) return;
    const svg = $('svg', el), tip = $('.tip-box', el), guide = $('.guide', svg), hd = $('.hover-dot', svg);
    const move = ev => {
      const r = svg.getBoundingClientRect();
      const sx = ((ev.clientX - r.left) / r.width) * c.W;
      const i = Math.max(0, Math.min(c.keys.length - 1, Math.round((sx - c.L) / c.step)));
      const k = c.keys[i], e = state.entries[k], X = c.L + i * c.step;
      guide.setAttribute('x1', X); guide.setAttribute('x2', X); guide.style.opacity = 1;
      if (e?.itch != null) {
        hd.setAttribute('cx', X); hd.setAttribute('cy', c.y(e.itch)); hd.setAttribute('fill', itchColor(e.itch)); hd.style.opacity = 1;
      } else hd.style.opacity = 0;
      tip.innerHTML = `<b>${fmtDay(k)}</b>${e?.itch != null
        ? `瘙痒 <i style="color:${itchColor(e.itch)}">${e.itch}</i> · 保湿 ${e.moist.filter(Boolean).length}/3`
        : '未记录'}${e?.triggers?.length ? `<small>${e.triggers.map(esc).join('、')}</small>` : ''}`;
      const px = (X / c.W) * r.width;
      tip.style.left = `${Math.max(80, Math.min(r.width - 80, px))}px`;
      tip.style.opacity = 1;
    };
    const leave = () => { guide.style.opacity = 0; hd.style.opacity = 0; tip.style.opacity = 0; };
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerdown', move);
    svg.addEventListener('pointerleave', leave);
  });
}

function heatmap() {
  const t = today(), dow = (parseKey(t).getDay() + 6) % 7;
  const start = addDays(t, -dow - 17 * 7), end = addDays(t, 6 - dow);
  const cells = [];
  for (let k = start; k <= end; k = addDays(k, 1)) {
    if (k > t) { cells.push('<i class="hm future"></i>'); continue; }
    const v = state.entries[k]?.itch;
    cells.push(`<button class="hm ${k === t ? 'today' : ''}" data-act="goto" data-k="${k}" title="${fmtDay(k)}${v != null ? ` · 瘙痒 ${v}` : ' · 未记录'}" ${v != null ? `style="background:${itchColor(v)}"` : ''}></button>`);
  }
  return `<div class="heatmap"><div class="hm-days"><span>一</span><span></span><span>三</span><span></span><span>五</span><span></span><span>日</span></div><div class="hm-grid">${cells.join('')}</div></div>
    <div class="legend"><span>不痒</span>${[0, 3, 5, 7, 10].map(v => `<i style="background:${itchColor(v)}"></i>`).join('')}<span>很痒</span><span class="sep"></span><i class="hm-empty"></i><span>未记录</span></div>`;
}

function poemChart() {
  const list = sortedPoem().slice(-12);
  if (!list.length) return '<p class="empty-tip">还没有评估记录。每周做一次，就能看到病情的客观变化，也方便医生判断疗效。</p>';
  const W = chartW(), H = 210, L = 10, R = 50, T = 12, B = 178, n = list.length;
  const y = s => B - (s / 28) * (B - T);
  const x = i => (n > 1 ? L + 10 + (i * (W - L - R - 20)) / (n - 1) : (L + W - R) / 2);
  const bands = [[0, 2.5, '几乎无'], [2.5, 7.5, '轻度'], [7.5, 16.5, '中度'], [16.5, 24.5, '重度'], [24.5, 28, '极重度']];
  const bandSvg = bands.map(([lo, hi, t]) => {
    const c = poemLevel(Math.ceil(lo + 0.1)).c;
    return `<rect x="${L}" y="${f1(y(hi))}" width="${W - L - R}" height="${f1(y(lo) - y(hi))}" fill="${c}" opacity=".1"/>
      <text x="${W - R + 6}" y="${f1((y(lo) + y(hi)) / 2 + 4)}" class="axis" style="fill:${c}">${t}</text>`;
  }).join('');
  const line = list.map((p, i) => `${i ? 'L' : 'M'}${f1(x(i))},${f1(y(p.score))}`).join('');
  const pts = list.map((p, i) => {
    const c = poemLevel(p.score).c;
    return `<circle cx="${f1(x(i))}" cy="${f1(y(p.score))}" r="5" fill="${c}" class="pdot"/>
      <text x="${f1(x(i))}" y="${f1(y(p.score) - 10)}" text-anchor="middle" class="plabel">${p.score}</text>
      <text x="${f1(x(i))}" y="${H - 8}" text-anchor="middle" class="axis">${fmtShort(p.date)}</text>`;
  }).join('');
  const lv = poemLevel(list.at(-1).score);
  const diff = n > 1 ? list.at(-1).score - list[0].score : null;
  return `<div class="poem-sum"><span>最近一次 <b style="color:${lv.c}">${list.at(-1).score} 分 · ${lv.t}</b></span>${diff != null ? `<span class="${diff <= 0 ? 'good' : 'bad'}">${diff <= 0 ? '↓' : '↑'} ${Math.abs(diff)} 分（较 ${fmtShort(list[0].date)}）</span>` : ''}</div>
    <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="POEM 评分趋势">${bandSvg}
      <path d="${line}" fill="none" stroke="var(--ink)" stroke-opacity=".35" stroke-width="2"/>${pts}</svg></div>`;
}

function triggerAnalysis() {
  const done = Object.keys(state.entries).filter(isDone);
  if (done.length < 7) return `<p class="empty-tip">记录满 7 天后开始分析（当前 ${done.length} 天）。坚持勾选诱因，规律会慢慢浮现。</p>`;
  const all = [...new Set(done.flatMap(k => state.entries[k].triggers))];
  const rows = all.map(tg => {
    const w = [], wo = [];
    done.forEach(k => {
      const hit = state.entries[k].triggers.includes(tg) || state.entries[addDays(k, -1)]?.triggers?.includes(tg);
      (hit ? w : wo).push(state.entries[k].itch);
    });
    const diff = w.length >= 3 && wo.length >= 3 ? Math.round((avg(w) - avg(wo)) * 10) / 10 + 0 : null;
    return { tg, n: w.length, diff };
  }).filter(r => r.diff != null).sort((a, b) => b.diff - a.diff);
  if (!rows.length) return '<p class="empty-tip">诱因样本还不够：每个诱因至少需要出现 3 次才会分析。</p>';
  const max = Math.max(1, ...rows.map(r => Math.abs(r.diff)));
  return `<div class="trig-list">${rows.slice(0, 8).map(r => `
    <div class="trig-row"><span class="tname">${esc(r.tg)}<em>${r.n} 天</em></span>
      <div class="tbar"><i class="${r.diff > 0 ? 'bad' : 'good'}" style="width:${(Math.abs(r.diff) / max) * 50}%;${r.diff > 0 ? 'left:50%' : 'right:50%'}"></i></div>
      <span class="tval ${r.diff > 0 ? 'bad' : 'good'}">${r.diff > 0 ? '+' : ''}${r.diff.toFixed(1)}</span></div>`).join('')}</div>
    <p class="tip">数值 = 接触当天及次日的平均瘙痒，比其余日子高（+）或低（−）多少分。相关不等于因果，仅作线索，建议与医生讨论。</p>`;
}

function medUsage(keys) {
  const meds = state.settings.meds;
  if (!meds.length) return '<p class="empty-tip">还没有添加药物。</p>';
  return meds.map(m => {
    const d = keys.filter(k => state.entries[k]?.meds?.includes(m.id)).length;
    return `<div class="mu-row"><span>${esc(m.name)}<em>${MED_TYPES[m.type]}</em></span><div class="bar"><i style="width:${(d / keys.length) * 100}%"></i></div><b>${d} 天</b></div>`;
  }).join('');
}

/* ========== 成就 / 回忆 / 奖励 ========== */
function viewAchv() {
  const pts = earned(), L = levelOf(pts), g = state.game, st = stars();
  const got = ACHVS.filter(a => g.achv[a.id]).length;
  const cgGot = CGS.filter(c => cgUnlocked(c.id)).length;
  return `
  <section class="card aff-card">
    <img src="${bustSrc('shy')}" alt="" class="aff-img">
    <div class="aff-info">
      <small>和小愈的好感度</small>
      <b class="aff-lv">Lv.${L.lv} <span>${L.title}</span></b>
      <div class="aff-bar big"><i style="width:${L.pct}%"></i></div>
      <span class="muted small">${L.toNext ? `累计 ${pts} 点 · 距下一级还差 ${L.toNext}` : `累计 ${pts} 点 · 已满级 ♥`}</span>
      <div class="aff-stats"><div><b>⭐ ${st}</b><small>可用星星</small></div><div><b>${got}/${ACHVS.length}</b><small>成就</small></div><div><b>${cgGot}/${CGS.length}</b><small>回忆 CG</small></div></div>
    </div>
  </section>

  <section class="card">
    <div class="card-head"><h3>回忆相册</h3><span class="hint">达成条件解锁特别 CG</span></div>
    <div class="cg-grid">${CGS.map(c => {
      const ok = cgUnlocked(c.id);
      return `<button class="cg-tile ${ok ? '' : 'locked'}" data-act="cg" data-id="${c.id}" ${ok ? '' : `title="解锁条件：${c.how}"`}>
        <img src="${cgSrc(c.id)}" alt="" loading="lazy" onerror="this.classList.add('missing')">
        <span class="cg-name">${ok ? c.name : '？？？'}</span>${ok ? '' : `<span class="cg-lock">🔒<small>${c.how}</small></span>`}</button>`;
    }).join('')}</div>
  </section>

  <section class="card">
    <div class="card-head"><h3>奖励兑换</h3><span class="hint">给自己设定真实的奖励吧</span></div>
    <div class="shop">${g.rewards.map(r => `
      <div class="shop-item">
        <span class="shop-ic">${esc(r.icon || '🎁')}</span>
        <div class="shop-main"><b>${esc(r.name)}</b><div class="shop-bar"><i style="width:${Math.min(100, (st / r.cost) * 100)}%"></i></div><small>⭐ ${r.cost}${st < r.cost ? ` · 还差 ${r.cost - st}` : ' · 可以兑换！'}</small></div>
        <button class="btn ${st >= r.cost ? 'primary' : ''}" data-act="redeem" data-id="${r.id}" ${st >= r.cost ? '' : 'disabled'}>兑换</button>
        <button class="icon-btn sm" data-act="delReward" data-id="${r.id}" aria-label="删除">✕</button>
      </div>`).join('') || '<p class="empty-tip">还没有奖励，添加一个吧！</p>'}</div>
    <form class="add-row" id="addReward">
      <input name="icon" class="icon-input" value="🎁" maxlength="2" aria-label="图标">
      <input name="name" placeholder="奖励内容，如 周末去吃火锅" required maxlength="24">
      <input name="cost" type="number" min="10" max="99999" value="500" class="cost-input" aria-label="所需星星" required>
      <button class="btn primary">添加</button>
    </form>
    <p class="tip">⭐ 获取方式：每日任务最多 50⭐ · POEM 自评 30⭐ · 每天上传照片 15⭐ · 解锁成就额外奖励。好感度只增不减，兑换奖励不会降低好感度。</p>
    ${g.redeemed.length ? `<details class="history"><summary>兑换记录（${g.redeemed.length}）</summary><ul>${[...g.redeemed].reverse().map(r => `<li><span>${r.date}</span>${esc(r.name)}<em>-${r.cost}⭐</em></li>`).join('')}</ul></details>` : ''}
  </section>

  <section class="card">
    <div class="card-head"><h3>成就</h3><span class="hint">${got} / ${ACHVS.length}</span></div>
    <div class="achv-grid">${ACHVS.map(a => {
      const ok = !!g.achv[a.id], hide = a.hidden && !ok;
      return `<div class="achv ${ok ? 'ok' : ''} t-${a.tier}">
        <span class="achv-ic">${hide ? '❔' : a.icon}</span>
        <div><b>${hide ? '隐藏成就' : a.name}</b><small>${hide ? '和小愈多互动试试？' : a.desc}</small>
        <span class="achv-meta"><i class="tier">${TIER[a.tier]}</i>+${a.pts}⭐${a.cg ? ' · 🎁CG' : ''}${ok ? ` · ${fmtShort(g.achv[a.id])}` : ''}</span></div>
      </div>`;
    }).join('')}</div>
  </section>`;
}

function openCG(id) {
  const c = CGS.find(x => x.id === id);
  if (!c) return;
  if (!cgUnlocked(id)) { say({ t: `这张回忆还没解锁哦～条件是：${c.how}。`, e: 'shy' }); return; }
  openModal(`
    <div class="cg-view">
      <img src="${cgSrc(id)}" alt="${c.name}" onerror="this.classList.add('missing')">
      <button class="icon-btn cg-close" data-act="close" aria-label="关闭">✕</button>
      <div class="cg-dialog"><div class="nametag">小愈</div><p>${c.line}</p><span class="cg-title">— ${c.name} —</span></div>
    </div>`, 'cg');
}

/* ---------- 解锁弹窗 ---------- */
function showNextUnlock() {
  if (!unlockQueue.length || !$('#modal').hidden || document.body.classList.contains('reporting')) return;
  const u = unlockQueue.shift();
  SFX.celebrate();
  if (u.type === 'achv') {
    const a = u.a, cg = a.cg && CGS.find(c => c.id === a.cg);
    openModal(`
      <div class="unlock t-${a.tier}">
        <div class="sparkles"></div>
        <p class="unlock-k">✦ 成就解锁 ✦</p>
        <div class="unlock-badge"><span>${a.icon}</span></div>
        <h3>${a.name}</h3>
        <p class="muted">${a.desc}</p>
        <p class="unlock-pts">+${a.pts} ⭐ <i class="tier">${TIER[a.tier]}</i></p>
        ${cg ? `<div class="unlock-cg"><img src="${cgSrc(cg.id)}" alt="" onerror="this.classList.add('missing')"><span>🎁 解锁回忆 CG「${cg.name}」</span></div>` : ''}
        <div class="unlock-say"><img src="${bustSrc('proud')}" alt=""><p>${pick(['做到了呢！我就知道你可以的！', '好厉害！这个成就是属于你的～', '嘿嘿，我也替你开心！', '一步一步来，你已经走了这么远了。'])}</p></div>
        <div class="row">${cg ? `<button class="btn" data-act="close">稍后</button><button class="btn primary" data-act="viewCgNow" data-id="${cg.id}">立即观看</button>` : '<button class="btn primary block" data-act="close">太好了！</button>'}</div>
      </div>`, 'unlock-modal');
    say({ t: `成就「${a.name}」解锁！+${a.pts}⭐`, e: 'proud' });
  } else {
    const L = LEVELS[u.lv - 1];
    const cg = u.lv === 4 ? CGS.find(c => c.id === 'cg3') : null;
    openModal(`
      <div class="unlock t-rainbow">
        <div class="sparkles"></div>
        <p class="unlock-k">♥ 好感度提升 ♥</p>
        <div class="unlock-badge heart"><span>Lv.${u.lv}</span></div>
        <h3>${L.t}</h3>
        ${cg ? `<div class="unlock-cg"><img src="${cgSrc(cg.id)}" alt="" onerror="this.classList.add('missing')"><span>🎁 解锁回忆 CG「${cg.name}」</span></div>` : ''}
        <div class="unlock-say"><img src="${bustSrc('shy')}" alt=""><p>${LEVEL_LINES[u.lv - 1] || '谢谢你一直陪着我……'}</p></div>
        <div class="row">${cg ? `<button class="btn" data-act="close">稍后</button><button class="btn primary" data-act="viewCgNow" data-id="${cg.id}">立即观看</button>` : '<button class="btn primary block" data-act="close">嗯！</button>'}</div>
      </div>`, 'unlock-modal');
    say({ t: LEVEL_LINES[u.lv - 1] || '好感度提升了！', e: 'shy' });
  }
}

/* ========== 照片 ========== */
function viewPhotos() {
  const areas = ['全部', ...new Set(photos.map(p => p.area))];
  if (!areas.includes(ui.area)) ui.area = '全部';
  const list = photos.filter(p => ui.area === '全部' || p.area === ui.area);
  ui.sel = ui.sel.filter(id => photos.some(p => p.id === id));
  return `
  <label class="card upload">
    <input type="file" accept="image/*" id="photoInput" hidden>
    <span class="up-ic">📷</span>
    <span><b>拍照 / 上传患处照片 <em class="tagx">+15⭐/天</em></b><small>建议每周在相同光线、相同角度下拍一次</small></span>
  </label>
  ${photos.length > 0 ? `<div class="chips scroll">${areas.map(a => `<button class="chip ${ui.area === a ? 'on' : ''}" data-act="parea" data-v="${esc(a)}">${esc(a)}${a === '全部' ? ` ${photos.length}` : ''}</button>`).join('')}</div>` : ''}
  ${list.length ? `<p class="muted small sel-hint">点选照片查看；选中 2 张可以前后对比</p>
    <div class="pgrid">${list.map(p => {
      const si = ui.sel.indexOf(p.id);
      return `<button class="ptile ${si >= 0 ? 'sel' : ''}" data-act="psel" data-id="${p.id}">
        <img src="${photoURL(p)}" loading="lazy" alt="${esc(p.area)} ${p.date}">
        <span class="pmeta">${fmtShort(p.date)} · ${esc(p.area)}</span>${si >= 0 ? `<span class="pcheck">${si + 1}</span>` : ''}</button>`;
    }).join('')}</div>`
    : `<div class="card empty"><img class="empty-chara" src="${bustSrc('cheer')}" alt=""><p>还没有照片</p><small>照片只保存在你这台设备上，不会上传到服务器</small></div>`}
  ${ui.sel.length ? `<div class="selbar">
    <span>已选 ${ui.sel.length} 张</span>
    ${ui.sel.length === 2 ? '<button class="btn primary" data-act="compare">前后对比</button>' : '<button class="btn primary" data-act="pview">查看</button>'}
    <button class="btn ghost danger-text" data-act="pdel">删除</button>
    <button class="btn ghost" data-act="pclear">取消</button></div>` : ''}`;
}

function compressImage(file, max = 1600, q = 0.85) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => (b ? res(b) : rej(new Error('toBlob'))), 'image/jpeg', q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('load')); };
    img.src = url;
  });
}

let pending = null;
async function onPhotoFile(file) {
  let blob;
  try { blob = await compressImage(file); } catch { toast('无法读取这张图片'); return; }
  const todayAreas = state.entries[today()]?.areas || [];
  const def = ui.area !== '全部' ? ui.area : todayAreas[0] || AREAS[0];
  pending = { blob, url: URL.createObjectURL(blob), area: def };
  openModal(`
    <div class="modal-head"><h3>保存照片</h3><button class="icon-btn" data-act="close" aria-label="关闭">✕</button></div>
    <img class="preview" src="${pending.url}" alt="预览">
    <label class="field"><span>拍摄日期</span><input type="date" id="pDate" value="${today()}" max="${today()}"></label>
    <div class="field"><span>部位</span><div class="chips">${AREAS.map(a => `<button class="chip ${a === def ? 'on' : ''}" data-act="pickArea" data-v="${a}">${a}</button>`).join('')}</div></div>
    <button class="btn primary block" data-act="photoSave">保存照片</button>`);
}

function openCompare() {
  const [a, b] = ui.sel.map(id => photos.find(p => p.id === id)).sort((p, q) => p.date.localeCompare(q.date) || p.createdAt - q.createdAt);
  const ia = state.entries[a.date]?.itch, ib = state.entries[b.date]?.itch;
  openModal(`
    <div class="modal-head"><h3>前后对比</h3><button class="icon-btn" data-act="close" aria-label="关闭">✕</button></div>
    <div class="compare" style="--x:50%">
      <img src="${photoURL(b)}" alt="之后">
      <img src="${photoURL(a)}" alt="之前" class="before">
      <div class="divider"><span>⇆</span></div>
      <span class="ctag l">之前 · ${fmtShort(a.date)}</span><span class="ctag r">之后 · ${fmtShort(b.date)}</span>
      <input type="range" min="0" max="100" value="50" class="compare-range" aria-label="左右拖动对比">
    </div>
    <div class="compare-info">
      <div><small>相隔</small><b>${diffDays(a.date, b.date)} 天</b></div>
      <div><small>当天瘙痒</small><b>${ia ?? '–'} → ${ib ?? '–'}</b></div>
      <div><small>部位</small><b>${a.area === b.area ? esc(a.area) : `${esc(a.area)}/${esc(b.area)}`}</b></div>
    </div>`, 'wide');
  if (ia != null && ib != null) say(ib < ia ? { t: `从 ${ia} 分到 ${ib} 分……真的在变好呢！`, e: 'happy' } : { t: '变化不明显也没关系，湿疹本来就是慢慢好的。', e: 'normal' });
}

function openPhotoView(p) {
  const e = state.entries[p.date];
  openModal(`
    <div class="modal-head"><h3>${fmtDay(p.date)}</h3><button class="icon-btn" data-act="close" aria-label="关闭">✕</button></div>
    <img class="preview big" src="${photoURL(p)}" alt="">
    <div class="compare-info"><div><small>部位</small><b>${esc(p.area)}</b></div><div><small>当天瘙痒</small><b>${e?.itch ?? '–'}</b></div><div><small>保湿</small><b>${e ? e.moist.filter(Boolean).length + '/3' : '–'}</b></div></div>`, 'wide');
}

async function deletePhotos(ids) {
  for (const id of ids) {
    await PhotoDB.del(id);
    if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
  }
  photos = photos.filter(p => !ids.includes(p.id));
}

/* ========== 我的 ========== */
function viewMe() {
  const s = state.settings;
  const total = Object.keys(state.entries).filter(isDone).length;
  return `
  <section class="card profile">${LOGO}<div><b>${nick() ? esc(nick()) + ' 的湿疹日记' : '肤愈 · 湿疹日记'}</b><small>已记录 ${total} 天 · ${photos.length} 张照片 · ${state.poem.length} 次自评</small></div></section>

  <section class="card">
    <div class="card-head"><h3>个性化</h3></div>
    <label class="field"><span>小愈该怎么称呼你？</span><input id="nickInput" value="${esc(s.nickname)}" maxlength="10" placeholder="例如：小明、前辈、哥哥……"></label>
    <div class="field"><span>主题</span><div class="seg">${[['auto', '跟随时间'], ['day', '白天'], ['night', '夜晚']].map(([v, t]) => `<button data-act="theme" data-v="${v}" class="${s.theme === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <label class="switch-row"><span>樱花飘落特效</span><input type="checkbox" id="petalToggle" ${s.petals ? 'checked' : ''}><i class="switch"></i></label>
    <label class="switch-row" data-sfx-skip><span>音效</span><input type="checkbox" id="sfxToggle" ${sfxEnabled() ? 'checked' : ''}><i class="switch"></i></label>
    <label class="switch-row" data-sfx-skip><span>语音</span><input type="checkbox" id="voiceToggle" ${voiceEnabled() ? 'checked' : ''}><i class="switch"></i></label>
  </section>

  <section class="card">
    <div class="card-head"><h3>我的药物</h3></div>
    <div class="list">${s.meds.map(m => `
      <div class="list-item">
        <div class="li-main"><b>${esc(m.name)}</b><span class="badge soft">${MED_TYPES[m.type]}</span></div>
        ${m.type === 'steroid' ? `<label class="inline">连续上限 <input type="number" min="0" max="90" value="${m.maxDays || 0}" data-med-max="${m.id}"> 天</label>` : ''}
        <button class="icon-btn sm" data-act="delMed" data-id="${m.id}" aria-label="删除">✕</button>
      </div>`).join('') || '<p class="empty-tip">还没有药物</p>'}</div>
    <form class="add-row" id="addMed">
      <input name="name" placeholder="药物名称，如 丁酸氢化可的松乳膏" required maxlength="30">
      <select name="type">${Object.entries(MED_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <button class="btn primary">添加</button>
    </form>
    <p class="tip">外用激素可以按医嘱设置"连续使用上限"，接近上限时首页会提醒你。填 0 表示不提醒。</p>
  </section>

  <section class="card">
    <div class="card-head"><h3>每日提醒</h3></div>
    <div class="list">${s.reminders.map(r => `
      <div class="list-item rem">
        <input type="time" value="${r.time}" data-rem-time="${r.id}">
        <input value="${esc(r.label)}" data-rem-label="${r.id}" maxlength="30" aria-label="提醒内容">
        <button class="icon-btn sm" data-act="delRem" data-id="${r.id}" aria-label="删除">✕</button>
      </div>`).join('')}</div>
    <div class="row"><button class="btn" data-act="addRem">＋ 添加提醒</button><button class="btn primary" data-act="ics">添加到手机日历</button></div>
    <p class="tip">网页无法在后台准时推送通知，所以这里会生成一个 .ics 日历文件。打开后，手机日历会添加每天重复的提醒。</p>
  </section>

  <section class="card">
    <div class="card-head"><h3>就诊报告</h3></div>
    <p class="muted small">汇总近 4 周的瘙痒趋势、POEM 评分、用药、发作部位和诱因，可打印或保存为 PDF，复诊时给医生看。（报告使用简洁的正式样式）</p>
    <button class="btn primary block" data-act="report">生成报告</button>
  </section>

  <section class="card">
    <div class="card-head"><h3>数据</h3></div>
    <div class="row wrap">
      <button class="btn" data-act="export">导出备份</button>
      <button class="btn" data-act="exportFull">导出（含照片）</button>
      <label class="btn">导入备份<input type="file" accept="application/json,.json" id="importInput" hidden></label>
      <button class="btn" data-act="demo">填充演示数据</button>
    </div>
    <button class="btn ghost danger-text block" data-act="wipe">清空所有数据</button>
    <p class="tip">🔒 所有数据只保存在当前浏览器中，不会上传到服务器。换手机或清理浏览器数据前，请先导出备份。</p>
  </section>
  ${syncCardHTML()}
  <p class="disclaimer">本工具仅用于个人记录，不构成医疗建议。用药与治疗方案请遵医嘱。<br>角色与插画为原创看板娘「小愈」。</p>`;
}

/* ---------- 就诊报告（保持正式样式） ---------- */
function openReport() {
  const t = today(), keys = daysBack(t, 28), done = keys.filter(isDone);
  const itchOf = ks => avg(ks.filter(isDone).map(k => state.entries[k].itch));
  const a1 = itchOf(keys.slice(0, 14)), a2 = itchOf(keys.slice(14));
  const poems = sortedPoem().filter(p => p.date >= keys[0]);
  const tally = field => {
    const m = {};
    done.forEach(k => state.entries[k][field].forEach(v => { m[v] = (m[v] || 0) + 1; }));
    return Object.entries(m).sort((x, y) => y[1] - x[1]);
  };
  const areas = tally('areas'), trigs = tally('triggers');
  const moistRate = done.length ? done.reduce((s, k) => s + state.entries[k].moist.filter(Boolean).length, 0) / (done.length * 3) : null;
  const badSleep = done.filter(k => state.entries[k].sleep >= 1).length;
  const notes = done.filter(k => state.entries[k].note?.trim()).slice(-10);
  const medNames = id => state.settings.meds.find(m => m.id === id);

  $('#report').innerHTML = `
  <div class="report-bar no-print"><button class="btn" data-act="closeReport">← 返回</button><button class="btn primary" data-act="print">打印 / 保存 PDF</button></div>
  <article class="report-page">
    <header class="r-head">${LOGO}<div><h1>湿疹病情记录报告</h1><p>${fmtDay(keys[0])} — ${fmtDay(t)}（共 28 天） · 生成于 ${new Date().toLocaleString('zh-CN', { hour12: false })}</p></div></header>
    <section class="r-grid">
      <div><small>记录天数</small><b>${done.length} / 28</b></div>
      <div><small>平均瘙痒 (0–10)</small><b>${round1(itchOf(keys))}</b></div>
      <div><small>前 2 周 → 后 2 周</small><b>${round1(a1)} → ${round1(a2)}</b></div>
      <div><small>保湿完成率</small><b>${moistRate == null ? '–' : Math.round(moistRate * 100) + '%'}</b></div>
      <div><small>睡眠受影响</small><b>${badSleep} 天</b></div>
      <div><small>最近 POEM</small><b>${poems.length ? `${poems.at(-1).score} (${poemLevel(poems.at(-1).score).t})` : '–'}</b></div>
    </section>
    <h2>瘙痒趋势</h2>
    ${done.length ? lineChart(keys, 'report', false) : '<p>暂无数据</p>'}
    <h2>POEM 自评</h2>
    ${poems.length ? `<div class="table-wrap"><table><thead><tr><th>日期</th><th>总分</th><th>分级</th><th>瘙痒</th><th>睡眠</th><th>出血</th><th>渗液</th><th>皲裂</th><th>脱屑</th><th>干燥</th></tr></thead><tbody>
      ${poems.map(p => `<tr><td>${p.date}</td><td><b>${p.score}</b></td><td>${poemLevel(p.score).t}</td>${p.answers.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="r-note">各项 0–4 分：0 天=0，1–2 天=1，3–4 天=2，5–6 天=3，每天=4。</p>` : '<p>此期间无评估</p>'}
    <h2>用药情况</h2>
    <table><thead><tr><th>药物</th><th>类型</th><th>使用天数</th><th>当前连续</th></tr></thead><tbody>
      ${state.settings.meds.map(m => `<tr><td>${esc(m.name)}</td><td>${MED_TYPES[m.type]}</td><td>${keys.filter(k => state.entries[k]?.meds?.includes(m.id)).length} 天</td><td>${consecutive(m.id, t) || consecutive(m.id, addDays(t, -1))} 天</td></tr>`).join('') || '<tr><td colspan="4">无</td></tr>'}
    </tbody></table>
    <div class="r-two">
      <div><h2>发作部位（天数）</h2><p>${areas.map(([k, v]) => `${esc(k)} ${v}`).join('、') || '无记录'}</p></div>
      <div><h2>记录到的诱因（天数）</h2><p>${trigs.map(([k, v]) => `${esc(k)} ${v}`).join('、') || '无记录'}</p></div>
    </div>
    ${notes.length ? `<h2>备注摘录</h2><ul class="r-notes">${notes.map(k => {
      const e = state.entries[k];
      return `<li><b>${fmtShort(k)}</b>（瘙痒 ${e.itch}${e.meds.length ? '，' + e.meds.map(id => esc(medNames(id)?.name || '')).filter(Boolean).join('/') : ''}）${esc(e.note)}</li>`;
    }).join('')}</ul>` : ''}
    <p class="r-note">本报告由患者通过"肤愈 · 湿疹日记"自行记录生成，仅供就诊参考。</p>
  </article>`;
  document.body.classList.add('reporting');
  $('#report').hidden = false;
  window.scrollTo(0, 0);
  if (!state.game.flags.report) { state.game.flags.report = true; save(); }
}
function closeReport() { document.body.classList.remove('reporting'); $('#report').hidden = true; $('#report').innerHTML = ''; render(); }

/* ---------- 导出 / 导入 ---------- */
function download(name, content, type) {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

async function exportData(withPhotos) {
  const data = { app: 'fuyu-eczema', exportedAt: new Date().toISOString(), ...state };
  if (withPhotos) {
    toast('正在打包照片…');
    data.photos = await Promise.all(photos.map(async p => ({ id: p.id, date: p.date, area: p.area, createdAt: p.createdAt, data: await blobToDataURL(p.blob) })));
  }
  download(`肤愈备份-${today()}${withPhotos ? '-含照片' : ''}.json`, JSON.stringify(data), 'application/json');
  toast('备份已导出');
  if (!state.game.flags.backup) { state.game.flags.backup = true; save(); render(); }
}

async function importData(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data.entries !== 'object' || !data.settings) throw new Error('格式不对');
    if (!confirm(`将用备份覆盖当前数据（${Object.keys(data.entries).length} 天记录${data.photos ? `、${data.photos.length} 张照片` : ''}），确定吗？`)) return;
    const { photos: ph, app, exportedAt, ...rest } = data;
    state = normalize(rest); save();
    if (Array.isArray(ph)) {
      await PhotoDB.clear();
      urlCache.forEach(u => URL.revokeObjectURL(u)); urlCache.clear();
      for (const p of ph) await PhotoDB.put({ id: p.id, date: p.date, area: p.area, createdAt: p.createdAt, blob: await (await fetch(p.data)).blob() });
      await loadPhotos();
    }
    toast('导入成功'); applyTheme(); render();
  } catch (e) { toast('导入失败：' + e.message); }
}

function exportICS() {
  const s = state.settings.reminders;
  if (!s.length) { toast('请先添加提醒'); return; }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const day = today().replace(/-/g, '');
  const link = location.origin + location.pathname;
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FuYu//Eczema Diary//CN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:肤愈 · 湿疹提醒'];
  s.forEach(r => L.push('BEGIN:VEVENT', `UID:fuyu-${r.id}@eczema-diary`, `DTSTAMP:${stamp}`,
    `DTSTART:${day}T${r.time.replace(':', '')}00`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${r.label.replace(/[,;\\]/g, ' ')}`, `DESCRIPTION:小愈在等你打卡哦～ ${link}`, `URL:${link}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${r.label.replace(/[,;\\]/g, ' ')}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'));
  L.push('END:VCALENDAR');
  download('肤愈-每日提醒.ics', L.join('\r\n'), 'text/calendar');
  toast('已生成日历文件，打开它即可添加提醒');
}

/* 演示数据 */
function fillDemo() {
  if (Object.keys(state.entries).length && !confirm('演示数据会覆盖近 60 天的记录，确定吗？')) return;
  const t = today(), meds = state.settings.meds;
  const steroid = meds.find(m => m.type === 'steroid'), tci = meds.find(m => m.type === 'tci');
  let prevLate = false;
  for (let i = 59; i >= 0; i--) {
    const k = addDays(t, -i);
    if (i > 0 && (i === 40 || i === 25)) { delete state.entries[k]; prevLate = false; continue; }
    const trig = TRIGGERS.filter(x => x !== '熬夜' && Math.random() < 0.06);
    const late = Math.random() < 0.18;
    if (late) trig.push('熬夜');
    const base = 8 - (59 - i) * 0.1 + (Math.random() - 0.5) * 1.6 + (late ? 1.6 : 0) + (prevLate ? 1 : 0);
    prevLate = late;
    const itch = Math.max(0, Math.min(10, Math.round(base)));
    const useSteroid = steroid && i > 45, useTci = tci && i <= 45;
    const good = i < 20;
    state.entries[k] = {
      itch, sleep: itch >= 7 ? 2 : itch >= 4 ? 1 : 0,
      moist: good ? [true, true, true] : [Math.random() < 0.75, Math.random() < 0.6, Math.random() < 0.85],
      meds: [useSteroid && steroid.id, useTci && tci.id].filter(Boolean),
      areas: ['肘窝', itch > 5 ? '颈部' : null, itch > 6 ? '手部' : null].filter(Boolean),
      triggers: trig, note: i % 9 === 0 ? (itch > 5 ? '晚上抓得厉害，下次试试剪短指甲' : '皮肤比之前光滑一些了') : '',
    };
  }
  state.poem = [56, 42, 28, 14, 0].map((d, i) => {
    const answers = [[4, 3, 1, 1, 2, 3, 4], [4, 2, 1, 0, 2, 3, 3], [3, 1, 0, 0, 1, 2, 3], [2, 1, 0, 0, 1, 1, 2], [1, 0, 0, 0, 0, 1, 2]][i];
    return { date: addDays(t, -d), answers, score: answers.reduce((a, b) => a + b, 0) };
  });
  save(); toast('已填充 60 天演示数据'); location.hash = 'achv'; render(true);
}

/* ---------- 主题 & 特效 ---------- */
function applyTheme() {
  const th = state.settings.theme;
  const h = new Date().getHours();
  const night = th === 'night' || (th === 'auto' && (h >= 18 || h < 6));
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  const bg = `url(assets/bg/${night ? 'night' : 'day'}.webp)`;
  $('#bgLayer').style.backgroundImage = bg;
  $('#scene').style.setProperty('--scene-bg', bg);
  const p = $('#petals');
  p.innerHTML = state.settings.petals
    ? Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 7.3 + Math.random() * 5) % 100}%;animation-delay:${(-Math.random() * 14).toFixed(1)}s;animation-duration:${(10 + Math.random() * 8).toFixed(1)}s;--s:${(0.6 + Math.random() * 0.7).toFixed(2)};--dx:${Math.round(Math.random() * 160 - 40)}px"></i>`).join('')
    : '';
}

/* ---------- 弹窗 & 提示 ---------- */
function openModal(html, cls = '') {
  const m = $('#modal');
  m.className = `modal ${cls}`;
  m.innerHTML = `<div class="sheet">${html}</div>`;
  m.hidden = false;
  document.body.classList.add('noscroll');
}
function closeModal() {
  const m = $('#modal');
  m.hidden = true; m.innerHTML = '';
  document.body.classList.remove('noscroll');
  if (pending) { URL.revokeObjectURL(pending.url); pending = null; }
  setTimeout(showNextUnlock, 250);
}
let toastTimer;
function toast(msg, celebrate = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `show${celebrate ? ' celebrate' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, celebrate ? 2600 : 1800);
}
function onFirstCheckin(k, v) {
  if (k !== today()) { toast('已补记 ' + fmtShort(k)); return; }
  const n = streak().count;
  SFX.success();
  toast(`✓ 今日打卡完成 · 连续 ${n} 天 · +10⭐`, true);
  if (navigator.vibrate) navigator.vibrate(20);
  say(v >= 7 ? { t: '今天很痒吗……辛苦了。我陪着你，我们一起慢慢来。', e: 'worried' }
    : v <= 2 ? { t: '今天状态很好呢！要继续保持哦～', e: 'happy' }
    : { t: `打卡完成！连续 ${n} 天了，继续加油吧！`, e: 'cheer' });
}

/* =========================================================
   音效系统（Web Audio 现场合成，不用任何音频文件）
   - 开关只存 localStorage「fuyu-sfx」，不进 state、不参与云同步
   - 分层：普通点击（5 个音池随机 + 音高浮动）/ 保存成功（小铃）/
     成就解锁（琶音 + 闪光）/ 小愈互动（3 变体，元素带 data-sfx="yu"）
   ========================================================= */
const SFX_KEY = 'fuyu-sfx';
let sfxCtx = null, sfxMaster = null;
function sfxEnabled() { try { return localStorage.getItem(SFX_KEY) !== '0'; } catch { return true; } }
function sfxSetEnabled(on) { try { localStorage.setItem(SFX_KEY, on ? '1' : '0'); } catch { /* 忽略 */ } }
function sfxAC() {
  if (!sfxCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    sfxCtx = new AC();
    sfxMaster = sfxCtx.createGain();
    sfxMaster.gain.value = 0.22;   // 主增益克制，柔和不刺耳
    sfxMaster.connect(sfxCtx.destination);
  }
  if (sfxCtx.state === 'suspended') sfxCtx.resume();
  return sfxCtx;
}
/* 单音：f 起始频率，f2 结束频率（滑音），t 延迟（秒），dur 时长，vol 相对音量 */
function sfxTone({ f = 660, f2 = null, t = 0, dur = 0.09, type = 'sine', vol = 0.4 }) {
  const ac = sfxAC();
  if (!ac || !sfxMaster) return;
  const t0 = ac.currentTime + t;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(30, f), t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(sfxMaster);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
/* 普通点击音池：5 个各不相同的轻响，随机抽取、不连抽同一个，每次再叠 ±6% 随机音高 */
const SFX_CLICK_POOL = [
  j => sfxTone({ f: 540 * j, f2: 170 * j, dur: 0.10, vol: 0.55 }),                  // 啵（气泡）
  j => sfxTone({ f: 840 * j, dur: 0.05, type: 'triangle', vol: 0.40 }),              // 嗒
  j => { sfxTone({ f: 660 * j, dur: 0.06, vol: 0.42 }); sfxTone({ f: 990 * j, t: 0.045, dur: 0.07, vol: 0.32 }); }, // 双音小铃
  j => sfxTone({ f: 1180 * j, dur: 0.04, type: 'triangle', vol: 0.30 }),             // 滴
  j => sfxTone({ f: 340 * j, f2: 210 * j, dur: 0.08, type: 'triangle', vol: 0.50 }), // 笃（木鱼感）
];
let sfxLastClick = -1;
function sfxClick() {
  if (!sfxEnabled()) return;
  let i = Math.floor(Math.random() * SFX_CLICK_POOL.length);
  if (i === sfxLastClick) i = (i + 1) % SFX_CLICK_POOL.length;
  sfxLastClick = i;
  SFX_CLICK_POOL[i](0.94 + Math.random() * 0.12);
}
/* 保存成功：两音小铃 + 一点高泛音，和成就音区分 */
function sfxSuccess() {
  if (!sfxEnabled()) return;
  sfxTone({ f: 1318.5, dur: 0.26, vol: 0.38 });
  sfxTone({ f: 1760, t: 0.09, dur: 0.30, vol: 0.36 });
  sfxTone({ f: 2637, t: 0.18, dur: 0.28, vol: 0.13 });
}
/* 成就解锁 / 好感度提升：上扬琶音 + 高音闪烁 */
function sfxCelebrate() {
  if (!sfxEnabled()) return;
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
    sfxTone({ f, t: i * 0.085, dur: 0.34, type: 'triangle', vol: 0.36 });
    sfxTone({ f: f * 2, t: i * 0.085, dur: 0.20, vol: 0.11 });
  });
  [2093, 2637, 2093, 3136].forEach((f, i) => sfxTone({ f, t: 0.46 + i * 0.06, dur: 0.16, vol: 0.13 }));
}
/* 小愈互动：3 个可爱变体随机 */
const SFX_YU_POOL = [
  () => { sfxTone({ f: 880, f2: 1560, dur: 0.10, vol: 0.38 }); sfxTone({ f: 1180, f2: 1760, t: 0.09, dur: 0.12, vol: 0.28 }); }, // 啾啾上扬
  () => { sfxTone({ f: 720, f2: 260, dur: 0.09, vol: 0.48 }); sfxTone({ f: 760, f2: 300, t: 0.10, dur: 0.10, vol: 0.42 }); },   // 啵啵
  () => [1046.5, 1318.5, 1568].forEach((f, i) => sfxTone({ f, t: i * 0.07, dur: 0.12, vol: 0.30 })),                            // 三连音
];
function sfxYu() { if (sfxEnabled()) pick(SFX_YU_POOL)(); }
const SFX = { click: sfxClick, success: sfxSuccess, celebrate: sfxCelebrate, yu: sfxYu, enabled: sfxEnabled, setEnabled: sfxSetEnabled };

/* 首次用户手势时预热 AudioContext（浏览器自动播放策略：懒创建 + resume） */
document.addEventListener('pointerdown', () => { if (sfxEnabled()) sfxAC(); }, { passive: true });
/* 全局点击音（事件委托）：小愈元素（data-sfx="yu"）只响专属音、不与普通音叠响；data-sfx-skip 的元素完全跳过 */
document.addEventListener('click', ev => {
  if (!sfxEnabled()) return;
  const t = ev.target;
  if (!(t instanceof Element)) return;
  if (t.closest('[data-sfx="yu"]')) { sfxYu(); return; }
  if (t.closest('[data-sfx-skip]')) return;
  if (t.closest('button, a, [role="button"], label, summary')) sfxClick();
});

/* =========================================================
   小愈语音（微软晓晓音色预合成 mp3，按台词原文查表播放）
   - 开关只存 localStorage「fuyu-voice」，不进 state、不参与云同步
   - showLine() 每显示一行新台词时查 VOICE_MAP：命中才播，未命中
     （带模板插值的动态句）保持安静；新一句开始前先停掉上一句
   ========================================================= */
const VOICE_MAP = {
  "要记得多喝水哦，身体里面也要保湿～": "assets/voice/v01.mp3",
  "指甲剪短一点，晚上不小心抓到也不容易伤到皮肤。": "assets/voice/v02.mp3",
  "洗澡水不要太烫，温温的就好啦。": "assets/voice/v03.mp3",
  "纯棉的衣服对皮肤最温柔了！": "assets/voice/v04.mp3",
  "压力大的时候，深呼吸……对，就是这样。": "assets/voice/v05.mp3",
  "我、我才不是因为想见你才一直在这里的！": "assets/voice/v06.mp3",
  "今天也辛苦了。有我陪着你呢。": "assets/voice/v07.mp3",
  "出门前别忘了防晒哦，紫外线对现在的皮肤可不友好。": "assets/voice/v08.mp3",
  "枕套被套勤换洗，睡个干净舒服的觉～": "assets/voice/v09.mp3",
  "夜深了就早点休息吧。睡着的时候，皮肤也在悄悄努力修复呢。": "assets/voice/v10.mp3",
  "管住嘴也是修行哦……辣的甜的，先让皮肤缓一缓。": "assets/voice/v11.mp3",
  "最近和你说话越来越自然了呢……嘿嘿。": "assets/voice/v12.mp3",
  "有你在身边，我也变得更有干劲了！": "assets/voice/v13.mp3",
  "不用说我也知道，你今天一定又很努力吧？": "assets/voice/v14.mp3",
  "不管去哪里，我都想陪着你。": "assets/voice/v15.mp3",
  "能遇见你，大概是命中注定吧……啊、我什么都没说！": "assets/voice/v16.mp3",
  "谢谢你，一直一直坚持下来。以后也请多指教。": "assets/voice/v17.mp3",
  "谢谢你一直陪着我……": "assets/voice/v18.mp3",
  "好感度提升了！": "assets/voice/v19.mp3",
  "保湿 +5⭐！皮肤喝饱水啦～": "assets/voice/v20.mp3",
  "好棒！洗澡后马上涂效果最好哦。": "assets/voice/v21.mp3",
  "滋润滋润～ 摸起来一定软软的。": "assets/voice/v22.mp3",
  "涂好啦！等它慢慢吸收，再穿衣服哦。": "assets/voice/v23.mp3",
  "薄薄一层、均匀涂开，这样刚刚好～": "assets/voice/v24.mp3",
  "按时用药，真乖～": "assets/voice/v25.mp3",
  "药要按医生说的量涂哦。": "assets/voice/v26.mp3",
  "一步一步来，按医生交代的做准没错。": "assets/voice/v27.mp3",
  "呀！突、突然戳我干什么啦……": "assets/voice/v28.mp3",
  "嗯？有什么事吗？": "assets/voice/v29.mp3",
  "再戳的话……我要生气了哦！（其实没有）": "assets/voice/v30.mp3",
  "……要好好涂药哦，这才是正事！": "assets/voice/v31.mp3",
  "诶嘿嘿～": "assets/voice/v32.mp3",
  "你、你是不是很闲啊？那就去涂一次保湿吧！": "assets/voice/v33.mp3",
  "戳、戳……好啦，我知道你在这里。": "assets/voice/v34.mp3",
  "被你抓到我在发呆了……就一下下嘛。": "assets/voice/v35.mp3",
  "轻、轻一点！我的脸蛋又不是按钮……": "assets/voice/v36.mp3",
  "先拖动下面的瘙痒滑块，告诉我今天感觉怎么样？": "assets/voice/v37.mp3",
  "从今天开始，我会一直陪着你的！": "assets/voice/v38.mp3",
  "今天好像很难受呢……": "assets/voice/v39.mp3",
  "忍住不要抓哦，可以冷敷一下，或者按医生说的用药。": "assets/voice/v40.mp3",
  "我会一直在这里陪你的。": "assets/voice/v41.mp3",
  "今天的任务全部完成啦！": "assets/voice/v42.mp3",
  "你真的很努力呢……我都有好好看在眼里哦。": "assets/voice/v43.mp3",
  "这里会显示你的变化曲线。先记录几天看看吧！": "assets/voice/v44.mp3",
  "看吧，努力是会有回报的～": "assets/voice/v45.mp3",
  "最近好像有点反复呢……": "assets/voice/v46.mp3",
  "看看下面的「诱因线索」，说不定能找到原因。": "assets/voice/v47.mp3",
  "已经是最高等级了……以后也要一直在一起哦。": "assets/voice/v48.mp3",
  "照片要在同样的光线和角度下拍，对比才准确哦。": "assets/voice/v49.mp3",
  "照片只保存在你自己的设备上，放心吧～": "assets/voice/v50.mp3",
  "这里可以管理药物、提醒，还有告诉我该怎么称呼你～": "assets/voice/v51.mp3",
  "记得定期导出备份哦，不然……我会把你忘掉的。（小声）": "assets/voice/v52.mp3",
  "变化不明显也没关系，湿疹本来就是慢慢好的。": "assets/voice/v53.mp3",
  "今天很痒吗……辛苦了。我陪着你，我们一起慢慢来。": "assets/voice/v54.mp3",
  "今天状态很好呢！要继续保持哦～": "assets/voice/v55.mp3",
  "三次保湿全部完成！今天的你闪闪发光✨": "assets/voice/v56.mp3",
  "这周辛苦了……没关系，有起伏很正常，我们一起调整。": "assets/voice/v57.mp3",
  "自评完成！每周坚持做，变化就会看得很清楚。": "assets/voice/v58.mp3",
  "好好享受吧，然后……明天也要继续加油哦！": "assets/voice/v59.mp3",
  "照片收好啦～以后对比一定会看到进步的！": "assets/voice/v60.mp3",
  "……初次见面，我是小愈。从今天开始请多指教！": "assets/voice/v61.mp3",
  "那我就继续叫你「你」好了～": "assets/voice/v62.mp3",
};
const VOICE_KEY = 'fuyu-voice';
function voiceEnabled() { try { return localStorage.getItem(VOICE_KEY) !== '0'; } catch { return true; } }
function voiceSetEnabled(on) { try { localStorage.setItem(VOICE_KEY, on ? '1' : '0'); } catch { /* 忽略 */ } if (!on) stopVoice(); }
let voiceAudio = null;
function stopVoice() { if (voiceAudio) { try { voiceAudio.pause(); } catch { /* 忽略 */ } voiceAudio = null; } }
function playVoice(text) {
  stopVoice();
  if (!voiceEnabled()) return;
  const src = VOICE_MAP[text];
  if (!src) return;
  voiceAudio = new Audio(src);
  voiceAudio.play().catch(() => {});
}

/* ---------- 事件 ---------- */
const actions = {
  gotoTab(el) { location.hash = el.dataset.tab; },
  prev() { ui.date = addDays(ui.date, -1); render(); },
  next() { if (ui.date < today()) { ui.date = addDays(ui.date, 1); render(); } },
  goto(el) { ui.date = el.dataset.k; if (ui.tab !== 'today') location.hash = 'today'; else render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  sleep(el) { const v = +el.dataset.v; update(e => { e.sleep = e.sleep === v ? null : v; }); render(); },
  moist(el) {
    const i = +el.dataset.i;
    update(e => { e.moist[i] = !e.moist[i]; });
    const e = getEntry(ui.date);
    if (e.moist[i]) {
      if (e.moist.every(Boolean)) say({ t: '三次保湿全部完成！今天的你闪闪发光✨', e: 'happy' });
      else say({ t: pick(REACT.moist), e: 'cheer' });
    }
    render();
  },
  med(el) { update(e => toggleIn(e.meds, el.dataset.id)); if (getEntry(ui.date).meds.includes(el.dataset.id)) say({ t: pick(REACT.med), e: 'proud' }); render(); },
  area(el) { update(e => toggleIn(e.areas, el.dataset.v)); render(); },
  trig(el) { update(e => toggleIn(e.triggers, el.dataset.v)); if (getEntry(ui.date).triggers.includes(el.dataset.v)) say({ t: REACT.trig(el.dataset.v), e: 'normal' }); render(); },
  addTrig() {
    const v = prompt('添加一个自定义诱因（例如：芒果、游泳）')?.trim().slice(0, 12);
    if (!v) return;
    if (![...TRIGGERS, ...state.settings.customTriggers].includes(v)) state.settings.customTriggers.push(v);
    update(e => { if (!e.triggers.includes(v)) e.triggers.push(v); });
    render();
  },
  poem() { openPoem(); },
  pq(el) {
    const i = +el.dataset.i, v = +el.dataset.v;
    poemDraft[i] = v;
    $$('button', el.parentElement).forEach(b => b.classList.toggle('on', b === el));
    el.closest('.pq').classList.add('answered');
    updatePoemFoot();
  },
  poemSave() {
    const score = poemDraft.reduce((s, v) => s + v, 0), t = today();
    const prev = sortedPoem().filter(p => p.date !== t).at(-1);
    state.poem = state.poem.filter(p => p.date !== t);
    state.poem.push({ date: t, answers: [...poemDraft], score });
    save(); closeModal(); render();
    SFX.success();
    toast(`已保存 · POEM ${score} 分（${poemLevel(score).t}）· +30⭐`);
    say(prev && score < prev.score ? { t: `比上次少了 ${prev.score - score} 分！在变好哦！`, e: 'proud' }
      : prev && score > prev.score ? { t: '这周辛苦了……没关系，有起伏很正常，我们一起调整。', e: 'worried' }
      : { t: '自评完成！每周坚持做，变化就会看得很清楚。', e: 'happy' });
  },
  close() { closeModal(); },
  range(el) { ui.range = +el.dataset.v; render(); },
  cg(el) { openCG(el.dataset.id); },
  viewCgNow(el) { const id = el.dataset.id; unlockQueue.length = unlockQueue.length; closeModalSilently(); openCG(id); },
  redeem(el) {
    const r = state.game.rewards.find(x => x.id === el.dataset.id);
    if (!r || stars() < r.cost) return;
    if (!confirm(`花费 ${r.cost}⭐ 兑换「${r.name}」？`)) return;
    state.game.redeemed.push({ id: uid(), rewardId: r.id, name: r.name, cost: r.cost, date: today() });
    save(); render();
    toast(`🎁 兑换成功：${r.name}`, true);
    say([{ t: `兑换成功！「${r.name}」是你努力换来的奖励～`, e: 'happy' }, { t: '好好享受吧，然后……明天也要继续加油哦！', e: 'cheer' }]);
  },
  delReward(el) {
    const r = state.game.rewards.find(x => x.id === el.dataset.id);
    if (r && confirm(`删除奖励「${r.name}」？`)) { state.game.rewards = state.game.rewards.filter(x => x !== r); save(); render(); }
  },
  parea(el) { ui.area = el.dataset.v; ui.sel = []; render(); },
  psel(el) {
    const id = el.dataset.id;
    if (ui.sel.includes(id)) ui.sel = ui.sel.filter(x => x !== id);
    else ui.sel = [...ui.sel, id].slice(-2);
    render();
  },
  pclear() { ui.sel = []; render(); },
  pview() { const p = photos.find(x => x.id === ui.sel[0]); if (p) openPhotoView(p); },
  compare() { if (ui.sel.length === 2) openCompare(); },
  async pdel() {
    if (!confirm(`删除选中的 ${ui.sel.length} 张照片？此操作不可恢复。`)) return;
    await deletePhotos(ui.sel); ui.sel = []; render(); toast('已删除');
  },
  pickArea(el) { pending.area = el.dataset.v; $$('[data-act="pickArea"]').forEach(b => b.classList.toggle('on', b === el)); },
  async photoSave() {
    const date = $('#pDate').value || today();
    const p = { id: uid(), date, area: pending.area, createdAt: Date.now(), blob: pending.blob };
    try { await PhotoDB.put(p); } catch { toast('保存失败，存储空间可能不足'); return; }
    photos.push(p); sortPhotos(); closeModal(); render(); toast('照片已保存'); SFX.success();
    say({ t: '照片收好啦～以后对比一定会看到进步的！', e: 'proud' });
  },
  theme(el) { state.settings.theme = el.dataset.v; save(); applyTheme(); render(); },
  delMed(el) {
    const m = state.settings.meds.find(x => x.id === el.dataset.id);
    if (!m || !confirm(`删除药物"${m.name}"？历史记录中的用药标记也将不再显示。`)) return;
    state.settings.meds = state.settings.meds.filter(x => x.id !== m.id); save(); render();
  },
  addRem() { state.settings.reminders.push({ id: uid(), time: '12:00', label: '午间保湿' }); save(); render(); },
  delRem(el) { state.settings.reminders = state.settings.reminders.filter(r => r.id !== el.dataset.id); save(); render(); },
  ics() { exportICS(); },
  report() { openReport(); },
  closeReport() { closeReport(); },
  print() { window.print(); },
  export() { exportData(false); },
  exportFull() { exportData(true); },
  demo() { fillDemo(); },
  async wipe() {
    if (!confirm('确定清空所有记录、设置、成就和照片吗？建议先导出备份。')) return;
    if (prompt('请输入"清空"二字确认') !== '清空') return;
    localStorage.removeItem(KEY); await PhotoDB.clear().catch(() => {});
    urlCache.forEach(u => URL.revokeObjectURL(u)); urlCache.clear();
    state = defaultState(); photos = []; ui.date = today(); unlockQueue.length = 0;
    applyTheme(); render(); toast('已清空');
    say({ t: '……初次见面，我是小愈。从今天开始请多指教！', e: 'shy' });
  },
};
function closeModalSilently() {
  const m = $('#modal');
  m.hidden = true; m.innerHTML = '';
  document.body.classList.remove('noscroll');
}

document.addEventListener('click', ev => {
  const tab = ev.target.closest('.tabbar button');
  if (tab) { location.hash = tab.dataset.tab; return; }
  if (ev.target.id === 'modal') { closeModal(); return; }
  if (ev.target.closest('#dialog')) { advance(); return; }
  if (ev.target.id === 'chara') {
    state.game.pokes = (state.game.pokes || 0) + 1; save();
    say(pick(REACT.poke.filter(l => l.t !== dlg.full)));
    const c = ev.target; c.classList.remove('poked'); void c.offsetWidth; c.classList.add('poked');
    if (state.game.pokes === 10) checkAchievements();
    return;
  }
  if (ev.target.id === 'itch' && getEntry(ui.date)?.itch == null) {
    const v = +ev.target.value;
    update(e => { e.itch = v; }); onFirstCheckin(ui.date, v); render(); return;
  }
  const el = ev.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) { ev.preventDefault(); actions[el.dataset.act](el); }
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && !$('#modal').hidden) closeModal();
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.id === 'dialog') { ev.preventDefault(); advance(); }
});

let firstItch = false;
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'itch') {
    const v = +t.value;
    if (getEntry(ui.date)?.itch == null) firstItch = true;
    update(e => { e.itch = v; });
    t.classList.remove('unset'); t.style.setProperty('--c', itchColor(v));
    $('#itchNum').textContent = v; $('#itchWord').textContent = ITCH_WORDS[v];
    const d = $('#itchDisplay'); d.classList.remove('empty'); d.style.setProperty('--c', itchColor(v));
  } else if (t.id === 'note') {
    update(e => { e.note = t.value; });
  } else if (t.classList.contains('compare-range')) {
    t.parentElement.style.setProperty('--x', `${t.value}%`);
  }
});

document.addEventListener('change', ev => {
  const t = ev.target;
  if (t.id === 'itch') {
    if (firstItch) { firstItch = false; onFirstCheckin(ui.date, +t.value); }
    render();
  }
  else if (t.id === 'note') render();
  else if (t.id === 'photoInput' && t.files[0]) { onPhotoFile(t.files[0]); t.value = ''; }
  else if (t.id === 'importInput' && t.files[0]) { importData(t.files[0]); t.value = ''; }
  else if (t.id === 'nickInput') {
    state.settings.nickname = t.value.trim().slice(0, 10); save(); render();
    say(nick() ? { t: `「${nick()}」……嗯，记住了！以后就这么叫你啦～`, e: 'shy' } : { t: '那我就继续叫你「你」好了～', e: 'normal' });
  }
  else if (t.id === 'petalToggle') { state.settings.petals = t.checked; save(); applyTheme(); }
  else if (t.id === 'sfxToggle') { sfxSetEnabled(t.checked); if (t.checked) SFX.click(); }
  else if (t.id === 'voiceToggle') { voiceSetEnabled(t.checked); }
  else if (t.dataset.medMax) {
    const m = state.settings.meds.find(x => x.id === t.dataset.medMax);
    if (m) { m.maxDays = Math.max(0, Math.min(90, parseInt(t.value, 10) || 0)); save(); toast('已更新'); }
  } else if (t.dataset.remTime || t.dataset.remLabel) {
    const r = state.settings.reminders.find(x => x.id === (t.dataset.remTime || t.dataset.remLabel));
    if (r) { if (t.dataset.remTime) r.time = t.value || r.time; else r.label = t.value.trim() || r.label; save(); }
  }
});

document.addEventListener('submit', ev => {
  ev.preventDefault();
  const fd = new FormData(ev.target);
  if (ev.target.id === 'addMed') {
    const name = fd.get('name').trim(), type = fd.get('type');
    if (!name) return;
    state.settings.meds.push({ id: uid(), name, type, maxDays: type === 'steroid' ? 14 : 0 });
    save(); render(); toast('已添加 ' + name);
  } else if (ev.target.id === 'addReward') {
    const name = fd.get('name').trim(), cost = Math.max(10, Math.min(99999, parseInt(fd.get('cost'), 10) || 0));
    if (!name) return;
    state.game.rewards.push({ id: uid(), icon: (fd.get('icon') || '🎁').trim() || '🎁', name, cost });
    state.game.rewards.sort((a, b) => a.cost - b.cost);
    save(); render();
    say({ t: `「${name}」……好！攒够 ${cost} 颗星星就去兑换吧！`, e: 'cheer' });
  }
});

let resizeTimer, lastW = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (ui.tab === 'trends' && chartW() !== lastW) { lastW = chartW(); render(); } }, 200);
});

window.addEventListener('hashchange', () => {
  ui.tab = location.hash.slice(1) || 'today'; ui.sel = [];
  if (document.body.classList.contains('reporting')) { document.body.classList.remove('reporting'); $('#report').hidden = true; }
  render(true); window.scrollTo(0, 0);
  say(stageScript());
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const t = today();
  if (t !== lastToday) { if (ui.date === lastToday) ui.date = t; lastToday = t; render(); }
  applyTheme();
});

/* =========================================================
   云同步模块（Supabase REST，本地优先）
   - 未配置 SYNC_CFG 或未登录：完全不工作，本地功能不受任何影响
   - 状态：整表存 fuyu_state.data(jsonb)，靠 state.syncTs 做冲突裁决
   - 照片：blob 存私有 bucket「fuyu-photos」/<user_id>/<photo_id>，
     元信息随 state.photoMeta 一起同步，删除靠 state.deletedPhotos 墓碑防复活
   ========================================================= */
const SYNC_SESSION_KEY = 'fuyu-sync-session';
const syncUI = { msg: '', lastOk: 0 };
let syncSession = null;   // {access_token, refresh_token, expires_at, user_id, email}
let syncBooted = false;   // 启动拉取完成后才允许同步触发 render()
let syncPushTimer = null;
let syncPushing = false, syncPushQueued = false;
let syncPulling = false, syncLastPullAt = 0;

const syncEnabled = () => !!(SYNC_CFG.url && SYNC_CFG.anonKey);

function syncSetMsg(msg) {
  syncUI.msg = msg;
  const el = $('#syncStatus');
  if (el) el.textContent = msg;
}
function syncSaveSession() {
  try {
    if (syncSession) localStorage.setItem(SYNC_SESSION_KEY, JSON.stringify(syncSession));
    else localStorage.removeItem(SYNC_SESSION_KEY);
  } catch { /* 忽略 */ }
}
function syncLoadSession() {
  try { syncSession = JSON.parse(localStorage.getItem(SYNC_SESSION_KEY)); } catch { syncSession = null; }
  if (!syncSession || !syncSession.access_token || !syncSession.user_id) syncSession = null;
}

/* ---------- Auth（邮箱 + 密码） ---------- */
async function syncAuth(path, body) {
  const r = await fetch(`${SYNC_CFG.url}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: SYNC_CFG.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error_description || data.msg || data.message || `请求失败（${r.status}）`);
  return data;
}
function syncStoreAuth(data, email) {
  syncSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in || 3600) * 1000,
    user_id: data.user?.id,
    email: data.user?.email || email || '',
  };
  syncSaveSession();
}
async function syncRefresh() {
  if (!syncSession?.refresh_token) throw new Error('登录已失效，请重新登录');
  const data = await syncAuth('token?grant_type=refresh_token', { refresh_token: syncSession.refresh_token });
  syncStoreAuth(data, syncSession.email);
}
/* 带鉴权的请求：令牌临近过期先刷新；遇 401 刷新后重试一次 */
async function syncApi(path, opts = {}, retry = true) {
  if (!syncSession) throw new Error('未登录');
  if (Date.now() > (syncSession.expires_at || 0) - 30000) await syncRefresh();
  const r = await fetch(`${SYNC_CFG.url}${path}`, {
    ...opts,
    headers: { apikey: SYNC_CFG.anonKey, Authorization: `Bearer ${syncSession.access_token}`, ...(opts.headers || {}) },
  });
  if (r.status === 401 && retry) { await syncRefresh(); return syncApi(path, opts, false); }
  return r;
}

/* ---------- 状态推送（save() 后防抖 3 秒） ---------- */
function syncSchedulePush() {
  if (!syncEnabled() || !syncSession) return;
  clearTimeout(syncPushTimer);
  syncPushTimer = setTimeout(async () => {
    await syncPush();
    const changed = await syncPhotos().catch(() => false);
    if (changed) { await loadPhotos(); if (syncBooted && $('#modal').hidden) render(); }
  }, 3000);
}
async function syncPush() {
  if (!syncEnabled() || !syncSession) return;
  if (syncPushing) { syncPushQueued = true; return; }
  syncPushing = true;
  try {
    const r = await syncApi('/rest/v1/fuyu_state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ user_id: syncSession.user_id, data: state, updated_at: new Date().toISOString() }),
    });
    if (!r.ok) throw new Error(`推送失败（${r.status}）`);
    syncUI.lastOk = Date.now();
    syncSetMsg(`已同步 · ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`);
  } catch (e) {
    syncSetMsg('同步失败：' + e.message + '（数据已保存在本机）');
  } finally {
    syncPushing = false;
    if (syncPushQueued) { syncPushQueued = false; syncSchedulePush(); }
  }
}

/* ---------- 拉取与合并 ---------- */
const _poemKey = p => `${p.date}|${p.score}|${(p.answers || []).join(',')}`;
function syncMerge(local, remote) {
  const lt = local.syncTs || 0, rt = remote.syncTs || 0;
  const newer = rt > lt ? remote : local;   // settings / game / 标量字段以较新一方为准
  const older = rt > lt ? local : remote;
  const merged = normalize(JSON.parse(JSON.stringify(newer)));
  /* entries：按日期并集；同日内容不同时取 syncTs 大的一方那条 */
  merged.entries = {};
  for (const d of new Set([...Object.keys(local.entries || {}), ...Object.keys(remote.entries || {})])) {
    const a = local.entries?.[d], b = remote.entries?.[d];
    merged.entries[d] = a && b ? (JSON.stringify(a) === JSON.stringify(b) ? a : (rt > lt ? b : a)) : (a || b);
  }
  /* poem：按 日期+分数+答案 去重并集 */
  const seen = new Map();
  for (const p of [...(local.poem || []), ...(remote.poem || [])]) if (!seen.has(_poemKey(p))) seen.set(_poemKey(p), p);
  merged.poem = [...seen.values()];
  /* 照片墓碑：并集 */
  merged.deletedPhotos = [...new Set([...(local.deletedPhotos || []), ...(remote.deletedPhotos || [])])];
  /* photoMeta：并集（较新一方覆盖），并剔除已墓碑的 */
  merged.photoMeta = { ...(older.photoMeta || {}), ...(newer.photoMeta || {}) };
  for (const id of merged.deletedPhotos) delete merged.photoMeta[id];
  merged.syncTs = Math.max(lt, rt);
  return merged;
}

async function syncPull() {
  if (!syncEnabled() || !syncSession || syncPulling) return;
  syncPulling = true;
  try {
    const r = await syncApi(`/rest/v1/fuyu_state?user_id=eq.${encodeURIComponent(syncSession.user_id)}&select=data,updated_at`);
    if (!r.ok) throw new Error(`拉取失败（${r.status}）`);
    const rows = await r.json();
    syncLastPullAt = Date.now();
    if (!rows.length) { syncSchedulePush(); return; }   // 云端尚无数据：把本地推上去
    const remote = rows[0].data;
    if (!remote || typeof remote !== 'object' || !remote.entries) return;
    const remoteNorm = normalize(remote);
    const before = JSON.stringify(state);
    const merged = syncMerge(state, remoteNorm);
    /* 先在本地执行墓碑删除，再整体替换状态 */
    let photosChanged = false;
    for (const id of merged.deletedPhotos || []) {
      if (photos.some(p => p.id === id)) { await _photoDelRaw(id).catch(() => {}); photosChanged = true; }
      if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
    }
    state = merged;
    saveLocal();
    if (await syncPhotos().catch(() => false)) photosChanged = true;
    await loadPhotos();
    /* 本地合并结果比云端多东西时，推回去一份（单次，不循环） */
    if (JSON.stringify(merged) !== JSON.stringify(remoteNorm)) syncSchedulePush();
    if ((JSON.stringify(state) !== before || photosChanged) && syncBooted && $('#modal').hidden) render();
    syncUI.lastOk = Date.now();
  } catch (e) {
    syncSetMsg('同步失败：' + e.message + '（数据已保存在本机）');
  } finally { syncPulling = false; }
}

/* ---------- 照片同步（Storage 私有 bucket） ---------- */
async function syncPhotos() {
  if (!syncEnabled() || !syncSession) return false;
  const uidPath = syncSession.user_id;
  let changed = false;
  /* 列出云端照片 id */
  let cloudIds = null;
  try {
    const r = await syncApi('/storage/v1/object/list/fuyu-photos', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: uidPath, limit: 1000 }),
    });
    if (!r.ok) return false;
    const items = await r.json();
    cloudIds = items.filter(x => x.id).map(x => String(x.name).replace(`${uidPath}/`, ''));
  } catch { return false; }
  const cloudSet = new Set(cloudIds);
  const tomb = new Set(state.deletedPhotos || []);
  /* 删除云端已墓碑的照片，防止复活 */
  const toDelete = cloudIds.filter(id => tomb.has(id));
  if (toDelete.length) {
    await syncApi('/storage/v1/object/fuyu-photos', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: toDelete.map(id => `${uidPath}/${id}`) }),
    }).catch(() => {});
    toDelete.forEach(id => cloudSet.delete(id));
  }
  /* 上传本地有、云端没有的 */
  for (const p of photos) {
    if (cloudSet.has(p.id) || tomb.has(p.id)) continue;
    try {
      const r = await syncApi(`/storage/v1/object/fuyu-photos/${uidPath}/${p.id}`, {
        method: 'POST',
        headers: { 'Content-Type': p.blob.type || 'image/jpeg', 'x-upsert': 'true' },
        body: p.blob,
      });
      if (r.ok) cloudSet.add(p.id);
    } catch { /* 单张失败不影响其他照片 */ }
  }
  /* 下载云端有、本地没有的（靠 photoMeta 重建记录） */
  for (const id of cloudSet) {
    if (tomb.has(id) || photos.some(p => p.id === id)) continue;
    const meta = state.photoMeta?.[id];
    if (!meta) continue;
    try {
      const r = await syncApi(`/storage/v1/object/fuyu-photos/${uidPath}/${id}`);
      if (!r.ok) continue;
      const blob = await r.blob();
      await _photoPutRaw({ id, date: meta.date, area: meta.area, createdAt: meta.createdAt, blob });
      changed = true;
    } catch { /* 单张失败不影响其他照片 */ }
  }
  return changed;
}

/* ---------- 设置页「云同步」区块 ---------- */
function syncCardHTML() {
  if (!syncEnabled()) return '';   // 未配置时不显示，与原版完全一致
  if (!syncSession) return `
  <section class="card">
    <div class="card-head"><h3>云同步</h3></div>
    <label class="field"><span>邮箱</span><input id="syncEmail" type="email" autocomplete="email" placeholder="you@example.com"></label>
    <label class="field"><span>密码</span><input id="syncPass" type="password" autocomplete="current-password" placeholder="至少 6 位"></label>
    <div class="row"><button class="btn primary" data-act="syncLogin">登录</button><button class="btn" data-act="syncSignup">注册</button></div>
    <p class="tip" id="syncStatus">${esc(syncUI.msg || '登录后，打卡记录、设置和照片会自动在你的各台设备之间同步；不登录时数据仍只保存在本机。')}</p>
  </section>`;
  return `
  <section class="card">
    <div class="card-head"><h3>云同步</h3></div>
    <p class="muted small">已登录：${esc(syncSession.email || '')}</p>
    <div class="row"><button class="btn primary" data-act="syncNow">立即同步</button><button class="btn" data-act="syncLogout">退出登录</button></div>
    <p class="tip" id="syncStatus">${esc(syncUI.msg || (syncUI.lastOk ? `上次同步 ${new Date(syncUI.lastOk).toLocaleTimeString('zh-CN', { hour12: false })}` : '数据会自动同步，也可以点「立即同步」。'))}</p>
  </section>`;
}

/* 同步相关按钮并入既有的全局事件委托（actions 表） */
Object.assign(actions, {
  async syncLogin() {
    const email = $('#syncEmail')?.value.trim(), pass = $('#syncPass')?.value || '';
    if (!email || !pass) { syncSetMsg('请先填写邮箱和密码。'); return; }
    syncSetMsg('正在登录…');
    try {
      const data = await syncAuth('token?grant_type=password', { email, password: pass });
      syncStoreAuth(data, email);
      render();
      await syncPull();
      syncSchedulePush();
      render();
      toast('云同步已开启');
    } catch (e) { syncSetMsg('登录失败：' + e.message); }
  },
  async syncSignup() {
    const email = $('#syncEmail')?.value.trim(), pass = $('#syncPass')?.value || '';
    if (!email || !pass) { syncSetMsg('请先填写邮箱和密码。'); return; }
    syncSetMsg('正在注册…');
    try {
      const data = await syncAuth('signup', { email, password: pass });
      if (!data.access_token) { syncSetMsg('注册成功。如果收到了确认邮件，请先点邮件里的链接完成确认，再回来登录。'); return; }
      syncStoreAuth(data, email);
      render();
      await syncPull();
      syncSchedulePush();
      render();
      toast('云同步已开启');
    } catch (e) { syncSetMsg('注册失败：' + e.message); }
  },
  async syncNow() {
    if (!syncSession) return;
    syncSetMsg('正在同步…');
    await syncPull();
    await syncPush();
    if (await syncPhotos().catch(() => false)) { await loadPhotos(); render(); return; }
    render();
  },
  async syncLogout() {
    try { await syncApi('/auth/v1/logout', { method: 'POST' }); } catch { /* 忽略 */ }
    syncSession = null; syncSaveSession();
    syncUI.msg = ''; syncUI.lastOk = 0;
    render();
    toast('已退出云同步（本地数据保留）');
  },
});

/* 回到前台时节流拉取（≥30 秒） */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!syncEnabled() || !syncSession || !syncBooted) return;
  if (Date.now() - syncLastPullAt < 30000) return;
  syncPull();
});

/* save() 的推送钩子 */
syncSaveHook = syncSchedulePush;

/* ---------- 启动 ---------- */
(async function init() {
  applyTheme();
  await loadPhotos();
  /* 云同步启动：申请持久存储 + 在首次渲染前拉取合并（最多等 4 秒，失败不阻塞） */
  if (navigator.storage?.persist) { try { await navigator.storage.persist(); } catch { /* 忽略 */ } }
  if (syncEnabled()) {
    syncLoadSession();
    if (syncSession) await Promise.race([syncPull(), new Promise(r => setTimeout(r, 4000))]);
  }
  syncBooted = true;
  render(true);
  lastW = chartW();
  say(stageScript());
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
