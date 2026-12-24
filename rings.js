// Borromean rings: no two are linked, so taking any one away lets the other two slide apart.
(() => {
    const box = document.querySelector('.rings');
    if (!box) return;

    const NAMES = ['mathematics', 'music', 'cats'];
    const SLIDE = {
        cats: { mathematics: [150, -16], music: [-86, 46] },
        music: { mathematics: [-152, -16], cats: [86, 46] },
        mathematics: { music: [-98, -40], cats: [98, -40] }
    };
    const caption = box.querySelector('.caption');
    const intro = caption.textContent;
    const over = [...box.querySelectorAll('.over')];
    const woven = over.map((p) => p.getAttribute('d'));
    // With music gone, the cats ring lies wholly on top of the mathematics ring.
    const whole = 'M 588 349 A 150 150 0 1 1 288 349 A 150 150 0 1 1 588 349';
    const buttons = [...box.querySelectorAll('button')];
    let out = null;

    function draw() {
        box.querySelectorAll('g[data-ring]').forEach((g) => {
            const [x, y] = (out && SLIDE[out][g.dataset.ring]) || [0, 0];
            g.style.transform = `translate(${x}px, ${y}px)`;
            g.style.opacity = g.dataset.ring === out ? 0 : 1;
        });
        over.forEach((p, i) => p.setAttribute('d', out === 'music' ? whole : woven[i]));
        buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.ring === out));
        const rest = NAMES.filter((n) => n !== out);
        caption.textContent = out ? `Without ${out}, ${rest[0]} and ${rest[1]} come apart. Press again to bring it back.` : intro;
    }

    buttons.forEach((b) => b.addEventListener('click', () => {
        out = out === b.dataset.ring ? null : b.dataset.ring;
        draw();
    }));
})();
