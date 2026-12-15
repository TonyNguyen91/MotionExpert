// ===== Động lực học vật rắn 2D cho part rơi / dao động tự do (chạy vật lý thuần: không motor) =====
// Part "tự do" có trọng lực / lò xo (không chốt cố định, không rãnh / đường / mate / khớp chung với khâu khác) được tích phân
// theo thời gian thật: vận tốc, vận tốc góc, gia tốc trọng trường 9810 mm/s², lò xo (k N/mm, giảm chấn nhẹ).
// Va chạm: dùng lại lưới va chạm của collide.js (điểm biên samp + trường khoảng cách sd của mỗi khâu) → điểm tiếp xúc, pháp tuyến,
// độ lấn; giải bằng xung lực tuần tự (sequential impulses) có ma sát Coulomb μ (model.mu) và hệ số hồi phục e (model.cor).
// Vật cản: mọi khâu / part KHÔNG động (kể cả part tự do không có trọng lực / lò xo, vd. máng K1) coi như cứng, đứng yên tại tư thế hiện tại.
// Part có trọng lực nhưng bị ràng buộc (chốt, mate…) vẫn đi theo mô hình gần tĩnh (stepTo) với part động giữ cố định trong bước đó.
// Đơn vị: mm, g, s → lực N = 1e6 g·mm/s²; k N/mm = 1e6 g/s².
const DYN_G = 9810, DYN_DT = 1 / 600, DYN_IT = 12, DYN_SLOP = 0.03, DYN_BETA = 0.2, DYN_VBIAS = 150, DYN_VBOUNCE = 60, DYN_ZETA = 0.1;
const corE = () => S.model.cor ?? 0.3;
function setCor(v) { if (!(v >= 0 && v <= 1)) return; S.model.cor = Math.round(v * 1000) / 1000; changed(); }

function dynFree(L, m = S.model) {
  if (L.kind !== 'body' || !(L.grav || L.spr) || L.joints.length < 2) return false;
  for (const id of L.joints) { const j = getJ(id); if (!j || j.fixed || j.slider || j.slot || j.path) return false; }
  if (m.links.some(o => o !== L && o.joints.some(id => L.joints.includes(id)))) return false;
  if ((m.mates || []).some(q => q.a === L.id || q.b === L.id)) return false;
  if (m.motors.some(mo => mo.link === L.id || mo.cyl === L.id || L.joints.includes(mo.joint) || L.joints.includes(mo.lin))) return false;
  if ((m.slots || []).some(sl => sl.link === L.id && m.joints.some(j => j.slot === sl.id))) return false;
  return true;
}
// khối lượng, trọng tâm, mômen quán tính từ lưới ô của hình (đồng chất)
function dynMass(L, sh) {
  const m = Math.max(0.1, L.mass ?? 20); let n = 0, su = 0, sv = 0;
  for (let j = 0; j < sh.ny; j++) for (let i = 0; i < sh.nx; i++) if (sh.g[j * sh.nx + i]) { n++; su += i; sv += j; }
  if (!n) return null;
  const cu = sh.u0 + (su / n + .5) * sh.h, cv = sh.v0 + (sv / n + .5) * sh.h; let r2 = 0;
  for (let j = 0; j < sh.ny; j++) for (let i = 0; i < sh.nx; i++) if (sh.g[j * sh.nx + i]) { const du = sh.u0 + (i + .5) * sh.h - cu, dv = sh.v0 + (j + .5) * sh.h - cv; r2 += du * du + dv * dv; }
  return { m, I: m * (r2 / n + sh.h * sh.h / 6), cu, cv };
}
function dynInit(P) {
  const cd = collData(), bodies = [];
  for (const L of S.model.links) {
    if (!dynFree(L)) continue; const sh = cd.shapes[L.id], f = sh && frameOf(L, P); if (!f) continue;
    const mp = dynMass(L, sh); if (!mp) continue;
    const c = toWorld(f, { u: mp.cu, v: mp.cv });
    bodies.push({ L, sh, ...mp, rg: Math.sqrt(mp.I / mp.m), im: 1 / mp.m, iI: 1 / mp.I, x: c.x, y: c.y, a: Math.atan2(f.ey, f.ex), vx: 0, vy: 0, w: 0,
      jl: L.joints.map(id => ({ id, ...toLocal(f, P[id]) })), calm: 0, gone: false });
  }
  if (!bodies.length) return null;
  const dyn = new Set(bodies.map(b => b.L.id)), skip = new Set((S.physSkip || []).flatMap(([a, b]) => [a + '|' + b, b + '|' + a]));
  const pairs = [];
  for (const [A, B] of cd.pairs) { // cặp được xét va chạm (cùng lớp, không nocoll…) có ít nhất một part động, không chồng lấn sẵn ở tư thế thiết kế
    if (!physOn() || skip.has(A.id + '|' + B.id)) continue;
    if (dyn.has(A.id)) pairs.push([A.id, B.id]); else if (dyn.has(B.id)) pairs.push([B.id, A.id]);
  }
  let ymin = Infinity; for (const id in P) ymin = Math.min(ymin, P[id].y);
  for (const id in cd.shapes) if (!dyn.has(id)) { const f = frameOf(getL(id), P); if (f) ymin = Math.min(ymin, collWorldBox(cd.shapes[id], f)[1]); }
  // quasi: part có trọng lực / lò xo nhưng bị ràng buộc → gần tĩnh, part động giữ cố định trong bước đó
  const quasi = S.model.links.some(L => L.kind === 'body' && (L.grav || L.spr) && !dyn.has(L.id));
  return { bodies, byId: Object.fromEntries(bodies.map(b => [b.L.id, b])), pairs, quasi, ymin, acc: 0, P, t: 0 };
}
const dynFrame = b => { const ex = Math.cos(b.a), ey = Math.sin(b.a); return { ox: b.x - (b.cu * ex - b.cv * ey), oy: b.y - (b.cu * ey + b.cv * ex), ex, ey }; };
function dynWrite(D, P) { const Q = { ...P }; for (const b of D.bodies) { const f = dynFrame(b); for (const j of b.jl) Q[j.id] = toWorld(f, j); } return Q; }

