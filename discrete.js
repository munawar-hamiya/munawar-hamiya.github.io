// A discrete gradient field that visitors can draw on a triangulated ring.
// An arrow pairs a cell with a cell one dimension higher. Cells without an arrow are critical.
(() => {
    const box = document.querySelector('.discrete');
    if (!box) return;

    const $ = (s) => box.querySelector(s);
    const svg = $('svg');

    // ---- the ring: 9 vertices, 18 edges, 9 triangles ----

    const at = (radius, degrees) => [280 + radius * Math.sin(degrees * Math.PI / 180), 300 - radius * Math.cos(degrees * Math.PI / 180)];
    const points = [...Array.from({ length: 6 }, (_, k) => at(272, 60 * k)), ...Array.from({ length: 3 }, (_, k) => at(112, 120 * k))];
    const triangles = [];
    for (let k = 0; k < 3; k++) {
        const o = 2 * k, i = 6 + k, j = 6 + (k + 1) % 3;
        triangles.push([o, o + 1, i], [o + 1, (o + 2) % 6, j], [o + 1, i, j]);
    }

    // A cell is named by its vertices, so that '0' < '0,1' < '0,1,6' are faces of each other.
    const name = (v) => [...v].sort((a, b) => a - b).join();
    const cells = new Map();
    const add = (v) => {
        const id = name(v);
        if (!cells.has(id)) cells.set(id, { id, v, dim: v.length - 1, faces: [], c: [0, 1].map((k) => v.reduce((t, p) => t + points[p][k], 0) / v.length) });
        return id;
    };
    points.forEach((_, p) => add([p]));
    for (const t of triangles) {
        const id = add(t);
        for (const gone of t) {
            const e = t.filter((p) => p !== gone), edge = add(e);
            cells.get(id).faces.push(edge);
            if (!cells.get(edge).faces.length) cells.get(edge).faces = e.map(String);
        }
    }

    // Every place an arrow could go: from a face to the cell above it.
    const places = [];
    for (const cell of cells.values()) for (const low of cell.faces) {
        const a = cells.get(low).c, reach = cell.dim === 1 ? 1.1 : 0.86;
        const end = [0, 1].map((k) => a[k] + (cell.c[k] - a[k]) * reach);
        places.push({ low, high: cell.id, a, end, mid: [(a[0] + end[0]) / 2, (a[1] + end[1]) / 2] });
    }

    // ---- the arrows ----

    let arrows = [];        // chosen places
    let shown = null;       // while building: the set of cells drawn so far
    let timer = 0, hover = null, loop = [];

    const partner = () => {
        const m = new Map();
        arrows.forEach((p) => { m.set(p.low, p.high); m.set(p.high, p.low); });
        return m;
    };

    // Follow the arrows from a new one. Return the arrows of a closed path, if it makes one.
    function closes(first) {
        const from = new Map([...arrows, first].map((p) => [p.low, p])), seen = new Set();
        const walk = (p, path) => {
            for (const next of cells.get(p.high).faces) {
                if (next === p.low) continue;
                if (next === first.low) return [...path, p];
                const q = from.get(next);
                if (!q || seen.has(next)) continue;
                seen.add(next);
                const found = walk(q, [...path, p]);
                if (found) return found;
            }
            return null;
        };
        return walk(first, []);
    }

    const find = (low, high) => places.find((p) => p.low === name(low) && p.high === name(high));
    function good() {
        const list = [];
        for (let k = 0; k < 3; k++) {
            const o = 2 * k, i = 6 + k, j = 6 + (k + 1) % 3;
            list.push(find([o, o + 1], [o, o + 1, i]), find([o + 1, (o + 2) % 6], [o + 1, (o + 2) % 6, j]), find([o + 1, i], [o + 1, i, j]));
            list.push(find([o], [o, i]), find([o + 1], [o + 1, j]));
        }
        list.push(find([7], [6, 7]), find([8], [6, 8]));
        return list;
    }

    // ---- drawing ----

    const NS = 'http://www.w3.org/2000/svg';
    const make = (tag, attributes) => {
        const e = document.createElementNS(NS, tag);
        Object.entries(attributes).forEach(([k, v]) => e.setAttribute(k, v));
        return e;
    };
    const n1 = (x) => x.toFixed(1);

    function arrow(p, kind) {
        const dx = p.end[0] - p.a[0], dy = p.end[1] - p.a[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, [x, y] = p.end;
        const g = make('g', { class: 'arrow ' + kind });
        g.append(
            make('path', { d: `M${n1(p.a[0])} ${n1(p.a[1])} L${n1(x - 10 * ux)} ${n1(y - 10 * uy)}` }),
            make('path', { class: 'tip', d: `M${n1(x)} ${n1(y)} L${n1(x - 17 * ux - 8 * uy)} ${n1(y - 17 * uy + 8 * ux)} L${n1(x - 17 * ux + 8 * uy)} ${n1(y - 17 * uy - 8 * ux)} Z` })
        );
        return g;
    }

    function draw() {
        const m = partner(), parts = [];
        for (const dim of [2, 1, 0]) for (const cell of cells.values()) {
            if (cell.dim !== dim) continue;
            const state = (m.has(cell.id) ? 'paired' : 'left') + (shown && !shown.has(cell.id) ? ' away' : '');
            const p = cell.v.map((k) => points[k].map(n1));
            if (dim === 2) parts.push(make('polygon', { class: state, points: p.join(' ') }));
            if (dim === 1) parts.push(make('line', { class: state, x1: p[0][0], y1: p[0][1], x2: p[1][0], y2: p[1][1] }));
            if (dim === 0) parts.push(make('circle', { class: state, cx: p[0][0], cy: p[0][1], r: m.has(cell.id) ? 8 : 13 }));
        }
        for (const p of arrows) if (!shown || shown.has(p.high)) parts.push(arrow(p, loop.includes(p) ? 'closed' : hover === p ? 'remove' : ''));
        for (const p of loop) if (!arrows.includes(p)) parts.push(arrow(p, 'closed'));
        if (hover && !arrows.includes(hover)) parts.push(arrow(hover, 'maybe'));
        svg.classList.toggle('looping', loop.length > 0);
        svg.replaceChildren(...parts);
    }

    const say = (text) => { $('.verdict').textContent = text; };
    function report() {
        const m = partner(), c = [0, 0, 0];
        for (const cell of cells.values()) if (!m.has(cell.id)) c[cell.dim]++;
        const words = [['vertex', 'vertices'], ['edge', 'edges'], ['triangle', 'triangles']];
        box.querySelectorAll('.counts li').forEach((li, k) => {
            li.innerHTML = `<b>${c[k]}</b> ${words[k][c[k] === 1 ? 0 : 1]}`;
        });
        if (!arrows.length) say('With no arrows, every cell is critical.');
        else if (c.join() === '1,1,0') say('One vertex and one edge form a circle. That is the homotopy type of the ring, and no gradient field can do better.');
        else say('The ring has the homotopy type of a complex with exactly these cells. The fewest possible is one vertex and one edge.');
    }

    // ---- building the ring one step at a time, a pair or a critical cell at each step ----

    function order() {
        const m = partner(), step = new Map(), steps = [];
        for (const cell of cells.values()) {
            if (step.has(cell.id)) continue;
            const s = [cell.id, m.get(cell.id)].filter(Boolean);
            s.forEach((id) => step.set(id, s));
            steps.push(s);
        }
        const done = new Set(), result = [];
        const ready = (s) => s.every((id) => cells.get(id).faces.every((f) => done.has(f) || s.includes(f)));
        while (steps.length) {
            let k = steps.findIndex((s) => s.length === 2 && ready(s)); // pairs first, critical cells only when needed
            if (k < 0) k = steps.findIndex(ready);
            const [s] = steps.splice(k, 1);
            s.forEach((id) => done.add(id));
            result.push(s);
        }
        return result;
    }

    function halt() {
        clearTimeout(timer);
        shown = null;
        loop = [];
        $('.build').textContent = 'Build it up';
        report();
        draw();
    }

    function build() {
        if (shown) return halt();
        const steps = order();
        shown = new Set();
        hover = null;
        $('.build').textContent = 'Stop';
        (function next() {
            const s = steps.shift();
            if (!s) return halt();
            s.forEach((id) => shown.add(id));
            const critical = s.length === 1, kind = ['vertex', 'edge', 'triangle'][cells.get(s[0]).dim];
            say(critical ? `A critical ${kind}: the homotopy type changes.` : 'A pair: the homotopy type stays the same.');
            draw();
            timer = setTimeout(next, critical ? 1900 : 520);
        })();
    }

    // ---- pointing and clicking ----

    function nearest(e) {
        const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * 560 / r.width, y = (e.clientY - r.top) * 600 / r.height;
        const m = partner();
        let best = null, least = 46;
        for (const p of places) {
            const mine = arrows.includes(p);
            if (!mine && (m.has(p.low) || m.has(p.high))) continue;
            const d = Math.hypot(p.mid[0] - x, p.mid[1] - y) - (mine ? 6 : 0);
            if (d < least) { least = d; best = p; }
        }
        return best;
    }

    svg.addEventListener('pointermove', (e) => {
        if (shown || loop.length || e.pointerType === 'touch') return;
        const p = nearest(e);
        svg.style.cursor = p ? 'pointer' : '';
        if (p !== hover) { hover = p; draw(); }
    });
    svg.addEventListener('pointerleave', () => { if (hover) { hover = null; draw(); } });
    svg.addEventListener('click', (e) => {
        if (shown || loop.length) halt();
        const p = nearest(e);
        hover = null;
        if (!p) return;
        if (arrows.includes(p)) arrows = arrows.filter((q) => q !== p);
        else {
            loop = closes(p) || [];
            if (loop.length) {
                say('These arrows close up, so this is not a gradient field.');
                draw();
                timer = setTimeout(halt, 2200);
                return;
            }
            arrows = [...arrows, p];
        }
        report();
        draw();
    });

    $('.build').addEventListener('click', build);
    $('.clear').addEventListener('click', () => { arrows = []; halt(); });
    $('.fill').addEventListener('click', () => { arrows = good(); halt(); });

    arrows = good();
    halt();
})();
