// Hero figure: a Lorenz trajectory, slowly rotating, with a sparse set of
// "RBF centres" (dot + ring) sitting on the attractor.
(() => {
  const canvas = document.getElementById("attractor");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- trajectory (RK4) ---
  const N = 9000, DT = 0.006, BINS = 16, CENTRES = 44, TAIL = 140;
  const P = new Float32Array(N * 3);
  const f = (x, y, z) => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z];
  let s = [0.1, 0, 0];
  const step = () => {
    const [x, y, z] = s;
    const k1 = f(x, y, z);
    const k2 = f(x + DT / 2 * k1[0], y + DT / 2 * k1[1], z + DT / 2 * k1[2]);
    const k3 = f(x + DT / 2 * k2[0], y + DT / 2 * k2[1], z + DT / 2 * k2[2]);
    const k4 = f(x + DT * k3[0], y + DT * k3[1], z + DT * k3[2]);
    s = [0, 1, 2].map(i => s[i] + DT / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  };
  for (let i = 0; i < 1500; i++) step();            // discard the transient
  for (let i = 0; i < N; i++) { step(); P.set(s, i * 3); }

  // segments grouped by height so each colour is one stroke
  const bins = Array.from({ length: BINS }, () => []);
  for (let i = 0; i < N - 1; i++) {
    const z = (P[i * 3 + 2] + P[i * 3 + 5]) / 2;
    bins[Math.max(0, Math.min(BINS - 1, Math.floor(z / 50 * BINS)))].push(i);
  }
  const lerp = (a, b, t) => Math.round(a + (b - a) * t);
  const colour = t => `rgb(${lerp(87, 242, t)},${lerp(196, 166, t)},${lerp(179, 90, t)})`; // teal -> amber
  const binColour = bins.map((_, k) => colour(k / (BINS - 1)));

  // --- drawing ---
  const Q = new Float32Array(N * 2);
  let w = 0, h = 0;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = t => {
    const th = t * 0.00012 + 0.6, ct = Math.cos(th), st = Math.sin(th);
    const sc = Math.min(w / 50, h / 47), cx = w / 2, cy = h / 2;
    for (let i = 0; i < N; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2] - 25;
      Q[i * 2] = cx + sc * (x * ct - y * st);
      Q[i * 2 + 1] = cy - sc * (z * 0.95 + (x * st + y * ct) * 0.2);
    }
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1; ctx.lineCap = "round"; ctx.globalAlpha = 0.5;
    for (let k = 0; k < BINS; k++) {
      ctx.strokeStyle = binColour[k];
      ctx.beginPath();
      for (const i of bins[k]) { ctx.moveTo(Q[i * 2], Q[i * 2 + 1]); ctx.lineTo(Q[i * 2 + 2], Q[i * 2 + 3]); }
      ctx.stroke();
    }
    // RBF centres
    for (let c = 0; c < CENTRES; c++) {
      const i = Math.floor((c + 0.5) * N / CENTRES), X = Q[i * 2], Y = Q[i * 2 + 1];
      ctx.globalAlpha = 0.22; ctx.strokeStyle = "#fff";
      ctx.beginPath(); ctx.arc(X, Y, 9, 0, 6.2832); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(X, Y, 1.7, 0, 6.2832); ctx.fill();
    }
    // travelling state with a fading tail
    if (!still) {
      const head = Math.floor(t * 0.05) % N;
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6;
      for (let j = 0; j < TAIL; j++) {
        const i = head - j;
        if (i < 1) break;
        ctx.globalAlpha = 0.9 * (1 - j / TAIL);
        ctx.beginPath(); ctx.moveTo(Q[i * 2 - 2], Q[i * 2 - 1]); ctx.lineTo(Q[i * 2], Q[i * 2 + 1]); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(Q[head * 2], Q[head * 2 + 1], 2.6, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  let visible = true, raf = 0;
  const loop = t => { draw(t); raf = visible ? requestAnimationFrame(loop) : 0; };
  new ResizeObserver(() => { resize(); if (still || !raf) draw(performance.now()); }).observe(canvas);
  resize();
  if (still) { draw(0); return; }
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(loop);
  }).observe(canvas);
  raf = requestAnimationFrame(loop);
})();