// điểm tiếp xúc giữa part động A và khâu B (n: pháp tuyến từ B sang A, pen: độ lấn mm)
function dynContacts(A, fA, B, fB, out, bA = collWorldBox(A, fA), bB = collWorldBox(B, fB)) {
  const mg = 1;
  if (bA[0] > bB[2] + mg || bB[0] > bA[2] + mg || bA[1] > bB[3] + mg || bB[1] > bA[3] + mg) return;
  const x0 = Math.max(bA[0], bB[0]) - mg, x1 = Math.min(bA[2], bB[2]) + mg, y0 = Math.max(bA[1], bB[1]) - mg, y1 = Math.min(bA[3], bB[3]) + mg;
  const list = [];
  const scan = (S0, f0, S1, f1, sgn) => { // điểm biên của S0 lấn vào S1
    const s = S0.samp, m0 = S0.h / 2;
    // lọc trước trong hệ cục bộ S0 bằng hộp bao (hơi rộng hơn) của vùng chồng → khỏi đổi hệ cả nghìn điểm của khâu lớn (máng)
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { const l = toLocal(f0, { x, y }); u0 = Math.min(u0, l.u); u1 = Math.max(u1, l.u); v0 = Math.min(v0, l.v); v1 = Math.max(v1, l.v); }
    u0 -= 1e-6; v0 -= 1e-6; u1 += 1e-6; v1 += 1e-6;
    for (let i = 0; i < s.length; i += 2) {
      if (s[i] < u0 || s[i] > u1 || s[i + 1] < v0 || s[i + 1] > v1) continue;
      const w = toWorld(f0, { u: s[i], v: s[i + 1] }); if (w.x < x0 || w.x > x1 || w.y < y0 || w.y > y1) continue;
      const q = toLocal(f1, w); if (m0 - collSdAt(S1, q.u, q.v) < -0.02) continue; // thử nhanh trước, chỉ điểm chạm mới tính gradient
      const [sd, gu, gv] = collSdGrad(S1, q.u, q.v), pen = m0 - sd;
      let nx = gu * f1.ex - gv * f1.ey, ny = gu * f1.ey + gv * f1.ex; const l = Math.hypot(nx, ny); if (l < 1e-9) continue; nx /= l; ny /= l;
      list.push({ px: w.x, py: w.y, nx: sgn * nx, ny: sgn * ny, pen });
    }
  };
  scan(A, fA, B, fB, 1); scan(B, fB, A, fA, -1);
  if (!list.length) return;
  list.sort((p, q) => q.pen - p.pen); // giữ tối đa 6 điểm sâu nhất, cách nhau ≥ 0.5 mm (tránh hàng chục điểm trùng nhau)
  const keep = [];
  for (const c of list) { if (keep.length >= 6) break; if (keep.every(k => Math.hypot(k.px - c.px, k.py - c.py) > 0.5)) keep.push(c); }
  // pháp tuyến của mỗi điểm = trung bình (trọng số theo độ lấn) các điểm trong vòng 1.5 mm: lưới bậc thang làm pháp tuyến từng điểm
  // lệch vài độ → lực ngang giả làm part đang nằm yên bị trôi / rung
  for (const c of keep) {
    let nx = 0, ny = 0; for (const q of list) if (Math.hypot(q.px - c.px, q.py - c.py) < 1.5) { const w = Math.max(0, q.pen) + 0.01; nx += q.nx * w; ny += q.ny * w; }
    const l = Math.hypot(nx, ny); if (l > 1e-9) { c.nx = nx / l; c.ny = ny / l; }
    out.push(c);
  }
}
// kin (chế độ lai có motor): { P0, P1, T } — khâu không động đi từ P0 tới P1 trong T giây; P là tư thế xen giữa của bước này.
// Vận tốc điểm tiếp xúc trên khâu đó = (vị trí điểm ở khung P1 − ở khung P0) / T → cánh khuấy hất bi đi, không chỉ đẩy lấn.
function dynStep(D, P, dt, kin) {
  const mu0 = mu(), e = corE(), frames = {}, kf = {};
  const fr = id => frames[id] || (frames[id] = D.byId[id] ? dynFrame(D.byId[id]) : frameOf(getL(id), P));
  const kfr = id => kf[id] || (kf[id] = [frameOf(getL(id), kin.P0), frameOf(getL(id), kin.P1)]);
  if (D.grab) dynGrabImpulse(D, dt); // đang cầm kéo bằng chuột (freesim.js)
  // lực ngoài: trọng lực, lò xo hồi vị
  for (const b of D.bodies) {
    if (b.gone) continue;
    if (b.L.grav) b.vy -= DYN_G * dt;
    if (b.L.spr && b.L.rest) { // lò xo hồi vị: kéo trọng tâm về trọng tâm ở tư thế nghỉ (k) + xoắn về góc nghỉ (k·rg², cùng tần số riêng) + giảm chấn ζ
      const fr0 = frameOf({ joints: [0, 1] }, b.L.rest), c0 = toWorld(fr0, { u: b.cu, v: b.cv }), a0 = Math.atan2(fr0.ey, fr0.ex);
      const k = Math.max(1e-3, b.L.k ?? 0.5) * 1e6, c = 2 * DYN_ZETA * Math.sqrt(k * b.m), kr = k * b.rg * b.rg, cr = c * b.rg * b.rg;
      let da = a0 - b.a; da -= 2 * Math.PI * Math.round(da / (2 * Math.PI));
      b.vx += (k * (c0.x - b.x) - c * b.vx) * dt * b.im; b.vy += (k * (c0.y - b.y) - c * b.vy) * dt * b.im; b.w += (kr * da - cr * b.w) * dt * b.iI;
    }
  }
  // tiếp xúc
  const cs = [], shapes = collData().shapes, boxes = {};
  const box = (id, sh, f) => boxes[id] || (boxes[id] = collWorldBox(sh, f)); // hộp bao thế giới tính một lần mỗi bước cho mọi cặp
  for (const [ia, ib] of D.pairs) {
    const A = D.byId[ia]; if (A.gone) continue; const Bd = D.byId[ib]; if (Bd && Bd.gone) continue;
    const shB = shapes[ib], fB = fr(ib); if (!shB || !fB) continue;
    const fA = fr(ia), bA = box(ia, A.sh, fA), bB = box(ib, shB, fB);
    if (bA[0] > bB[2] + 1 || bB[0] > bA[2] + 1 || bA[1] > bB[3] + 1 || bB[1] > bA[3] + 1) continue; // xa nhau (cùng phép thử trong dynContacts)
    const pts = []; dynContacts(A.sh, fA, shB, fB, pts, bA, bB);
    for (const c of pts) {
      const rAx = c.px - A.x, rAy = c.py - A.y, rBx = Bd ? c.px - Bd.x : 0, rBy = Bd ? c.py - Bd.y : 0, tx = -c.ny, ty = c.nx;
      const iB = Bd ? Bd.im : 0, iIB = Bd ? Bd.iI : 0;
      const rnA = rAx * c.ny - rAy * c.nx, rnB = rBx * c.ny - rBy * c.nx, rtA = rAx * ty - rAy * tx, rtB = rBx * ty - rBy * tx;
      const mn = 1 / (A.im + iB + rnA * rnA * A.iI + rnB * rnB * iIB), mt = 1 / (A.im + iB + rtA * rtA * A.iI + rtB * rtB * iIB);
      const o = { A, B: Bd, rAx, rAy, rBx, rBy, nx: c.nx, ny: c.ny, tx, ty, mn, mt, jn: 0, jt: 0, vbx: 0, vby: 0 };
      if (kin && !Bd) { const [k0, k1] = kfr(ib); if (k0 && k1) { const l = toLocal(fB, { x: c.px, y: c.py }), w0 = toWorld(k0, l), w1 = toWorld(k1, l); o.vbx = (w1.x - w0.x) / kin.T; o.vby = (w1.y - w0.y) / kin.T; } }
      const vn = dynRel(o, c.nx, c.ny);
      o.target = Math.max(Math.min(DYN_VBIAS, DYN_BETA / dt * Math.max(0, c.pen - DYN_SLOP)), vn < -DYN_VBOUNCE ? -e * vn : 0);
      cs.push(o);
    }
  }
  for (let it = 0; it < DYN_IT; it++) for (const o of cs) {
    const vn = dynRel(o, o.nx, o.ny), jn = Math.max(0, o.jn + o.mn * (o.target - vn)), dn = jn - o.jn; o.jn = jn; dynApply(o, o.nx * dn, o.ny * dn);
    const vt = dynRel(o, o.tx, o.ty), lim = mu0 * o.jn, jt = Math.max(-lim, Math.min(lim, o.jt - o.mt * vt)), dtj = jt - o.jt; o.jt = jt; dynApply(o, o.tx * dtj, o.ty * dtj);
  }
  for (const b of D.bodies) {
    if (b.gone) continue;
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
    b.calm = Math.hypot(b.vx, b.vy) + Math.abs(b.w) * b.rg < 6 ? b.calm + dt : 0; // rung lắc < 6 mm/s (lưới bậc thang) = đứng yên
    if (b.y < D.ymin - 400) b.gone = true; // rơi khỏi mọi vật đỡ
  }
  D.t += dt;
}
const dynRel = (o, nx, ny) => { const A = o.A, B = o.B; let vx = A.vx - A.w * o.rAy - o.vbx, vy = A.vy + A.w * o.rAx - o.vby; if (B) { vx -= B.vx - B.w * o.rBy; vy -= B.vy + B.w * o.rBx; } return vx * nx + vy * ny; };
function dynApply(o, Jx, Jy) {
  const A = o.A, B = o.B; A.vx += Jx * A.im; A.vy += Jy * A.im; A.w += (o.rAx * Jy - o.rAy * Jx) * A.iI;
  if (B) { B.vx -= Jx * B.im; B.vy -= Jy * B.im; B.w -= (o.rBx * Jy - o.rBy * Jx) * B.iI; }
}
// một khung hình: tiến thời gian thật × tốc độ (rpm/20), trong ngân sách FRAME_MS → trả 'rest' | 'fail' | null
function dynTick(D, realDt, scale, budgetMs) {
  let P = S.pos, qmv = 0;
  if (D.quasi) { // part bị ràng buộc: một bước gần tĩnh, part động giữ cố định
    const ids = new Set(D.bodies.flatMap(b => b.L.joints)), did = new Set(D.bodies.map(b => b.L.id));
    const m2 = { ...S.model, joints: S.model.joints.map(j => ids.has(j.id) && P[j.id] ? { ...j, fixed: true, x: P[j.id].x, y: P[j.id].y } : j), links: S.model.links.map(L => did.has(L.id) ? { ...L, grav: false, spr: false } : L) };
    const c2 = S.cons.filter(c => !(c.t === 'ct' && c.pair.split('|').some(id => did.has(id))));
    const r = stepTo(m2, c2, P, S.theta, S.theta, 1);
    if (r) { for (const id in r) if (P[id]) qmv = Math.max(qmv, Math.hypot(r[id].x - P[id].x, r[id].y - P[id].y)); P = r; }
  }
  const kmax = Math.max(0, ...D.bodies.filter(b => b.L.spr).map(b => Math.max(1e-3, b.L.k ?? 0.5) * 1e6 / b.m)); // ω² lớn nhất → bước ổn định ω·dt ≤ 0.4
  const dt = Math.min(DYN_DT, kmax ? 0.4 / Math.sqrt(kmax) : DYN_DT);
  D.acc = Math.min(D.acc + realDt * scale, 0.05); const t0 = performance.now();
  while (D.acc >= dt) { dynStep(D, P, dt); D.acc -= dt; if (performance.now() - t0 > budgetMs) { D.acc = 0; break; } }
  P = dynWrite(D, P); D.P = P; S.pos = P;
  D.qmv = qmv; D.qcalm = qmv < 1e-3 ? (D.qcalm || 0) + 1 : 0;
  return D.bodies.every(b => b.gone || b.calm > 0.4) && (!D.quasi || D.qcalm >= 3) ? (D.bodies.some(b => b.gone) ? 'gone' : 'rest') : null;
}

