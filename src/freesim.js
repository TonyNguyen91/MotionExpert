// ===== Mô phỏng tự do: bấm Chạy bất kỳ lúc nào, GIỮ CHUỘT KÉO cơ cấu / part trong lúc chạy =====
// Đang chạy + công cụ Chọn: nhấn giữ trên khớp / khâu / part → "nắm" một điểm (S.grab), kéo = lò xo mềm kéo điểm đó về con trỏ.
//  · Khâu / part bị ràng buộc (gần tĩnh): grabSolve — LM với mọi ràng buộc cứng (khớp, rãnh, mate, motor tại θ hiện tại, tiếp xúc 'ct')
//    + lực kéo mềm (w 1) + neo rất yếu các khớp khác; mỗi khung dời điểm nắm tối đa ~8% cỡ cơ cấu, rồi đánh bóng chỉ ràng buộc cứng.
//  · Có motor: phần chuyển động do motor dẫn đi theo tay bằng cách đổi θ (grabTheta: Newton 1 chiều trên θ, đạo hàm sai phân qua stepTo);
//    trong lúc nắm khâu do motor dẫn thì motor không tự quay (tay cầm lái), thả ra motor chạy tiếp từ θ đó.
//  · Part động lực học thật (dynFree: bi, vật rơi…): lò xo chuột trong dynStep (dynGrabImpulse) — kéo, nhấc, ném (thả ra giữ vận tốc).
// Không motor và không part trọng lực / lò xo: Chạy = chế độ tự do thuần (chỉ chuyển động khi kéo). Vật lý thuần đứng yên thì không tự dừng nữa,
// chỉ nghỉ (physIdle) chờ lần kéo sau.
const freeOnly = () => !!S.model.links.length && !S.model.motors.length && !physOnly();
const GRAB_K = 18, GRAB_VMAX = 3000, GRAB_AMAX = 4e5; // lò xo chuột cho part động: 1/s, mm/s, mm/s² (≈ 40 g)

function grabStart(x, y) {
  const P = S.pos; S.grab = null;
  let jid = hitJoint(x, y), lid = null;
  if (jid) {
    const j = getJ(jid), host = S.model.links.find(L => L.joints.includes(jid) && isBody(L) && dynFree(L));
    if (host) { lid = host.id; jid = null; } // lỗ chốt trên part động → nắm cả part tại điểm đó
    else if (j.fixed) jid = null;
  }
  if (!jid && !lid) {
    XF = skXform(); lid = hitLink(x, y);
    if (!lid) { const h = hitRegion(x, y), r = h && regionByKey(h.id), f = r && r.feature; if (f && getL(f.link)) lid = f.link; }
  }
  if (!jid && !lid) return null;
  const w = s2w(x, y);
  if (jid) return S.grab = { jid, t: { ...P[jid] }, w0: { ...P[jid] } };
  const L = getL(lid);
  if (!L || L.joints.length < 2 || L.joints.some(id => !P[id])) return 'none';
  if (L.joints.every(id => getJ(id).fixed)) return 'none'; // khâu nền: không kéo được
  const fr = [L.joints[0], L.joints[1]];
  return S.grab = { lid, fr, loc: toLocal(frameOf({ joints: fr }, P), w), t: w, w0: w };
}
const grabPoint = (g, P) => g.jid ? P[g.jid] : toWorld(frameOf({ joints: g.fr }, P), g.loc);
const grabIsDyn = (g = S.grab) => !!(g && g.lid && S.model.phys !== false && dynFree(getL(g.lid)));

