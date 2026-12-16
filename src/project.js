// ===== Dự án: mở (giữ file để lưu đè), dự án mới, import dự án khác vào dự án đang mở =====
// Đọc / ghi file chỉ qua hộp chọn của trình duyệt hoặc kéo thả (không lưu gì khác trên máy, không gửi dữ liệu đi).
S.fileHandle = null;
const XCC_TYPES = [{ description: 'MotionExpert (.xcc)', accept: { 'application/json': ['.xcc', '.json'] } }];
const confirmArm = {}; // bấm lần 2 trong 4 s để xác nhận thao tác làm mất thay đổi chưa lưu
function armed(key, msgKey) {
  if (!dirty || !S.model.links.length || Date.now() - (confirmArm[key] || 0) < 4000) { confirmArm[key] = 0; return true; }
  confirmArm[key] = Date.now(); toast(T(msgKey)); return false;
}
async function openProjectDialog() {
  if (!armed('open', 'confirm_open')) return;
  if (!window.showOpenFilePicker) { openInput.click(); return; }
  let h; try { [h] = await window.showOpenFilePicker({ types: XCC_TYPES }); } catch (e) { return; }
  const f = await h.getFile(); openProjectText(await f.text(), f.name, h);
}
function newProject() {
  if (!armed('new', 'confirm_new')) return;
  setBgSrc(null); S.fileHandle = null; S.tree = {};
  document.getElementById('projName').value = 'co-cau-moi';
  loadModel(emptyModel(), null, true); toast(T('toast_newproj'));
}
// ----- Import: gói toàn bộ khâu / part của dự án nguồn (kèm khớp, motor, rãnh, phác thảo, mate, feature) rồi đặt vào dự án hiện tại -----
function importProjectText(txt, fname) {
  const r = parseXcc(txt); if (!r) { toast(T('toast_badfile')); return; }
  const m2 = normalizeModel(r.m), name = (r.d.name || (fname || '').replace(/\.xcc(\.json)?$|\.json$/i, '') || T('proj_untitled')).trim();
  if (!m2.links.length) { toast(T('toast_imp_empty')); return; }
  if (S.playing) togglePlay(); commitPose();
  // packLinks đọc S.model / S.pos / khung phác thảo → tạm chuyển sang mô hình nguồn ở tư thế thiết kế
  const keep = { model: S.model, pos: S.pos, own: S.skPtOwner, fr: S.skFrames }; let pack;
  try {
    S.model = m2; const D = designMap(m2); S.pos = D; skOwnerMap(); S.skFrames = {};
    for (const L of m2.links) if (L.joints.length >= 2) S.skFrames[L.id] = skFrame(L, D);
    pack = packLinks(m2.links.map(L => L.id));
    // rãnh nền mà khớp đang chạy trong đó + phác thảo tự do (đường dẫn, CP tự do) cũng mang sang
    const gs = m2.slots.filter(s => !s.link), gsIds = new Set(gs.map(s => s.id));
    pack.slots.push(...gs.map(jclone));
    for (const j of pack.joints) { const o = m2.joints.find(q => q.id === j.id); if (o && o.slot && gsIds.has(o.slot)) j.slot = o.slot; }
    const sk = m2.sketch, pm = SK.ptMap(sk), free = sk.ents.filter(e => !e.owner).map(jclone);
    if (free.length) {
      pack.ents.push(...free); const have = new Set(pack.pts.map(p => p.id));
      for (const e of free) for (const id of SK.entPts(e)) if (!have.has(id) && pm.get(id)) { have.add(id); pack.pts.push(jclone(pm.get(id))); }
      const mine = new Set([...pack.ents.map(e => e.id), ...have]), skIds = new Set([...sk.ents.map(e => e.id), ...sk.pts.map(p => p.id)]);
      const ok = c => Object.entries(c).every(([k, v]) => k === 'id' || k === 'owner' || typeof v !== 'string' || !skIds.has(v) || mine.has(v));
      const got = new Set([...pack.cons, ...pack.dims].map(c => c.id));
      pack.cons.push(...sk.cons.filter(c => !got.has(c.id) && ok(c)).map(c => ({ ...c })));
      pack.dims.push(...(sk.dims || []).filter(c => !got.has(c.id) && ok(c)).map(c => ({ ...c })));
      const fe = new Set(free.map(e => e.id));
      for (const j of pack.joints) { const o = m2.joints.find(q => q.id === j.id); if (o && o.path && fe.has(o.path.ent)) j.path = jclone(o.path); }
    }
  } finally { S.model = keep.model; S.pos = keep.pos; S.skPtOwner = keep.own; S.skFrames = keep.fr; }
  // đặt cạnh phải cơ cấu hiện có (cách 30 mm, cùng đáy) để không chồng lên nhau; bản vẽ trống thì giữ nguyên tọa độ
  const box = pts => pts.length ? pts.reduce((b, p) => ({ x0: Math.min(b.x0, p.x), x1: Math.max(b.x1, p.x), y0: Math.min(b.y0, p.y), y1: Math.max(b.y1, p.y) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }) : null;
  const cur = box([...Object.values(S.pos), ...SKM().pts]), imp = box([...pack.joints, ...pack.pts]);
  const off = cur && imp ? { x: cur.x1 + 30 - imp.x0, y: cur.y0 - imp.y0 } : { x: 0, y: 0 };
  const m = S.model, sk = SKM(), before = { j: new Set(m.joints.map(o => o.id)), s: new Set(m.slots.map(o => o.id)), e: new Set(sk.ents.map(o => o.id)) };
  const made = placePack(pack, p => ({ x: p.x + off.x, y: p.y + off.y }), 0);
  const pid = uid('p'); m.projects = m.projects || []; m.projects.push({ id: pid, name });
  for (const L of made) L.proj = pid;
  for (const j of m.joints) if (!before.j.has(j.id)) j.proj = pid;
  for (const s of m.slots) if (!before.s.has(s.id)) s.proj = pid;
  for (const e of sk.ents) if (!before.e.has(e.id)) e.proj = pid;
  skOwnerMap(); refreshMotorPhases();
  S.tree['P:' + pid] = true; S.msel = made.map(L => ({ k: 'l', id: L.id })); S.sel = S.msel[0] || null;
  toast(T('toast_imported', { p: name, n: made.length, m: pack.motors.length })); rebuild(); fitView();
}
// ----- menu chuột phải trên dự án đã import (cây Thành phần, cấp 0) -----
function openProjMenu(pid, cx, cy) {
  const pr = (S.model.projects || []).find(p => p.id === pid); if (!pr) return;
  openItems([{ head: esc(pr.name) },
    { label: T('pj_merge'), act: () => mergeProject(pid) },
    { sep: 1 }, { label: T('pj_delete'), danger: 1, act: () => deleteProject(pid) }], cx, cy);
}
// gộp vào dự án hiện tại: bỏ nhãn dự án (cây không còn nút riêng)
function mergeProject(pid) {
  const m = S.model; for (const o of [...m.links, ...m.joints, ...m.slots, ...SKM().ents]) if (o.proj === pid) delete o.proj;
  m.projects = m.projects.filter(p => p.id !== pid); changed();
}
// xóa toàn bộ phần đã import của một dự án
function deleteProject(pid) {
  if (S.playing) togglePlay(); commitPose();
  const m = S.model, sk = SKM(), name = (m.projects.find(p => p.id === pid) || {}).name || '';
  const lids = new Set(m.links.filter(L => L.proj === pid).map(L => L.id));
  const keepJ = new Set(m.links.filter(L => !lids.has(L.id)).flatMap(L => L.joints));
  const jids = new Set(m.joints.filter(j => !keepJ.has(j.id) && (j.proj === pid || m.links.some(L => lids.has(L.id) && L.joints.includes(j.id)))).map(j => j.id));
  const eids = new Set(sk.ents.filter(e => e.proj === pid || lids.has(e.owner)).map(e => e.id));
  const usedPt = new Set(sk.ents.filter(e => !eids.has(e.id)).flatMap(e => SK.entPts(e)));
  const pids = new Set(sk.ents.filter(e => eids.has(e.id)).flatMap(e => SK.entPts(e)).filter(p => !usedPt.has(p)));
  const gone = v => typeof v === 'string' && (eids.has(v) || pids.has(v) || jids.has(v));
  const sids = new Set(m.slots.filter(s => s.proj === pid || lids.has(s.link)).map(s => s.id));
  const qids = new Set((m.mates || []).filter(q => lids.has(q.a) || lids.has(q.b)).map(q => q.id));
  m.links = m.links.filter(L => !lids.has(L.id)); m.joints = m.joints.filter(j => !jids.has(j.id));
  m.joints.forEach(j => { if (sids.has(j.slot)) j.slot = null; if (j.path && eids.has(j.path.ent)) delete j.path; });
  m.slots = m.slots.filter(s => !sids.has(s.id)); m.mates = (m.mates || []).filter(q => !qids.has(q.id));
  m.motors = m.motors.filter(mo => !lids.has(mo.link) && !lids.has(mo.cyl) && !jids.has(mo.joint) && !jids.has(mo.lin) && !qids.has(mo.mate));
  m.features = m.features.filter(f => !lids.has(f.link));
  sk.ents = sk.ents.filter(e => !eids.has(e.id)); sk.pts = sk.pts.filter(p => !pids.has(p.id));
  sk.cons = sk.cons.filter(c => !Object.values(c).some(gone)); sk.dims = (sk.dims || []).filter(c => !Object.values(c).some(gone));
  m.projects = m.projects.filter(p => p.id !== pid); S.sel = null; S.msel = [];
  skOwnerMap(); refreshMotorPhases(); rebuild(); toast(T('toast_projdel', { p: name }));
}
document.getElementById('openProj').onclick = openProjectDialog;
document.getElementById('newProj').onclick = newProject;
const importInput = document.getElementById('importFile');
document.getElementById('importProj').onclick = () => importInput.click();
importInput.onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => importProjectText(t, f.name)); e.target.value = ''; };
document.getElementById('projName').addEventListener('input', () => renderList());
