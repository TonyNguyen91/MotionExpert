// ===== Dời lỗ chốt trên part & gối cố định, bắt điểm (snap) vào chốt / tâm lỗ khác =====
// Lỗ chốt = khớp thứ 3+ của part (kind 'body'; 2 khớp đầu là khung ẩn của part). Dời lỗ chốt = đổi vị trí lỗ TRONG part
// (part đứng yên, ràng buộc 'rl' của lỗ được tính lại từ tư thế thiết kế khi dựng lại); khung part vẫn khóa như cũ.
const holeHosts = jid => S.model.links.filter(L => L.kind === 'body' && L.joints.includes(jid));
function movableHole(jid) {
  const j = getJ(jid); if (!j || j.hidden) return false;
  const hs = holeHosts(jid); return hs.length > 0 && hs.every(L => L.joints.indexOf(jid) >= 2);
}
// giải khi dời lỗ chốt: giữ nguyên mọi khớp của part chứa lỗ (part không bị kéo theo), bỏ 'rl' của chính lỗ;
// khâu khác nối vào lỗ thì co giãn như khi kéo khớp thường (chỉ giữ khâu khóa chiều dài / mate / phép đo)
function holeSolve(jid, target, start) {
  const hold = new Set(); holeHosts(jid).forEach(L => L.joints.forEach(id => { if (id !== jid) hold.add(id); }));
  const vars = movingVars(S.model).filter(id => id !== jid && !hold.has(id)); vars.push(jid);
  const cons = compile(S.model, { measures: true }).filter(c => !(c.t === 'rl' && c.a === jid) &&
    ((c.t === 'd' && (c.measure || c.mate || lk(getL(c.link)).len)) || c.t === 'rl' || c.t === 's' || c.t === 'ls' || c.t === 'pa' || c.t === 'tl'));
  const soft = [{ id: jid, x: target.x, y: target.y, w: 1 }];
  for (const id of vars) if (id !== jid) soft.push({ id, x: start[id].x, y: start[id].y, w: 0.02 });
  const st = { ...start, [jid]: { x: target.x, y: target.y } };
  return solveLM(cons, st, { vars, hardW: 100, soft, motors: false, maxIter: 80 }).pos;
}
const jointMoveSolve = (jid, target, start) => movableHole(jid) ? holeSolve(jid, target, start) : dragSolve(jid, target, start);

// tâm đường tròn / cung phác thảo (lỗ vẽ trên part) theo tư thế hiện tại
function holeCenterAt(x, y) {
  const sk = S.model.sketch, pm = SK.ptMap(sk); XF = skXform(); let best = null, bd = 11;
  for (const e of sk.ents) {
    if ((e.type !== 'circle' && e.type !== 'arc') || !e.c) continue;
    const p = skP(e.c, pm); if (!p) continue; const q = w2s(p), d = Math.hypot(q.x - x, q.y - y);
    if (d < bd) { bd = d; best = { t: 'sc', id: e.id, p: { x: p.x, y: p.y }, label: T('sn_hole') }; }
  }
  return best;
}
// bắt điểm khi kéo khớp: chốt khác (nối) → tâm lỗ phác thảo → rãnh/khâu (chỉ khớp thường) → lưới. Shift hoặc tắt tùy chọn = tự do
function jointDragSnap(jid, x, y, w) {
  if (S.opt.jsnap === false || S.shiftDown) { S.guides = []; return { t: 'free', p: { x: w.x, y: w.y }, label: null }; }
  const j = getJ(jid), hole = movableHole(jid), own = new Set(linksOf(jid).map(L => L.id));
  const same = new Set([jid]); linksOf(jid).forEach(L => L.joints.forEach(id => same.add(id)));
  const jh = hitJoint(x, y, same); if (jh) return { t: 'j', id: jh, p: { ...S.pos[jh] }, label: T('sn_merge', { n: jname(jh) }) };
  const c = holeCenterAt(x, y); if (c) { S.guides = []; return c; }
  if (j.fixed && !j.slot) { const sh = hitSlot(x, y, own), sl = sh && getSlot(sh.id); if (sl && sl.link) return { t: 'slot', id: sl.id, p: sh.p, label: T('sn_slot', { n: sl.name }) }; } // gối cố định vào rãnh của khâu / part
  return snapAt(x, y, 'joint', { joints: same, links: own, merge: true, noSlot: j.fixed || !!j.slot, noLink: j.fixed || hole });
}
// thả khớp sau khi kéo / chọn đích snap: ghi tư thế, nối vào chốt đích nếu có (merge), rãnh, ghim lên khâu
function jointDropCommit(jid, sn, merge = true) {
  for (const id in S.pos) { const q = getJ(id); if (q) { q.x = S.pos[id].x; q.y = S.pos[id].y; } }
  const j = getJ(jid);
  if (sn && sn.t === 'j' && sn.id !== jid && merge) {
    if (S.model.links.some(L => L.joints.includes(jid) && L.joints.includes(sn.id))) toast(T('toast_sameLink'));
    else { const a = j.name, b = jname(sn.id); mergeJoints(jid, sn.id); toast(T('toast_merged', { a, b })); }
  } else if (sn && sn.t === 'slot') { refreshMotorPhases(); attachSlot(jid, sn.id, true); return; }
  else if (sn && sn.t === 'link') { const L = getL(sn.id); if (L && !L.joints.includes(jid)) { L.joints.push(jid); toast(T('toast_pinned', { j: j.name, l: L.name })); } }
  else if (sn && (sn.t === 'sc' || sn.t === 'j')) toast(T('toast_jsnap_moved', { j: j.name }));
  refreshMotorPhases(); rebuild();
}

