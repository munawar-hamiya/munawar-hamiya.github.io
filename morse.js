// A Morse function you can flood. The landscape is invented; the Betti numbers are counted live.
(() => {
    const box = document.querySelector('.morse');
    if (!box) return;
    const canvas = box.querySelector('canvas');
    const slider = box.querySelector('input');
    const reading = box.querySelector('output');

    const W = 192, H = 144, N = W * H, F = new Float32Array(N);
    // Invented island: [x, y, width, depth, height] hills and hollows, falling to the sea at the edges.
    const hills = [[.29,.29,.10,.10,.85],[.56,.25,.09,.08,.62],[.75,.42,.09,.11,.78],[.57,.57,.09,.08,.55],[.31,.66,.10,.11,.72],[.70,.72,.09,.08,.5],[.43,.45,.06,.06,-.34],[.655,.565,.035,.045,-.3],[.45,.71,.05,.05,-.26],[.655,.31,.035,.045,-.2],[.225,.475,.04,.045,-.24]];
    const ease = (d) => { const q = Math.min(1, Math.max(0, d / .24)); return q * q * (3 - 2 * q); };
    let lo = 9, hi = -9;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = i / (W - 1), y = j / (H - 1);
      let v = .62;
      for (const [a, b, c, d, k] of hills) v += k * Math.exp(-((x - a) ** 2 / (2 * c * c) + (y - b) ** 2 / (2 * d * d)));
      const rim = Math.hypot(Math.max(0, Math.abs(x - .5) - .2), Math.max(0, Math.abs(y - .5) - .2));
      v = v * ease(.27 - rim) - rim * .15;
      F[j * W + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    for (let i = 0; i < N; i++) F[i] = Math.pow(Math.max(0, (F[i] - lo) / (hi - lo)), 2.4);
    const R = [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]];
    let crit = [];
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const v = F[j * W + i], s = R.map(([a, b]) => F[(j + b) * W + i + a] > v);
      let c = 0; for (let k = 0; k < 8; k++) if (s[k] !== s[(k + 1) % 8]) c++;
      const kind = c === 0 ? (s[0] ? 0 : 2) : c >= 4 ? 1 : -1;
      if (kind >= 0 && !crit.some((q) => q.kind === kind && Math.hypot(q.i - i, q.j - j) < 3)) crit.push({ kind, i, j, v });
    }
    // Drop pit and pass pairs too shallow to see.
    crit = crit.filter((a) => !crit.some((b) => a !== b && a.kind + b.kind === 1 && Math.hypot(a.i - b.i, a.j - b.j) < 8 && Math.abs(a.v - b.v) < .004));

    function count(test, eight) {
      const seen = new Uint8Array(W * H);
      let all = 0, inner = 0;
      for (let s = 0; s < W * H; s++) {
        if (seen[s] || !test(F[s])) continue;
        all++; seen[s] = 1; const st = [s]; let edge = false;
        while (st.length) {
          const q = st.pop(), x = q % W, y = (q / W) | 0;
          if (!x || !y || x === W - 1 || y === H - 1) edge = true;
          for (let k = eight ? 0 : 1; k < 8; k += eight ? 1 : 2) {
            const a = x + R[k][0], b = y + R[k][1];
            if (a < 0 || b < 0 || a >= W || b >= H) continue;
            const z = b * W + a; if (!seen[z] && test(F[z])) { seen[z] = 1; st.push(z); }
          }
        }
        if (!edge) inner++;
      }
      return [all, inner];
    }

    function contour(g, t, sx, sy) {
      g.beginPath();
      for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
        const a = F[j * W + i], b = F[j * W + i + 1], c = F[(j + 1) * W + i + 1], d = F[(j + 1) * W + i];
        const p = [];
        if ((a > t) !== (b > t)) p.push([i + (t - a) / (b - a), j]);
        if ((b > t) !== (c > t)) p.push([i + 1, j + (t - b) / (c - b)]);
        if ((c > t) !== (d > t)) p.push([i + (t - d) / (c - d), j + 1]);
        if ((d > t) !== (a > t)) p.push([i, j + (t - a) / (d - a)]);
        for (let k = 0; k + 1 < p.length; k += 2) { g.moveTo(p[k][0] * sx, p[k][1] * sy); g.lineTo(p[k + 1][0] * sx, p[k + 1][1] * sy); }
      }
      g.stroke();
    }

    function draw() {
      const w = canvas.width, h = canvas.height, g = canvas.getContext('2d'), t = slider.value / 100;
      const sx = w / (W - 1), sy = h / (H - 1), im = g.createImageData(w, h), px = im.data;
      const land = [[251,246,230],[242,232,200],[228,213,167],[210,188,128],[188,160,92]], sea = [[160,203,206],[92,153,165],[42,102,120]];
      for (let y = 0, o = 0; y < h; y++) {
        const v = y / sy, j = Math.min(H - 2, v | 0), fy = v - j;
        for (let x = 0; x < w; x++, o += 4) {
          const u = x / sx, i = Math.min(W - 2, u | 0), fx = u - i, q = j * W + i;
          const z = (F[q] * (1 - fx) + F[q + 1] * fx) * (1 - fy) + (F[q + W] * (1 - fx) + F[q + W + 1] * fx) * fy;
          const c = z <= t ? sea[Math.min(2, ((t - z) * 6) | 0)] : land[Math.min(4, (z * 5) | 0)];
          px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
        }
      }
      g.putImageData(im, 0, 0);
      g.lineJoin = 'round';
      for (let k = 1; k < 25; k++) {
        const z = k / 25;
        g.strokeStyle = z <= t ? 'rgba(255,255,255,.4)' : 'rgba(20,58,74,.5)';
        g.lineWidth = k % 5 ? 1.1 : 2.4;
        contour(g, z, sx, sy);
      }
      g.strokeStyle = '#143a4a'; g.lineWidth = 4; contour(g, t, sx, sy);
      for (const c of crit) {
        const x = c.i * sx, y = c.j * sy, ink = c.v <= t ? '#ffffff' : '#143a4a';
        g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath();
        if (c.kind === 0) { g.arc(x, y, 7, 0, 7); g.fill(); }
        else if (c.kind === 1) { g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); g.moveTo(x + 7, y - 7); g.lineTo(x - 7, y + 7); g.stroke(); }
        else { g.moveTo(x, y - 11); g.lineTo(x + 10, y + 7); g.lineTo(x - 10, y + 7); g.fill(); }
      }

      // Water has b0 pieces and b1 holes; a hole is land that does not touch the edge of the map.
      const waters = count((v) => v <= t, true)[0], islands = count((v) => v > t, false)[1];
      reading.textContent = `${waters} ${waters === 1 ? 'body' : 'bodies'} of water, ${islands || 'no'} ${islands === 1 ? 'island' : 'islands'}`;
    }

    slider.addEventListener('input', draw);
    draw();
})();
