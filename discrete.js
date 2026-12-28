// Discrete Morse theory: ten cell complexes with gradient fields that visitors can play, redraw or build by hand.
// An arrow pairs a cell with a cell one dimension higher. Cells without an arrow are critical.
(() => {
    const box = document.querySelector('.discrete');
    if (!box) return;
    const $ = (s) => box.querySelector(s), svg = $('.field svg');

    // ---- ten cell complexes ----

    // A complex is drawn flat. Points with the same name are the same vertex, and boundary edges between
    // points of the same names are the same edge. Interior edges are always different from each other.
    const polar = (x, y, radius, degrees) => [x + radius * Math.sin(degrees * Math.PI / 180), y - radius * Math.cos(degrees * Math.PI / 180)];
    const around = (n, radius, start = 0, x = 280, y = 270) => Array.from({ length: n }, (_, k) => polar(x, y, radius, start + 360 * k / n));
    const cycle = (a) => a.map((p, k) => [p, a[(k + 1) % a.length]]);
    const between = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

    function complex({ points, names, faces = [], edges = [], root = 0, top = 0, keep = [] }) {
        const of = names || points.map((_, k) => k), cells = new Map(), used = new Map();
        const pair = (i, j) => (i < j ? i + '-' + j : j + '-' + i);
        faces.forEach((f) => cycle(f).forEach(([i, j]) => used.set(pair(i, j), (used.get(pair(i, j)) || 0) + 1)));
        const edgeId = (i, j) => (used.get(pair(i, j)) === 1 ? 'e' + pair(of[i], of[j]) : 'i' + pair(i, j));
        points.forEach((_, i) => {
            const id = 'v' + of[i];
            if (!cells.has(id)) cells.set(id, { id, dim: 0, faces: [], drawn: [] });
            cells.get(id).drawn.push([i]);
        });
        const addEdge = (i, j) => {
            const id = edgeId(i, j);
            if (!cells.has(id)) cells.set(id, { id, dim: 1, faces: ['v' + of[i], 'v' + of[j]], drawn: [] });
            const c = cells.get(id);
            if (!c.drawn.some(([p, q]) => pair(p, q) === pair(i, j))) c.drawn.push([i, j]);
            return id;
        };
        edges.forEach(([i, j]) => addEdge(i, j));
        faces.forEach((f) => cycle(f).forEach(([i, j]) => addEdge(i, j)));
        faces.forEach((f, k) => cells.set('f' + k, { id: 'f' + k, dim: 2, faces: cycle(f).map(([i, j]) => edgeId(i, j)), drawn: [f] }));
        const above = new Map([...cells.keys()].map((id) => [id, []]));
        for (const c of cells.values()) c.faces.forEach((f) => above.get(f).push(c.id));

        // Every place an arrow can go, with each copy of it in the picture.
        const places = [];
        for (const c of cells.values()) for (const low of c.faces) {
            const drawn = [];
            for (const d of c.drawn) {
                if (c.dim === 1) d.forEach((i, k) => { if ('v' + of[i] === low) drawn.push([points[i], between(points[i], points[d[1 - k]], 0.56)]); });
                else {
                    const middle = [0, 1].map((k) => d.reduce((t, i) => t + points[i][k], 0) / d.length);
                    cycle(d).forEach(([i, j]) => {
                        const m = between(points[i], points[j], 0.5), far = Math.hypot(middle[0] - m[0], middle[1] - m[1]);
                        if (edgeId(i, j) === low) drawn.push([m, between(m, middle, Math.min(0.86, 52 / far))]);
                    });
                }
            }
            places.push({ low, high: c.id, drawn });
        }
        return { points, of, cells, above, places, keep, root: 'v' + of[root], top: 'f' + top };
    }

    // A gradient field with as few critical cells as these complexes allow. Faces are swept in from the free
    // edges, or away from one critical face if there are none. The edges left over contain a spanning tree.
    function best(K) {
        const arrows = [], used = new Set(), place = (low, high) => K.places.find((p) => p.low === low && p.high === high);
        const pair = (low, high) => { arrows.push(place(low, high)); used.add(low).add(high); };
        const queue = [], seen = new Set(), all = [...K.cells.values()];
        for (const f of all.filter((c) => c.dim === 2)) {
            const free = f.faces.find((e) => K.above.get(e).length === 1 && !K.keep.includes(e));
            if (free) { pair(free, f.id); queue.push(f.id); seen.add(f.id); }
        }
        if (!queue.length && K.cells.has(K.top)) { queue.push(K.top); seen.add(K.top); }
        while (queue.length) {
            const f = queue.shift();
            for (const e of K.cells.get(f).faces) {
                const next = K.above.get(e).filter((g) => g !== f);
                if (used.has(e) || next.length !== 1 || seen.has(next[0])) continue;
                seen.add(next[0]);
                pair(e, next[0]);
                queue.push(next[0]);
            }
        }
        const reached = new Set([K.root]), line = [K.root];
        while (line.length) {
            const v = line.shift();
            for (const e of K.above.get(v)) {
                const w = K.cells.get(e).faces.find((x) => x !== v);
                if (used.has(e) || reached.has(w)) continue;
                reached.add(w);
                pair(w, e);
                line.push(w);
            }
        }
        return arrows;
    }

    const hexagon = around(6, 232), ring = [...around(6, 240), ...around(3, 98)];
    const corners = [[280, 42], [508, 462], [52, 462]];
    const side = (p, q, n) => Array.from({ length: n }, (_, k) => between(p, q, k / n));
    const grid = Array.from({ length: 16 }, (_, k) => [73 + 138 * (k % 4), 63 + 138 * Math.floor(k / 4)]);
    const band = Array.from({ length: 10 }, (_, k) => [52 + 114 * (k % 5), k < 5 ? 195 : 345]);
    const cone = (n) => Array.from({ length: n }, (_, k) => [k, (k + 1) % n, n]);
    const loops = [...around(5, 118, 90, 162), ...around(5, 118, 270, 398).slice(1)];

    const SHAPES = {
        tree: () => ({ points: [[280, 270], [280, 130], [160, 330], [400, 330], [190, 60], [370, 60], [70, 270], [130, 450], [490, 270], [430, 450]], edges: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 6], [2, 7], [3, 8], [3, 9]] }),
        circle: () => ({ points: around(6, 215), edges: cycle([0, 1, 2, 3, 4, 5]) }),
        disc: () => ({ points: [...hexagon, [280, 270]], faces: cone(6), root: 6 }),
        ring: () => ({ points: ring, faces: [0, 1, 2].flatMap((k) => [[2 * k, 2 * k + 1, 6 + k], [2 * k + 1, (2 * k + 2) % 6, 6 + (k + 1) % 3], [2 * k + 1, 6 + (k + 1) % 3, 6 + k]]), root: 6, keep: ['e6-7', 'e7-8', 'e6-8'] }),
        eight: () => ({ points: loops, edges: [...cycle([0, 1, 2, 3, 4]), ...cycle([0, 5, 6, 7, 8])] }),
        mobius: () => ({ points: band, names: [1, 2, 3, 4, 5, 5, 6, 7, 8, 1], faces: [0, 1, 2, 3].map((k) => [k, k + 1, k + 6, k + 5]), root: 2 }),
        sphere: () => ({ points: side(corners[0], corners[1], 2).concat(side(corners[1], corners[2], 2), side(corners[2], corners[0], 2)), names: [1, 2, 1, 3, 1, 4], faces: [[1, 3, 5], [0, 1, 5], [1, 2, 3], [3, 4, 5]], root: 0, top: 0 }),
        torus: () => ({ points: grid, names: [1, 2, 3, 1, 4, 5, 6, 4, 7, 8, 9, 7, 1, 2, 3, 1], faces: [0, 1, 2, 4, 5, 6, 8, 9, 10].map((k) => [k, k + 1, k + 5, k + 4]), root: 0, top: 4 }),
        plane: () => ({ points: [...hexagon, [280, 270]], names: [1, 2, 3, 1, 2, 3, 4], faces: cone(6), root: 6, top: 2 }),
        dunce: () => ({ points: side(corners[0], corners[1], 3).concat(side(corners[1], corners[2], 3), side(corners[2], corners[0], 3), [[280, 322]]), names: [1, 2, 3, 1, 2, 3, 1, 3, 2, 4], faces: cone(9), root: 9, top: 4 }),
        sheet: () => {
            const points = [], index = {};
            for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (Math.abs(a + b) <= 2) { index[a + ',' + b] = points.length; points.push([280 + 118 * (a + b / 2), 270 + 102 * b]); }
            const at = (a, b) => index[a + ',' + b], faces = [];
            for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) for (const f of [[at(a, b), at(a + 1, b), at(a, b + 1)], [at(a + 1, b), at(a + 1, b + 1), at(a, b + 1)]]) if (f.every((i) => i !== undefined)) faces.push(f);
            return { points, faces, root: 9 };
        }
    };

    // ---- homotopy types ----

    // The part of K made of the given cells. If a face is missing from a closed surface or the dunce hat, the
    // rest collapses to a graph, so each piece is a wedge of 1 - (Euler characteristic) circles.
    function typeOf(K, shown, whole) {
        if (whole && shown.size === K.cells.size) return { whole };
        const parent = new Map(), find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
        const list = [...shown].map((id) => K.cells.get(id)).sort((p, q) => p.dim - q.dim), chi = new Map();
        list.forEach((c) => parent.set(c.id, c.id));
        list.forEach((c) => c.faces.forEach((f) => parent.set(find(c.id), find(f))));
        list.forEach((c) => chi.set(find(c.id), (chi.get(find(c.id)) || 0) + (c.dim === 1 ? -1 : 1)));
        return { pieces: [...chi.values()].map((x) => 1 - x).sort((p, q) => q - p) };
    }

    // Put the pairs and the critical cells in an order in which the complex can be built.
    function order(K, arrows) {
        const mate = new Map(), taken = new Set(), waiting = [];
        arrows.forEach((p) => { mate.set(p.low, p.high); mate.set(p.high, p.low); });
        for (const id of K.cells.keys()) {
            if (taken.has(id)) continue;
            const step = mate.has(id) ? [id, mate.get(id)] : [id];
            step.forEach((x) => taken.add(x));
            waiting.push(step);
        }
        const done = new Set(), steps = [], ready = (s) => s.every((id) => K.cells.get(id).faces.every((f) => done.has(f) || s.includes(f)));
        while (waiting.length) {
            let k = waiting.findIndex((s) => s.length === 2 && ready(s));
            if (k < 0) k = waiting.findIndex((s) => s[0] === K.root && ready(s));
            if (k < 0) k = waiting.findIndex(ready);
            if (k < 0) return null;
            const [s] = waiting.splice(k, 1);
            s.forEach((id) => done.add(id));
            steps.push(s);
        }
        return steps;
    }

    // Follow the arrows from a new one. Return the arrows of a closed path, if it makes one.
    function closes(K, arrows, first) {
        const from = new Map([...arrows, first].map((p) => [p.low, p])), seen = new Set();
        const walk = (p, path) => {
            for (const next of K.cells.get(p.high).faces) {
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

    // ---- names and small pictures of homotopy types ----

    const WHOLE = { sphere: ['Sphere', 'S²'], torus: ['Torus', 'S¹ × S¹'], plane: ['Projective plane', 'ℝP²'], dunce: ['Point', ''] };
    function nameOf(t) {
        if (t.whole) return WHOLE[t.whole];
        if (!t.pieces.length) return ['Empty', ''];
        const one = (k) => (k === 0 ? ['point', 'points'] : k === 1 ? ['circle', 'circles'] : k === 2 ? ['figure eight', 'figures of eight'] : [`wedge of ${k} circles`, `wedges of ${k} circles`]);
        if (t.pieces.length === 1) {
            const k = t.pieces[0], n = one(k)[0];
            return [n[0].toUpperCase() + n.slice(1), k > 0 && k < 5 ? Array(k).fill('S¹').join(' ∨ ') : ''];
        }
        const sizes = [...new Set(t.pieces)].map((k) => [k, t.pieces.filter((x) => x === k).length]);
        const text = sizes.map(([k, n]) => (n === 1 ? 'a ' + one(k)[0] : n + ' ' + one(k)[1]));
        const joined = text.length === 1 ? text[0] : text.slice(0, -1).join(', ') + ' and ' + text[text.length - 1];
        return [joined[0].toUpperCase() + joined.slice(1), ''];
    }

    function icon(t) {
        const line = 'fill="none" stroke="#143a4a" stroke-width="4" stroke-linecap="round"', soft = 'fill="#eadfb9" stroke="#143a4a" stroke-width="3"';
        const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="#143a4a"/>`;
        const wrap = (w, s) => `<svg viewBox="0 0 ${w} 64" width="${w}" height="64" aria-hidden="true">${s}</svg>`;
        if (t.whole === 'sphere') return wrap(64, `<circle cx="32" cy="32" r="25" ${soft}/><path d="M7 32 C14 42 50 42 57 32" ${line} stroke-width="2.5"/><path d="M7 32 C14 22 50 22 57 32" ${line} stroke-width="2" stroke-dasharray="3 6"/>`);
        if (t.whole === 'torus') return wrap(88, `<ellipse cx="44" cy="32" rx="38" ry="24" ${soft}/><path d="M26 29 C34 40 54 40 62 29" ${line} stroke-width="3"/><path d="M31 33 C38 25 50 25 57 33" ${line} stroke-width="3"/>`);
        if (t.whole === 'plane') return wrap(64, `<circle cx="32" cy="32" r="24" ${soft}/><path d="M25 3 L36 8 L26 14 M39 61 L28 56 L38 50" ${line} stroke-width="3"/>`);
        const piece = (k) => {
            if (k === 0) return [22, (x) => dot(x + 11, 32)];
            if (k === 1) return [50, (x) => `<circle cx="${x + 25}" cy="32" r="20" ${line}/>`];
            if (k === 2) return [80, (x) => `<circle cx="${x + 22}" cy="32" r="17" ${line}/><circle cx="${x + 57}" cy="32" r="17" ${line}/>` + dot(x + 39.5, 32)];
            const n = Math.min(k, 12);
            return [64, (x) => Array.from({ length: n }, (_, i) => `<ellipse cx="${x + 32}" cy="17" rx="${Math.max(3, 24 / n + 1).toFixed(1)}" ry="13" transform="rotate(${360 * i / n} ${x + 32} 32)" ${line} stroke-width="2.5"/>`).join('') + dot(x + 32, 32)];
        };
        if (t.whole) return wrap(22, piece(0)[1](0));
        let x = 0, s = '';
        for (const k of t.pieces.slice(0, 6)) { const [w, f] = piece(k); s += f(x); x += w + 6; }
        if (t.pieces.length > 6) { s += [0, 9, 18].map((d) => `<circle cx="${x + 4 + d}" cy="32" r="2.5" fill="#143a4a"/>`).join(''); x += 30; }
        return wrap(Math.max(22, x - 6), s);
    }

    // ---- the examples ----

    const EXAMPLES = [
        ['tree', 'Tree', 'Every edge pairs with a vertex, so a tree shrinks to a point.'],
        ['circle', 'Circle', 'However you draw the arrows, one edge is always left over.'],
        ['disc', 'Disc', 'The arrows sweep in from the boundary until only the centre is left.'],
        ['ring', 'Ring', 'The arrows push the ring onto its inner circle.'],
        ['eight', 'Figure eight', 'Two loops need two critical edges.'],
        ['mobius', 'Möbius band', 'The ends are glued with a twist, and the band still shrinks to a circle.'],
        ['sphere', 'Sphere', 'A tetrahedron cut open. The last face is glued to a point along its whole boundary.'],
        ['torus', 'Torus', 'The same four critical cells as the height function above: one vertex, two edges and one face.'],
        ['plane', 'Projective plane', 'The last face is glued twice round the circle. No field has fewer critical cells, even though the rational Betti numbers are 1, 0, 0.'],
        ['dunce', 'Dunce hat', 'All three sides are glued together. It is contractible, but no edge is free, so every field keeps a critical edge and a critical face.']
    ];
    const LAST = {
        sphere: 'Its whole boundary sits on a contractible piece, so it closes up a sphere.',
        torus: 'It is glued along a b a⁻¹ b⁻¹, which closes up the torus.',
        plane: 'It is glued twice round the circle, which gives the projective plane.',
        dunce: 'It is glued along a a a⁻¹, which is homotopic to once round the circle, so the result is contractible.'
    };
    const BOARDS = [['sheet', 'Flat sheet'], ['sphere', 'Sphere'], ['torus', 'Torus'], ['plane', 'Projective plane']];
    const TOOLS = [
        ['0', 'Critical 0-cell'], ['1', 'Critical 1-cell'], ['2', 'Critical 2-cell'],
        ['01', 'Pair (0-cell, 1-cell)'], ['12', 'Pair (1-cell, 2-cell)']
    ];

    // ---- state ----

    let own = false, kind = 'ring', K, arrows = [], steps = [], shownSteps = 0;
    let tool = '0', hover = null, loop = [], timer = 0, playing = false, note = '';

    const mates = () => { const m = new Set(); arrows.forEach((p) => m.add(p.low).add(p.high)); return m; };
    const cellsUpTo = (n) => new Set(steps.slice(0, n).flat());
    const typeAt = (n) => typeOf(K, cellsUpTo(n), WHOLE[kind] ? kind : null);
    const isCritical = (s) => s.length === 1;

    // What the step does, in words.
    function explain(n) {
        const s = steps[n - 1];
        if (!s) return own ? 'Start with a critical 0-cell. Nothing else can come first.' : '';
        const now = typeAt(n), name = nameOf(now)[0], lower = name === 'Empty' ? name : name[0].toLowerCase() + name.slice(1);
        if (!isCritical(s)) return `A regular pair. The homotopy type does not change: ${lower}.`;
        const dim = K.cells.get(s[0]).dim, before = typeAt(n - 1);
        if (dim === 0) return n === 1 ? 'A critical 0-cell. We start with a point.' : 'A critical 0-cell. It adds a separate point.';
        if (dim === 1) return before.pieces.length > now.pieces?.length ? 'A critical 1-cell. It joins two pieces.' : 'A critical 1-cell. It adds a loop.';
        if (now.whole) {
            const lone = steps.filter((x) => isCritical(x)).length === { sphere: 2, torus: 4, plane: 3, dunce: 3 }[kind];
            return 'A critical 2-cell. ' + (lone ? LAST[kind] : `It completes the space: ${lower}.`);
        }
        return 'A critical 2-cell. It fills in a loop.';
    }

    // ---- drawing ----

    const NS = 'http://www.w3.org/2000/svg', n1 = (x) => x.toFixed(1);
    const make = (tag, attributes, text) => {
        const e = document.createElementNS(NS, tag);
        Object.entries(attributes).forEach(([k, v]) => e.setAttribute(k, v));
        if (text) e.textContent = text;
        return e;
    };

    function arrow([a, b], state) {
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d, [x, y] = b;
        const g = make('g', { class: 'arrow ' + state });
        g.append(
            make('path', { d: `M${n1(a[0])} ${n1(a[1])} L${n1(x - 10 * ux)} ${n1(y - 10 * uy)}` }),
            make('path', { class: 'tip', d: `M${n1(x)} ${n1(y)} L${n1(x - 16 * ux - 7.5 * uy)} ${n1(y - 16 * uy + 7.5 * ux)} L${n1(x - 16 * ux + 7.5 * uy)} ${n1(y - 16 * uy - 7.5 * ux)} Z` })
        );
        return g;
    }

    function shape(cell, state) {
        return cell.drawn.map((d) => {
            const p = d.map((i) => K.points[i].map(n1));
            if (cell.dim === 2) return make('polygon', { class: state, points: p.join(' ') });
            if (cell.dim === 1) return make('line', { class: state, x1: p[0][0], y1: p[0][1], x2: p[1][0], y2: p[1][1] });
            return make('circle', { class: state, cx: p[0][0], cy: p[0][1], r: state.includes('critical') ? 12 : 7.5 });
        });
    }

    const centre = (cell) => cell.drawn.map((d) => [0, 1].map((k) => d.reduce((t, i) => t + K.points[i][k], 0) / d.length));

    // In the workshop: everything the chosen tool could add now.
    function options(which = tool) {
        const there = cellsUpTo(steps.length), has = (id) => there.has(id), list = [];
        if (which.length === 1) {
            for (const c of K.cells.values()) if (c.dim === +which && !has(c.id) && c.faces.every(has)) list.push({ add: [c.id], spots: centre(c), cell: c });
        } else {
            for (const p of K.places) {
                const low = K.cells.get(p.low), high = K.cells.get(p.high);
                if (low.dim !== +which[0] || has(p.low) || has(p.high)) continue;
                if (low.faces.every(has) && high.faces.every((f) => f === p.low || has(f))) list.push({ add: [p.low, p.high], spots: p.drawn.map(([a, b]) => between(a, b, 0.5)), place: p });
            }
        }
        return list;
    }

    function draw() {
        const paired = mates(), there = cellsUpTo(shownSteps), done = own || shownSteps === steps.length, parts = [];
        for (const dim of [2, 1, 0]) for (const c of K.cells.values()) {
            if (c.dim === dim) parts.push(...shape(c, (there.has(c.id) ? (paired.has(c.id) ? 'regular' : 'critical') : 'away')));
        }
        if (own) for (const o of options()) if (o.cell) parts.push(...shape(o.cell, 'critical can' + (hover === key(o) ? ' over' : '')));
        for (const p of arrows) {
            if (!there.has(p.high)) continue;
            p.drawn.forEach((d) => parts.push(arrow(d, loop.includes(p) ? 'closed' : hover === p ? 'can' : '')));
        }
        if (own) for (const o of options()) if (o.place) o.place.drawn.forEach((d) => parts.push(arrow(d, 'can' + (hover === key(o) ? ' over' : ''))));
        for (const p of loop) if (!arrows.includes(p)) p.drawn.forEach((d) => parts.push(arrow(d, 'closed')));
        if (!own && done && hover && !arrows.includes(hover)) hover.drawn.forEach((d) => parts.push(arrow(d, 'can')));
        const copies = new Map();
        K.of.forEach((n) => copies.set(n, (copies.get(n) || 0) + 1));
        K.points.forEach(([x, y], i) => {
            if (copies.get(K.of[i]) < 2) return;
            const d = Math.hypot(x - 280, y - 270);
            parts.push(make('text', { x: n1(x + 25 * (x - 280) / d), y: n1(y + 25 * (y - 270) / d + 6) }, String(K.of[i])));
        });
        svg.classList.toggle('looping', loop.length > 0);
        svg.replaceChildren(...parts);
    }
    const key = (o) => o.add.join();

    // ---- the words and numbers beside the picture ----

    function report() {
        const now = typeAt(shownSteps), [name, symbol] = nameOf(now), count = [0, 0, 0];
        steps.slice(0, shownSteps).filter(isCritical).forEach((s) => count[K.cells.get(s[0]).dim]++);
        box.querySelectorAll('.counts b').forEach((b, k) => { b.textContent = count[k]; });
        $('.now').innerHTML = `${icon(now)}<span><strong>${name}</strong>${symbol}</span>`;

        const finished = !own && shownSteps === steps.length, ideal = arrows.length === K.most;
        $('.verdict').textContent = note || (finished
            ? (ideal ? EXAMPLES.find(([k]) => k === kind)[2] : arrows.length ? 'This field works, but it has more critical cells than it needs.' : 'With no arrows, every cell is critical.')
            : explain(shownSteps));

        // How the homotopy type changes: one card for each critical cell.
        const turns = steps.map((s, k) => [s, k + 1]).filter(([s]) => isCritical(s)), strip = $('.strip');
        const reached = turns.filter(([, n]) => n <= shownSteps).length;
        strip.replaceChildren(...(turns.length > 9 ? [] : turns).map(([s, n], k) => {
            const li = document.createElement('li'), t = typeAt(n), card = document.createElement(own ? 'div' : 'button');
            card.innerHTML = `<small>critical ${K.cells.get(s[0]).dim}-cell</small>${icon(t)}<span>${nameOf(t)[0]}</span>`;
            card.className = 'card' + (k === reached - 1 ? ' here' : k >= reached ? ' later' : '');
            if (!own) {
                card.type = 'button';
                card.addEventListener('click', () => { stop(); shownSteps = turns[k + 1] ? turns[k + 1][1] - 1 : steps.length; note = explain(n); refresh(); });
            }
            li.append(card);
            return li;
        }));
        $('.many').textContent = turns.length > 9 ? `${turns.length} critical cells, so the homotopy type changes ${turns.length} times. Draw more arrows to need fewer.`
            : turns.length ? '' : 'Your changes will appear here.';

        if (own) {
            box.querySelectorAll('.tools button').forEach((b) => {
                b.setAttribute('aria-pressed', b.dataset.tool === tool);
                b.disabled = !options(b.dataset.tool).length;
            });
            $('.undo').disabled = $('.again').disabled = !steps.length;
        }
        $('.play').textContent = playing ? 'Pause' : 'Play';
    }
    function refresh() { report(); draw(); }

    // ---- playing an example ----

    function stop() { clearTimeout(timer); playing = false; loop = []; note = ''; }
    function forward() {
        if (shownSteps >= steps.length) shownSteps = 0;
        shownSteps++;
        note = explain(shownSteps);
        hover = null;
        refresh();
    }
    function run() {
        forward();
        const pause = isCritical(steps[shownSteps - 1]) ? 2100 : 620;
        timer = setTimeout(shownSteps < steps.length ? run : () => { stop(); refresh(); }, shownSteps < steps.length ? pause : 3200);
    }

    function setArrows(list) {
        stop();
        arrows = list;
        steps = order(K, arrows);
        shownSteps = steps.length;
        hover = null;
        refresh();
    }

    function open(k) { // one of the ten examples
        own = false;
        kind = k;
        K = complex(SHAPES[k]());
        K.most = best(K).length;
        layout();
        setArrows(best(K));
    }

    function workshop(k) { // an empty board to build on
        own = true;
        kind = k;
        K = complex(SHAPES[k]());
        stop();
        arrows = []; steps = []; shownSteps = 0; tool = '0'; hover = null;
        layout();
        refresh();
    }

    function layout() {
        const at = EXAMPLES.findIndex(([k]) => k === kind);
        box.classList.toggle('own', own);
        box.querySelectorAll('.pick [data-example]').forEach((b) => b.setAttribute('aria-pressed', !own && b.dataset.example === kind));
        $('.pick .make').setAttribute('aria-pressed', own);
        box.querySelectorAll('.boards button').forEach((b) => b.setAttribute('aria-pressed', own && b.dataset.board === kind));
        $('.title').textContent = own ? 'Build your own' : `${at + 1}. ${EXAMPLES[at][1]}`;
        $('.glue').hidden = new Set(K.of).size === K.of.length;
        svg.setAttribute('aria-label', own ? 'A board on which you can add cells' : `${EXAMPLES[at][1]}, drawn as a cell complex with arrows that pair its cells. Critical cells are red.`);
    }

    // ---- pointing and clicking ----

    function nearest(e) {
        const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * 560 / r.width, y = (e.clientY - r.top) * 540 / r.height;
        let found = null, least = own ? 70 : 44;
        const test = (spot, what, bonus = 0) => { const d = Math.hypot(spot[0] - x, spot[1] - y) - bonus; if (d < least) { least = d; found = what; } };
        if (own) options().forEach((o) => o.spots.forEach((s) => test(s, o)));
        else {
            const used = mates();
            for (const p of K.places) {
                const mine = arrows.includes(p);
                if (mine || !(used.has(p.low) || used.has(p.high))) p.drawn.forEach(([a, b]) => test(between(a, b, 0.5), p, mine ? 6 : 0));
            }
        }
        return found;
    }

    svg.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || loop.length || (!own && shownSteps < steps.length)) return;
        const o = nearest(e), h = own ? (o ? key(o) : null) : o;
        svg.style.cursor = o ? 'pointer' : '';
        if (h !== hover) { hover = h; draw(); }
    });
    svg.addEventListener('pointerleave', () => { if (hover) { hover = null; draw(); } });
    svg.addEventListener('click', (e) => {
        if (own) {
            const o = nearest(e);
            if (!o) return;
            steps.push(o.add);
            if (o.place) arrows.push(o.place);
            shownSteps = steps.length;
            hover = null;
            note = explain(shownSteps);
            if (!options().length) { const other = TOOLS.find(([t]) => options(t).length); if (other) tool = other[0]; else note += ' The board is full.'; }
            refresh();
            return;
        }
        if (playing || loop.length || shownSteps < steps.length) { stop(); shownSteps = steps.length; refresh(); return; }
        const p = nearest(e);
        if (!p) return;
        if (arrows.includes(p)) return setArrows(arrows.filter((q) => q !== p));
        loop = closes(K, arrows, p) || [];
        if (!loop.length) return setArrows([...arrows, p]);
        hover = null;
        note = 'These arrows close up, so this is not a gradient field.';
        refresh();
        timer = setTimeout(() => { stop(); refresh(); }, 2200);
    });

    // ---- the controls ----

    const button = (text, data, act) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        Object.assign(b.dataset, data);
        b.addEventListener('click', act);
        return b;
    };
    EXAMPLES.forEach(([k, name], i) => {
        const b = button(i + 1, { example: k }, () => open(k));
        b.setAttribute('aria-label', `Example ${i + 1}: ${name}`);
        b.title = name;
        $('.pick').insertBefore(b, $('.pick .make'));
    });
    BOARDS.forEach(([k, name]) => $('.boards').append(button(name, { board: k }, () => workshop(k))));
    TOOLS.forEach(([t, name]) => $('.tools').append(button(name, { tool: t }, () => { tool = t; hover = null; refresh(); })));

    $('.pick .make').addEventListener('click', () => workshop('sheet'));
    $('.play').addEventListener('click', () => { if (playing) { clearTimeout(timer); playing = false; refresh(); } else { playing = true; loop = []; run(); } });
    $('.step').addEventListener('click', () => { stop(); forward(); });
    $('.clear').addEventListener('click', () => setArrows([]));
    $('.fill').addEventListener('click', () => setArrows(best(K)));
    $('.undo').addEventListener('click', () => {
        const s = steps.pop();
        if (s.length === 2) arrows.pop();
        shownSteps = steps.length;
        note = '';
        if (!options().length) tool = TOOLS.find(([t]) => options(t).length)[0];
        refresh();
    });
    $('.again').addEventListener('click', () => workshop(kind));

    open('ring');
})();
