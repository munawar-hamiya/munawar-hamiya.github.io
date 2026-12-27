// The height function on an upright torus S^1 x S^1.
// u goes round the hole and v goes round the tube:
//   x = (R + r cos v) sin u,   y = r sin v,   f = z = -(R + r cos v) cos u
// Critical points: f = -(R + r) of index 0, -(R - r) and R - r of index 1, R + r of index 2.
(() => {
    const box = document.querySelector('.morse');
    if (!box) return;

    const R = 1, r = 0.42, TAU = 2 * Math.PI, N = 56, M = 28;
    const INK = '#143a4a', RED = '#9a2318', GREEN = '#2b7043';
    const CRITICAL = [-(R + r), -(R - r), R - r, R + r];
    const STAGES = [
        ['Empty', 'Empty'],
        ['A disc', 'A point'],
        ['A cylinder', 'A circle, S¹'],
        ['A torus with a disc removed', 'A figure eight, S¹ ∨ S¹'],
        ['The whole torus', 'The torus, S¹ × S¹']
    ];

    const $ = (s) => box.querySelector(s);
    const slider = $('input'), play = $('.play'), gauge = $('.gauge');
    const [torus, part, type] = ['.torus', '.part', '.type'].map((s) => $(s + ' canvas'));
    const ticks = [...box.querySelectorAll('.critical button')];
    const still = matchMedia('(prefers-reduced-motion: reduce)');

    let a = slider.value / 1000, stage = 0, morph = 2, yaw = 0.62, playing = false, frame = 0, last = 0;

    const height = (u, v) => -(R + r * Math.cos(v)) * Math.cos(u);
    const lerp = (p, q, t) => p + (q - p) * t;
    const ease = (t) => t * t * (3 - 2 * t);

    // ---- looking at the torus from slightly above ----

    const TILT = 0.3, CT = Math.cos(TILT), ST = Math.sin(TILT);
    function project([x, y, z], c) {
        const cy = Math.cos(yaw), sy = Math.sin(yaw), X = x * cy + y * sy, Y = y * cy - x * sy;
        return [c.x + c.s * X, c.y - c.s * (z * CT + Y * ST), Y * CT - z * ST];
    }
    const point = (u, v) => {
        const d = R + r * Math.cos(v);
        return [d * Math.sin(u), r * Math.sin(v), -d * Math.cos(u)];
    };
    const place = (u, v, c) => project(point(u, v), c);

    function canvas(cv) {
        const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1);
        if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
            cv.width = Math.round(w * d);
            cv.height = Math.round(h * d);
        }
        const g = cv.getContext('2d');
        g.setTransform(d, 0, 0, d, 0, 0);
        g.clearRect(0, 0, w, h);
        g.lineCap = g.lineJoin = 'round';
        return { g, w, h, x: w / 2, y: h / 2, s: Math.min(w / 3.05, h / 3.2) };
    }

    // ---- cutting the torus at height a ----

    // Each small square of the (u, v) plane is cut into the piece at or below height a and the piece above it.
    let below = [], above = [];
    function cut() {
        below = []; above = [];
        for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
            const u = TAU * i / N, U = TAU * (i + 1) / N, v = -Math.PI + TAU * j / M, V = -Math.PI + TAU * (j + 1) / M;
            const corners = [[u, v], [U, v], [U, V], [u, V]].map(([p, q]) => [p, q, height(p, q)]);
            const low = [], high = [], edge = [];
            corners.forEach((p, k) => {
                const q = corners[(k + 1) % 4];
                (p[2] <= a ? low : high).push(p);
                if ((p[2] <= a) !== (q[2] <= a)) {
                    const t = (a - p[2]) / (q[2] - p[2]), m = [lerp(p[0], q[0], t), lerp(p[1], q[1], t), a];
                    low.push(m); high.push(m); edge.push(m);
                }
            });
            const mid = [(u + U) / 2, (v + V) / 2];
            if (low.length > 2) below.push({ p: low, edge, mid });
            if (high.length > 2) above.push({ p: high, edge: [], mid });
        }
    }

    function outline(g, v) {
        g.beginPath();
        v.forEach((w, k) => (k ? g.lineTo(w[0], w[1]) : g.moveTo(w[0], w[1])));
    }

    function line(g, v, colour, width) {
        outline(g, v);
        g.strokeStyle = colour;
        g.lineWidth = width;
        g.stroke();
    }

    function dot(g, v, radius, colour = INK) {
        g.beginPath();
        g.arc(v[0], v[1], radius, 0, TAU);
        g.fillStyle = colour;
        g.fill();
    }

    // Paint pieces from back to front. move() may slide their corners along the surface.
    function paint(c, pieces, faint, move = ([u, v]) => [u, v]) {
        const g = c.g, cy = Math.cos(yaw), sy = Math.sin(yaw);
        const list = pieces.map(({ p, edge, mid }) => {
            const v = p.map((q) => place(...move(q), c));
            const [u, w] = mid, n = [Math.cos(w) * Math.sin(u), Math.sin(w), -Math.cos(w) * Math.cos(u)];
            const X = n[0] * cy + n[1] * sy, Y = n[1] * cy - n[0] * sy;
            return {
                v, edge, depth: v.reduce((t, q) => t + q[2], 0) / v.length,
                inside: Y * CT - n[2] * ST > 0,
                light: Math.max(0, Math.min(1, 0.55 + 0.4 * n[2] - 0.3 * Y - 0.2 * X))
            };
        }).sort((p, q) => q.depth - p.depth);
        for (const { v, edge, inside, light } of list) {
            outline(g, v);
            g.closePath();
            if (faint) {
                g.fillStyle = 'rgba(20, 58, 74, 0.07)';
                g.strokeStyle = 'rgba(20, 58, 74, 0.13)';
            } else {
                g.fillStyle = inside ? '#7b989e' : `rgb(${Math.round(lerp(176, 244, light))}, ${Math.round(lerp(146, 230, light))}, ${Math.round(lerp(76, 182, light))})`;
                g.strokeStyle = 'rgba(20, 58, 74, 0.38)';
            }
            g.lineWidth = 0.6;
            g.fill();
            g.stroke();
            if (edge.length === 2) line(g, edge.map((q) => place(...move(q), c)), INK, 3);
        }
    }

    // ---- the three pictures ----

    function drawTorus() {
        const c = canvas(torus), g = c.g;
        // Seen from above, everything under the plane is behind it and everything over the plane is in front.
        paint(c, below);
        // The plane always faces the viewer, so that it stays level with the slider.
        const wide = c.w / 2 / c.s;
        outline(g, [[-wide, -0.7], [wide - 0.06, -0.7], [wide - 0.2, 0.7], [-wide, 0.7]].map(([x, y]) => [c.x + c.s * x, c.y - c.s * (a * CT + y * ST)]));
        g.closePath();
        g.fillStyle = 'rgba(20, 58, 74, 0.1)';
        g.fill();
        g.strokeStyle = 'rgba(20, 58, 74, 0.55)';
        g.lineWidth = 1;
        g.stroke();
        paint(c, above, true);
        [[0, 0], [0, Math.PI], [Math.PI, Math.PI], [Math.PI, 0]].forEach(([u, v], k) => {
            const q = place(u, v, c);
            dot(g, q, 6, '#fff');
            dot(g, q, 4.5, k < stage ? INK : '#8fa3a8');
        });
        return c;
    }

    function drawPart() {
        const c = canvas(part);
        paint(c, below);
        if (stage === 1 && !below.length) dot(c.g, place(0, 0, c), 4);
    }

    // The deformation retraction of the level subcomplex onto its core.
    function retract(t) {
        const wrap = (u) => (u > Math.PI ? u - TAU : u);
        if (stage === 1) return ([u, v]) => [wrap(u) * (1 - t), v * (1 - t)];
        if (stage === 2) return ([u, v]) => [wrap(u) * (1 - t), v];
        if (stage === 3) return ([u, v]) => { // push away from the missing disc around (pi, 0)
            const x = u - Math.PI, k = lerp(1, Math.PI / Math.max(Math.abs(x), Math.abs(v)), t);
            return [Math.PI + x * k, v * k];
        };
        return ([u, v]) => [u, v];
    }

    const ring = (f) => Array.from({ length: 73 }, (_, k) => f(TAU * k / 72));

    // morph 0 to 1 shrinks the subcomplex to its core, and 1 to 2 unbends the core into a flat picture.
    function drawType() {
        const c = canvas(type), g = c.g;
        if (!stage) return;
        if (stage === 4) { paint(c, below); return; }
        const t = ease(Math.min(1, morph)), flat = ease(Math.max(0, morph - 1));
        if (t < 1) {
            g.globalAlpha = 1 - 0.7 * t * t;
            paint(c, below, false, retract(t));
        }
        g.globalAlpha = Math.max(0, (t - 0.5) * 2);
        const size = Math.min(c.w, c.h) * (stage === 3 ? 0.21 : 0.28);
        const bend = (v, x, y) => [lerp(v[0], x, flat), lerp(v[1], y, flat)];
        if (stage === 1) dot(g, bend(place(0, 0, c), c.x, c.y), 9);
        if (stage === 3) line(g, ring((u) => bend(place(u, Math.PI, c), c.x - size + size * Math.cos(u), c.y - size * Math.sin(u))), GREEN, 7);
        if (stage >= 2) {
            const x = stage === 3 ? c.x + size : c.x;
            line(g, ring((v) => bend(place(0, v, c), x + size * Math.cos(v), c.y - size * Math.sin(v))), RED, 7);
        }
        if (stage === 3) dot(g, bend(place(0, Math.PI, c), c.x, c.y), 7);
        g.globalAlpha = 1;
    }

    // Line the slider and its marks up with the heights in the first picture.
    function draw() {
        const c = drawTorus(), y = (h) => c.y - c.s * CT * h, top = slider.max / 1000, THUMB = 24;
        gauge.style.height = c.h + 'px';
        slider.style.width = y(-top) - y(top) + THUMB + 'px';
        slider.style.top = (y(-top) + y(top)) / 2 + 'px';
        ticks.forEach((b, k) => { b.parentNode.style.top = y(CRITICAL[k]) + 'px'; });
        drawPart();
        drawType();
    }

    // ---- moving the slider ----

    function set(value) {
        a = value;
        const now = CRITICAL.filter((h) => a >= h - 1e-9).length;
        if (now !== stage) {
            stage = now;
            morph = still.matches ? 2 : 0;
            $('.shape').textContent = STAGES[stage][0];
            $('.name').textContent = STAGES[stage][1];
            ticks.forEach((b, k) => b.classList.toggle('passed', k < stage));
        }
        slider.setAttribute('aria-valuetext', `Height ${a.toFixed(2)}. Homotopy type: ${STAGES[stage][1]}`);
        cut();
    }

    function run(on) {
        playing = on;
        play.textContent = on ? 'Pause' : 'Play';
        if (on && slider.value === slider.max) { slider.value = slider.min; set(slider.min / 1000); }
        wake();
    }

    function tick(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        frame = 0;
        if (playing) {
            slider.value = Math.min(slider.max, a * 1000 + dt * 190);
            set(Math.min(slider.max / 1000, a + dt * 0.19));
            if (a >= slider.max / 1000) { slider.value = slider.max; run(false); }
        }
        if (morph < 2) morph = Math.min(2, morph + dt * (stage === 2 ? 0.4 : 0.8));
        draw();
        if (playing || morph < 2) wake();
    }
    function wake() {
        if (frame) return;
        if (!playing && morph >= 2) last = performance.now();
        frame = requestAnimationFrame(tick);
    }

    slider.addEventListener('input', () => { if (playing) run(false); set(slider.value / 1000); wake(); });
    play.addEventListener('click', () => run(!playing));
    $('.again').addEventListener('click', () => { morph = 0; wake(); });
    ticks.forEach((b, k) => b.addEventListener('click', () => {
        if (playing) run(false);
        slider.value = Math.min(slider.max, CRITICAL[k] * 1000 + 90);
        set(slider.value / 1000);
        wake();
    }));

    // Drag any picture sideways to turn the torus.
    for (const cv of [torus, part, type]) {
        let from = null;
        cv.addEventListener('pointerdown', (e) => { from = e.clientX; cv.setPointerCapture(e.pointerId); });
        cv.addEventListener('pointermove', (e) => {
            if (from === null) return;
            yaw += (e.clientX - from) * 0.01;
            from = e.clientX;
            wake();
        });
        for (const end of ['pointerup', 'pointercancel']) cv.addEventListener(end, () => { from = null; });
    }

    addEventListener('resize', wake);
    set(a);
    morph = 2;
    draw();
    document.fonts?.ready.then(wake);
})();
