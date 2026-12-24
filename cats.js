// Two cats on a graph. Choose a vertex and the nearest cat walks there without meeting the other.
(() => {
    const box = document.querySelector('.graph');
    if (!box) return;

    // Positions on a 1200 by 520 board; the board stretches to fit the screen.
    const V = [[90, 110], [430, 60], [800, 80], [1110, 210], [880, 430], [510, 470], [140, 390], [560, 240]];
    const E = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [0, 7], [1, 7], [5, 7], [4, 7], [2, 7], [6, 7], [2, 4]];
    const START = 12; // the last two edges can be added by the visitor

    const lines = [...box.querySelectorAll('.edges line')];
    const board = box.querySelector('svg.cats');
    const groups = [...board.querySelectorAll('.cat')];
    const count = box.querySelector('.count');
    const more = box.querySelector('.more');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const cats = [{ at: 0, x: V[0][0], y: V[0][1], dir: 1 }, { at: 4, x: V[4][0], y: V[4][1], dir: -1 }];
    let added = 0, walking = false, next = null;

    const edges = () => E.slice(0, START + added);

    // Shortest walk that avoids the vertex where the other cat is sitting.
    function route(from, to, blocked) {
        const before = { [from]: from }, queue = [from];
        while (queue.length) {
            const u = queue.shift();
            if (u === to) {
                const path = [u];
                while (before[path[0]] !== path[0]) path.unshift(before[path[0]]);
                return path;
            }
            for (const [a, b] of edges()) {
                const w = a === u ? b : b === u ? a : -1;
                if (w >= 0 && w !== blocked && before[w] === undefined) { before[w] = u; queue.push(w); }
            }
        }
        return null;
    }

    function draw(i, step = 0) {
        const c = cats[i], g = groups[i], s = step * 7;
        const w = board.clientWidth, h = board.clientHeight, size = w > 700 ? 1.3 : 0.95;
        g.setAttribute('transform', `translate(${(c.x / 1200 * w).toFixed(1)} ${(c.y / 520 * h - 8).toFixed(1)}) scale(${size * c.dir} ${size})`);
        g.querySelector('.back').setAttribute('d', `M-14 -13 L${(-14 - s).toFixed(1)} -3 M12 -13 L${(12 - s).toFixed(1)} -3`);
        g.querySelector('.front').setAttribute('d', `M-22 -13 L${(-22 + s).toFixed(1)} -3 M19 -13 L${(19 + s).toFixed(1)} -3`);
    }

    function walk(i, path) {
        const c = cats[i], points = path.map((k) => V[k]);
        const arrive = () => {
            c.at = path[path.length - 1];
            [c.x, c.y] = V[c.at];
            walking = false;
            draw(i);
            if (next !== null) { const target = next; next = null; call(target); }
        };
        if (still.matches) return arrive();

        const legs = points.slice(1).map((p, k) => Math.hypot(p[0] - points[k][0], p[1] - points[k][1]));
        const total = legs.reduce((a, b) => a + b, 0);
        const began = performance.now();
        walking = true;
        requestAnimationFrame(function tick(now) {
            const gone = Math.max(0, now - began) * 0.34;
            if (gone >= total) return arrive();
            let left = gone, k = 0;
            while (left > legs[k]) left -= legs[k++];
            const [a, b] = [points[k], points[k + 1]], f = left / legs[k];
            c.x = a[0] + (b[0] - a[0]) * f;
            c.y = a[1] + (b[1] - a[1]) * f;
            c.dir = b[0] >= a[0] ? 1 : -1;
            draw(i, Math.sin(gone / 11));
            requestAnimationFrame(tick);
        });
    }

    function call(target) {
        if (walking) { next = target; return; }
        if (cats.some((c) => c.at === target)) return;
        const best = [0, 1]
            .map((i) => ({ i, path: route(cats[i].at, target, cats[1 - i].at) }))
            .filter((o) => o.path)
            .sort((a, b) => a.path.length - b.path.length)[0];
        if (best) walk(best.i, best.path);
    }

    box.querySelectorAll('.stage button').forEach((b, k) => b.addEventListener('click', () => call(k)));

    more.addEventListener('click', () => {
        if (walking) return;
        added = (added + 1) % 3;
        lines.forEach((line, k) => { line.style.display = k < START + added ? '' : 'none'; });
        const e = START + added;
        count.textContent = `This graph has ${V.length} vertices and ${e} edges, so its first Betti number is ${e - V.length + 1}.`;
        more.textContent = added < 2 ? 'Add an edge' : 'Remove the added edges';
    });

    const redraw = () => {
        board.setAttribute('viewBox', `0 0 ${board.clientWidth} ${board.clientHeight}`);
        cats.forEach((c, i) => draw(i));
    };
    addEventListener('resize', redraw);
    redraw();
})();
