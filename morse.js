// A Morse function on a torus: the height of the tip of an arm with two joints.
// The torus is cut into cells. The level subcomplex keeps every cell whose corners are all at or
// below the chosen height, and the last picture shrinks it onto a simpler shape of the same homotopy type.
(() => {
    const box = document.querySelector('.morse');
    if (!box) return;

    const TAU = 2 * Math.PI, N = 40, M = 24;      // cells around the upper joint and the lower joint
    const UPPER = 1, LOWER = 0.6;                 // lengths of the two parts of the arm
    const INK = '#143a4a', GREEN = '#2b7043', RED = '#9a2318';
    const height = (p, q) => -(UPPER * Math.cos(p) + LOWER * Math.cos(q));
    const LEAN = 0.65;                            // turns the tube so that the last hole faces the viewer
    const CRITICAL = [-1.6, -0.4, 0.4, 1.6];

    const STAGES = [
        ['Nothing', 'Empty', 'No position is this low.'],
        ['A patch', 'A point', 'Both joints can only sway, so every motion can be undone.'],
        ['A band', 'A circle, S¹', 'The lower joint can now turn all the way round. That is one loop.'],
        ['A torus with a hole', 'A figure eight, S¹ ∨ S¹', 'The upper joint can turn all the way round too. That is a second loop.'],
        ['The whole torus', 'A torus, S¹ × S¹', 'Both parts can point up at once. This last position fills the hole.']
    ];

    const $ = (s) => box.querySelector(s);
    const slider = $('input'), play = $('.play'), sway = $('.sway'), reading = $('output');
    const views = ['.arm', '.complex', '.type'].map((s) => $(s + ' canvas'));
    const still = matchMedia('(prefers-reduced-motion: reduce)');

    let level = slider.value / 100, stage = 0;
    let spin = -0.95, morph = 1, sweeping = false, moving = !still.matches, seen = false, last = 0;
    let p = 0, q = 0, clock = 0, homing = false;  // the arm: two angles, and how far along its motion it is

    const stageOf = (c) => CRITICAL.filter((v) => c >= v - 1e-9).length;
    const wrap = (t) => t - TAU * Math.round(t / TAU);

    // ---- the level subcomplex ----

    const value = (i, j) => height(TAU * (i % N) / N, TAU * (j % M) / M);
    let faces = [], edges = [], missing = [];
    function build() {
        const has = (i, j) => value(i, j) <= level + 1e-9;
        faces = []; edges = []; missing = [];
        let vertices = 0;
        for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
            const o = has(i, j), a = has(i + 1, j), b = has(i, j + 1);
            if (o && a && b && has(i + 1, j + 1)) faces.push([i, j]);
            else missing.push([i, j]);
            if (!o) continue;
            vertices++;
            if (a) edges.push([i, j, i + 1, j]);
            if (b) edges.push([i, j, i, j + 1]);
        }
        $('.count').textContent = vertices
            ? `${vertices} ${vertices === 1 ? 'vertex' : 'vertices'} − ${edges.length} edges + ${faces.length} faces = ${String(vertices - edges.length + faces.length).replace('-', '−')}`
            : 'No cells yet';
    }

    // ---- the torus in space ----

    const lerp = (a, b, t) => a + (b - a) * t;
    const ease = (t) => t * t * (3 - 2 * t);
    const TILT = 0.72, CT = Math.cos(TILT), ST = Math.sin(TILT);

    // Angles to a point on the screen, with depth. The lowest position (0, 0) starts at the front.
    function place(p, q, c) {
        const a = p + spin - Math.PI / 2, b = q - LEAN, r = 1 + 0.45 * Math.cos(b), z = 0.45 * Math.sin(b);
        const x = r * Math.cos(a), y = r * Math.sin(a);
        return [c.x + c.s * x, c.y - c.s * (z * CT + y * ST), y * CT - z * ST];
    }

    // Slide a corner of the subcomplex towards the core: a point, a circle, or two circles.
    function shrink(i, j, t) {
        const u = TAU * i / N, v = TAU * j / M;
        if (stage === 1) return [wrap(u) * (1 - t), wrap(v) * (1 - t)];
        if (stage === 2) return [wrap(u) * (1 - t), v];
        if (stage === 3) {
            const x = u - Math.PI, y = v - Math.PI, m = Math.max(Math.abs(x), Math.abs(y)) / Math.PI;
            const k = lerp(1, 1 / m, t);
            return [Math.PI + x * k, Math.PI + y * k];
        }
        return [u, v];
    }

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
        return { g, w, h, x: w / 2, y: h / 2, s: Math.min(w / 3.15, h / 2.6) };
    }

    function line(g, points, colour, width) {
        g.beginPath();
        points.forEach((v, k) => (k ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])));
        g.strokeStyle = colour;
        g.lineWidth = width;
        g.stroke();
    }

    function dot(g, v, colour, r) {
        g.beginPath();
        g.arc(v[0], v[1], r, 0, TAU);
        g.fillStyle = colour;
        g.fill();
    }

    function ghost(c) {
        c.g.globalAlpha = 0.22;
        for (let i = 0; i < N; i += 4) line(c.g, Array.from({ length: M + 1 }, (_, j) => place(TAU * i / N, TAU * j / M, c)), INK, 0.8);
        for (let j = 0; j < M; j += 3) line(c.g, Array.from({ length: N + 1 }, (_, i) => place(TAU * i / N, TAU * j / M, c)), INK, 0.8);
        c.g.globalAlpha = 1;
    }

    // Draw cells from back to front, moved a fraction t of the way to the core.
    // With body set, the cells still missing are drawn faintly, so that holes stand out.
    function cells(c, t, alpha, body) {
        const at = (i, j) => place(...shrink(i, j, t), c);
        const list = (body ? [...faces, ...missing] : faces).map(([i, j], k) => {
            const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
            // shade by the way the cell faces, which its position on the tube decides
            const mid = TAU * (j + 0.5) / M - LEAN;
            // the inside of the tube, seen through a hole, runs round the other way on the screen
            const turn = (v[2][0] - v[0][0]) * (v[3][1] - v[1][1]) - (v[2][1] - v[0][1]) * (v[3][0] - v[1][0]);
            return { v, solid: k < faces.length, inside: turn > 0, depth: v[0][2] + v[1][2] + v[2][2] + v[3][2], light: 0.5 + 0.5 * Math.sin(mid + 0.5) };
        }).sort((a, b) => b.depth - a.depth);
        c.g.globalAlpha = alpha;
        c.g.lineWidth = 0.7;
        c.g.strokeStyle = 'rgba(20, 58, 74, 0.55)';
        for (const { v, light, solid, inside } of list) {
            c.g.beginPath();
            v.forEach((w, k) => (k ? c.g.lineTo(w[0], w[1]) : c.g.moveTo(w[0], w[1])));
            c.g.closePath();
            if (!solid) {
                c.g.fillStyle = 'rgba(20, 58, 74, 0.09)';
                c.g.fill();
                continue;
            }
            c.g.fillStyle = inside ? '#6f8f96' : `rgb(${Math.round(lerp(196, 240, light))}, ${Math.round(lerp(168, 226, light))}, ${Math.round(lerp(96, 176, light))})`;
            c.g.fill();
            c.g.stroke();
        }
        if (!faces.length) edges.forEach(([i, j, k, l]) => line(c.g, [at(i, j), at(k, l)], INK, 1.4));
        c.g.globalAlpha = 1;
    }

    const STEPS = 72;
    const ring = (f) => Array.from({ length: STEPS + 1 }, (_, k) => f(TAU * k / STEPS));

    function drawComplex() {
        const c = canvas(views[1]);
        ghost(c);
        cells(c, 0, 1, true);
        if (stage) {
            const v = place(p, q, c);
            dot(c.g, v, '#fff', 8);
            dot(c.g, v, INK, 5.5);
        }
    }

    // First the subcomplex shrinks (morph 0 to 1), then its core unbends into a flat picture (1 to 2).
    function drawType() {
        const c = canvas(views[2]), g = c.g;
        if (!stage) return;
        if (stage === 4) { cells(c, 0, 1); return; }
        const t = ease(Math.min(1, morph)), flat = ease(Math.max(0, morph - 1));
        if (t < 1) { ghost(c); cells(c, t, 1 - 0.75 * t * t * t); }
        g.globalAlpha = Math.min(1, Math.max(0, (t - 0.55) / 0.45));
        const r = Math.min(c.w, c.h) * (stage === 3 ? 0.2 : 0.27);
        const bend = (v, x, y) => [lerp(v[0], x, flat), lerp(v[1], y, flat)];
        if (stage === 1) dot(g, bend(place(0, 0, c), c.x, c.y), INK, 9);
        if (stage === 3) line(g, ring((a) => bend(place(a, 0, c), c.x - r + r * Math.cos(a), c.y - r * Math.sin(a))), GREEN, 7);
        if (stage >= 2) {
            const x = stage === 3 ? c.x + r : c.x;
            line(g, ring((a) => bend(place(0, a, c), x - r * Math.cos(a), c.y - r * Math.sin(a))), RED, 7);
        }
        if (stage === 3) dot(g, bend(place(0, 0, c), c.x, c.y), INK, 7);
        g.globalAlpha = 1;
    }

    function drawArm() {
        const c = canvas(views[0]), g = c.g, s = Math.min(c.w, c.h) / 3.75, y = c.y - level * s;
        g.fillStyle = 'rgba(20, 58, 74, 0.12)';
        g.fillRect(0, 0, c.w, Math.max(0, y));
        g.setLineDash([3, 6]);
        line(g, [[0, y], [c.w, y]], INK, 2);
        g.setLineDash([]);
        const elbow = [c.x + s * UPPER * Math.sin(p), c.y + s * UPPER * Math.cos(p)];
        const tip = [elbow[0] + s * LOWER * Math.sin(q), elbow[1] + s * LOWER * Math.cos(q)];
        g.globalAlpha = stage ? 1 : 0.35;
        line(g, [[c.x, c.y], elbow], GREEN, 9);
        line(g, [elbow, tip], RED, 9);
        dot(g, [c.x, c.y], INK, 9);
        dot(g, elbow, INK, 7);
        dot(g, tip, '#fff', 8);
        dot(g, tip, INK, 5.5);
        g.globalAlpha = 1;
    }

    // ---- motion ----

    // Every motion starts from hanging straight down, and never lifts the tip above the line.
    function pose(t) {
        const acos = (x) => Math.acos(Math.max(-1, Math.min(1, x)));
        if (stage === 1) {
            let lo = 0, hi = Math.PI;
            for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; height(m, m) <= level ? (lo = m) : (hi = m); }
            return [lo * Math.sin(1.9 * t), lo * Math.sin(3.1 * t)];
        }
        if (stage === 2) return [0.9 * acos((LOWER - level) / UPPER) * Math.sin(1.3 * t), 2.3 * t];
        if (stage === 3) { // one joint makes a full turn, then the other
            const k = (t / 3) % 2, turn = ease(Math.min(1, (k % 1) * 1.15)) * TAU;
            return k < 1 ? [turn, 0] : [0, turn];
        }
        if (stage === 4) return [1.5 * t, 1.5 * t + Math.PI * Math.sin(0.4 * t)];
        return [0, 0];
    }

    function describe() {
        const [shape, type, why] = STAGES[stage];
        $('.shape').textContent = shape;
        $('.name').textContent = type;
        reading.textContent = why;
        box.querySelectorAll('.critical button').forEach((b, k) => b.classList.toggle('passed', k < stage));
    }

    function setLevel(c, fromSlider) {
        level = c;
        if (!fromSlider) slider.value = Math.round(c * 100);
        const s = stageOf(level);
        if (s !== stage) {
            stage = s;
            morph = still.matches ? 2 : 0;
            homing = true;
            describe();
        }
        slider.setAttribute('aria-valuetext', `Height ${level.toFixed(2)}: ${STAGES[stage][1]}`);
        build();
    }

    function sweep(on) {
        sweeping = on;
        play.textContent = on ? 'Pause' : 'Raise the line';
        if (on && level >= 1.69) setLevel(-1.6);
        wake();
    }

    function draw() { drawArm(); drawComplex(); drawType(); }

    let frame = 0;
    function tick(now) {
        const dt = Math.min(0.05, (now - last) / 1000 || 0);
        last = now;
        frame = 0;
        if (sweeping) {
            setLevel(Math.min(1.7, level + dt * 0.15));
            if (level >= 1.7) sweep(false);
        }
        if (morph < 2) morph = Math.min(2, morph + dt * (morph < 1 ? 0.6 : 0.9));
        if (homing) { // swing back to hanging down before starting a new motion
            const k = Math.exp(-7 * dt);
            p = wrap(p) * k;
            q = wrap(q) * k;
            if (Math.abs(p) + Math.abs(q) < 0.03 || !moving) { homing = false; clock = 0; p = q = 0; }
        } else if (moving) {
            clock += dt;
            [p, q] = pose(clock);
        }
        draw();
        if (seen && (sweeping || moving || morph < 2 || homing)) wake();
    }
    function wake() { if (!frame) frame = requestAnimationFrame(tick); }

    slider.addEventListener('input', () => { if (sweeping) sweep(false); setLevel(slider.value / 100, true); wake(); });
    play.addEventListener('click', () => sweep(!sweeping));
    $('.again').addEventListener('click', () => { morph = 0; wake(); });
    sway.addEventListener('click', () => {
        moving = !moving;
        sway.textContent = moving ? 'Stop the arm' : 'Move the arm';
        wake();
    });
    box.querySelectorAll('.critical button').forEach((b, k) => b.addEventListener('click', () => {
        if (sweeping) sweep(false);
        setLevel(Math.min(1.7, CRITICAL[k] + 0.1));
        wake();
    }));

    // Drag either torus sideways to turn both.
    for (const cv of [views[1], views[2]]) {
        let from = null;
        cv.addEventListener('pointerdown', (e) => { from = e.clientX; cv.setPointerCapture(e.pointerId); });
        cv.addEventListener('pointermove', (e) => {
            if (from === null) return;
            spin += (e.clientX - from) * 0.011;
            from = e.clientX;
            wake();
        });
        for (const end of ['pointerup', 'pointercancel']) cv.addEventListener(end, () => { from = null; });
    }

    addEventListener('resize', wake);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(box);
    if (still.matches) sway.textContent = 'Move the arm';
    setLevel(level);
    draw();
})();