// dời điểm nắm về phía con trỏ, giữ mọi ràng buộc cứng; trả tư thế mới hoặc null (không dời được)
function grabSolve(model, cons, P, theta, g) {
  const vars = movingVars(model), ids = g.jid ? [g.jid] : g.fr;
  if (!ids.some(id => vars.includes(id))) return null;
  const cur = grabPoint(g, P), dx = g.t.x - cur.x, dy = g.t.y - cur.y, d = Math.hypot(dx, dy);
  if (d < 1e-3) return null;
  const span = sizeOf(P), stepMax = Math.max(2, span * 0.08);
  for (let s = Math.min(1, stepMax / d), k = 0; k < 4; k++, s *= 0.5) {
    const tx = cur.x + dx * s, ty = cur.y + dy * s;
    const pull = g.jid ? { id: g.jid, x: tx, y: ty, w: 1 } : { fr: g.fr, loc: g.loc, x: tx, y: ty, w: 1 };
    let r = solveLM(cons, P, { vars, theta, soft: vars.map(id => ({ id, x: P[id].x, y: P[id].y, w: 1e-3 })).concat([pull]), hardW: 30, tol: 1e-4, maxIter: 30 });
    if (!(r.hard < 0.5)) continue;
    r = solveLM(cons, r.pos, { vars, theta, soft: vars.map(id => ({ id, x: r.pos[id].x, y: r.pos[id].y, w: 1e-4 })), tol: 1e-4 });
    if (!r.ok || violation(model, r.pos)) continue;
    if (vars.some(id => Math.hypot(r.pos[id].x - P[id].x, r.pos[id].y - P[id].y) > span * 0.25)) continue; // nhảy nhánh → bỏ
    const q = grabPoint(g, r.pos); if (Math.hypot(g.t.x - q.x, g.t.y - q.y) > d - 1e-4) return null; // không lại gần hơn (bị chặn / khâu do motor giữ)
    return r.pos;
  }
  return null;
}
// có motor: đổi θ để điểm nắm (nếu do motor dẫn) đi về phía con trỏ — Newton một chiều, tối đa 15°/khung
function grabTheta(model, cons, P, theta, g) {
  const p0 = grabPoint(g, P), ex = g.t.x - p0.x, ey = g.t.y - p0.y, e = Math.hypot(ex, ey);
  if (e < 0.05) return null;
  const h = 0.5 * D2R; let Ph = stepTo(model, cons, P, theta, theta + h, 2 * D2R), hs = h;
  if (!Ph) { Ph = stepTo(model, cons, P, theta, theta - h, 2 * D2R); hs = -h; }
  if (!Ph) return null;
  const ph = grabPoint(g, Ph), gx = (ph.x - p0.x) / hs, gy = (ph.y - p0.y) / hs, n2 = gx * gx + gy * gy;
  if (n2 < 1e-6) return null; // điểm nắm không phụ thuộc θ (không do motor dẫn)
  let dth = (gx * ex + gy * ey) / n2; const mx = 15 * D2R; dth = Math.max(-mx, Math.min(mx, dth));
  const lim = S.model.drive.limit;
  if (lim.on) { const cur = thetaDeg(), nd = Math.max(lim.min, Math.min(lim.max, cur + dth * R2D)); dth = (nd - cur) * D2R; }
  for (let k = 0; k < 4 && Math.abs(dth) > 1e-5; k++, dth *= 0.5) {
    const Q = stepTo(model, cons, P, theta, theta + dth, 2 * D2R);
    if (!Q) continue;
    const q = grabPoint(g, Q); if (Math.hypot(g.t.x - q.x, g.t.y - q.y) >= e) continue;
    return { P: Q, th: theta + dth };
  }
  return null;
}
// một khung kéo động học: (θ nếu có motor) + bậc tự do còn lại; trả { P, th }
function grabKinFrame(model, cons, P, theta) {
  const g = S.grab, t0 = performance.now();
  for (let it = 0; it < 3 && performance.now() - t0 < FRAME_MS; it++) {
    let moved = false;
    const r = grabSolve(model, cons, P, theta, g); if (r) { P = r; moved = true; }
    if (model.motors.length) { const q = grabTheta(model, cons, P, theta, g); if (q) { P = q.P; theta = q.th; moved = true; } }
    if (!moved) break;
  }
  return { P, th: theta };
}
// part động lực học: ghi điểm nắm (hệ trọng tâm của body) vào trạng thái động lực học
function grabSyncDyn(D) {
  if (!D) return; const g = S.grab, b = g && g.lid && D.byId[g.lid];
  if (!b) { D.grab = null; return; }
  if (!D.grab || D.grab.g !== g) D.grab = { g, loc: toLocal(dynFrame(b), toWorld(frameOf({ joints: g.fr }, D.P || S.pos), g.loc)) };
}
// xung lực lò xo chuột lên body b (mỗi bước con dynStep): vận tốc điểm nắm → (đích − điểm)·GRAB_K, giới hạn lực ~40 g
function dynGrabImpulse(D, dt) {
  const G = D.grab, b = G && D.byId[G.g.lid]; if (!b || b.gone) return;
  const f = dynFrame(b), p = toWorld(f, G.loc), rx = p.x - b.x, ry = p.y - b.y, t = G.g.t;
  let vdx = (t.x - p.x) * GRAB_K, vdy = (t.y - p.y) * GRAB_K; const vm = Math.hypot(vdx, vdy); if (vm > GRAB_VMAX) { vdx *= GRAB_VMAX / vm; vdy *= GRAB_VMAX / vm; }
  const dvx = vdx - (b.vx - b.w * ry), dvy = vdy - (b.vy + b.w * rx);
  const k11 = b.im + b.iI * ry * ry, k12 = -b.iI * rx * ry, k22 = b.im + b.iI * rx * rx, det = k11 * k22 - k12 * k12; if (!(det > 0)) return;
  let jx = (k22 * dvx - k12 * dvy) / det, jy = (k11 * dvy - k12 * dvx) / det; const jm = Math.hypot(jx, jy), cap = b.m * GRAB_AMAX * dt;
  if (jm > cap) { jx *= cap / jm; jy *= cap / jm; }
  b.vx += jx * b.im; b.vy += jy * b.im; b.w += (rx * jy - ry * jx) * b.iI;
  b.w *= Math.max(0, 1 - 6 * dt); b.calm = 0; // giảm chấn xoay khi đang cầm (không quay tít quanh điểm nắm)
}
function drawGrab() {
  const g = S.grab; if (!g || !S.playing) return;
  const p = w2s(grabPoint(g, S.pos)), q = w2s(g.t);
  ctx.save(); ctx.strokeStyle = colors.accent; ctx.fillStyle = colors.accent; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, TAU); ctx.fill();
  ctx.globalAlpha = .25; ctx.beginPath(); ctx.arc(q.x, q.y, 8, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(q.x, q.y, 8, 0, TAU); ctx.stroke(); ctx.restore();
}