// ----- menu chuột phải: Snap vào chốt / gối khác -----
function jsnapAllowed(j) { return !!j && !(j.fixed && lk(j).pos) && !lockedItem({ k: 'j', id: j.id }); }
function jsnapMenuItems(j) {
  const ok = jsnapAllowed(j);
  return [
    { label: T('m_jsnap'), disabled: !ok, act: () => startJSnap(j.id, true) },
    { label: T('m_jsnap_move'), disabled: !ok, act: () => startJSnap(j.id, false) },
    { label: T('m_jsnap_drag'), check: S.opt.jsnap !== false, act: () => { S.opt.jsnap = S.opt.jsnap === false; toast(T(S.opt.jsnap ? 'toast_jsnap_on' : 'toast_jsnap_off')); } },
  ];
}
function startJSnap(jid, merge) {
  if (S.playing) togglePlay(); commitPose();
  S.jsnap = { id: jid, merge }; setTool('jsnap'); S.sel = { k: 'j', id: jid }; S.msel = [];
  S.draft = [{ p: { ...S.pos[jid] } }]; renderList(); renderProps(); draw();
}
function jsnapHover(x, y) {
  const src = S.jsnap && S.jsnap.id; if (!src || !getJ(src)) { setTool('select'); return; }
  const same = new Set([src]); linksOf(src).forEach(L => L.joints.forEach(id => same.add(id)));
  const jh = hitJoint(x, y, same);
  S.snap = jh ? { t: 'j', id: jh, p: { ...S.pos[jh] }, label: T(S.jsnap.merge ? 'sn_merge' : 'sn_joint', { n: jname(jh) }) } : holeCenterAt(x, y);
  S.draft = [{ p: { ...S.pos[src] } }];
  cv.style.cursor = S.snap ? 'pointer' : 'crosshair'; draw();
}
function jsnapPick(x, y) {
  jsnapHover(x, y); const sn = S.snap, J = S.jsnap; if (!J) return;
  if (!sn) { toast(T('toast_jsnap_pick')); return; }
  commitPose(); const jid = J.id;
  S.pos = jointMoveSolve(jid, sn.p, designMap(S.model));
  S.snap = null; S.draft = []; S.jsnap = null;
  S.sel = { k: 'j', id: jid };
  jointDropCommit(jid, sn, J.merge);
  if (S.sel && S.sel.k === 'j' && !getJ(S.sel.id)) S.sel = null;
  toolDone();
}

// ----- rãnh: gắn chốt / gối vào rãnh bằng cách bấm (menu chuột phải rãnh) -----
function startSlotPin(sid) { if (S.playing) togglePlay(); S.slotPin = sid; setTool('slotpin'); S.sel = { k: 's', id: sid }; S.msel = []; renderList(); renderProps(); draw(); }
function slotPinOk(sl, jid) { const j = getJ(jid); if (!j || j.hidden) return false; if (sl.link && getL(sl.link) && getL(sl.link).joints.includes(jid)) return false; return !(j.fixed && !sl.link); }
function slotPinHover(x, y) {
  const sl = getSlot(S.slotPin); if (!sl) { setTool('select'); return; }
  const ex = new Set(S.model.joints.filter(j => !slotPinOk(sl, j.id)).map(j => j.id)), jh = hitJoint(x, y, ex);
  S.snap = jh ? { t: 'j', id: jh, p: { ...S.pos[jh] }, label: T('sn_slotpin', { j: jname(jh), s: sl.name }) } : null;
  cv.style.cursor = jh ? 'pointer' : 'crosshair'; draw();
}
function slotPinPick(x, y) {
  slotPinHover(x, y); const sn = S.snap, sid = S.slotPin; if (!sn) { toast(T('toast_slotpin_pick')); return; }
  S.snap = null; S.sel = { k: 'j', id: sn.id }; attachSlot(sn.id, sid, true); toolDone();
}