// ===== Chế độ lai khi CÓ motor (model.dynMotor, mặc định bật): cơ cấu do motor dẫn giải động học (stepTo) như cũ, còn part tự do có trọng lực / lò xo
// (dynFree, vd. bi) tích phân động lực học thật: quán tính, nảy, lăn, bị cánh khuấy hất đi theo vận tốc của nó. Trước đây mọi part đều gần tĩnh
// → mỗi bước motor phải giải cả đống bi bằng LM (22 bi: 276 cặp tiếp xúc, ~60 ms/bước, mở file ~19 s vì quét Phân tích).
const dynMotorOn = (m = S.model) => !!(m.motors.length && m.dynMotor !== false && m.phys !== false && m.links.some(L => dynFree(L, m)));
function setDynMotor(v) { S.model.dynMotor = !!v; rebuild(); }
// mô hình rút gọn cho phần động học: part động giữ cố định tại tư thế P, bỏ trọng lực / lò xo và mọi ràng buộc tiếp xúc có part động
function kinModel(P) {
  const did = new Set(S.model.links.filter(L => dynFree(L)).map(L => L.id)), ids = new Set(S.model.links.filter(L => did.has(L.id)).flatMap(L => L.joints));
  const model = { ...S.model, joints: S.model.joints.map(j => ids.has(j.id) && P[j.id] ? { ...j, fixed: true, x: P[j.id].x, y: P[j.id].y } : j), links: S.model.links.map(L => did.has(L.id) ? { ...L, grav: false, spr: false } : L) };
  return { model, cons: S.cons.filter(c => !(c.t === 'ct' && c.pair.split('|').some(id => did.has(id)))), did };
}
// một khung: khâu không động đi từ P0 → P1 (kết quả động học), part động tích phân thời gian T giây (bước con nội suy tư thế khâu)
function dynHybrid(D, P0, P1, T, budgetMs) {
  const dt = DYN_DT, n = Math.max(1, Math.min(Math.ceil(T / dt - 1e-9), 60)), h = T / n, t0 = performance.now(), kin = { P0, P1, T }, mv = [];
  for (const id in P1) if (P0[id] && (P0[id].x !== P1[id].x || P0[id].y !== P1[id].y)) mv.push(id);
  for (let i = 1; i <= n; i++) {
    const a = i / n, P = mv.length ? { ...P1 } : P1;
    for (const id of mv) P[id] = { x: P0[id].x + (P1[id].x - P0[id].x) * a, y: P0[id].y + (P1[id].y - P0[id].y) * a };
    dynStep(D, P, h, kin);
    const el = performance.now() - t0; D.cost = D.cost ? D.cost * 0.8 + 0.2 * el / i : el / i; // ms mỗi bước con (trung bình trượt) → tick tự giảm tốc
    if (el > budgetMs * 1.5) break; // tick đã co khung thời gian theo D.cost; đây chỉ là chốt an toàn
  }
  const Q = dynWrite(D, P1); D.P = Q; return Q;
}
