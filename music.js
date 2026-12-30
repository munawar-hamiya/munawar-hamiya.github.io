// Mathematics of music: the interactive pictures of the article, in order.
// Notes are numbered from C = 0 to B = 11. Keys use MIDI numbers, so C4 is 60.
(() => {
    const page = document.querySelector('.music');
    if (!page) return;

    const $ = (selector, root = page) => root.querySelector(selector);
    const $$ = (selector, root = page) => [...root.querySelectorAll(selector)];
    const mod = (a, n = 12) => ((a % n) + n) % n;
    const NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
    const keyName = (midi) => NAMES[mod(midi)] + (Math.floor(midi / 12) - 1);
    const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);
    const still = matchMedia('(prefers-reduced-motion: reduce)');

    function make(tag, attributes = {}, parent) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const name in attributes) node.setAttribute(name, attributes[name]);
        parent?.append(node);
        return node;
    }


    // ---- sound: nothing plays until someone presses something

    let audio, out;

    function tone(frequency, partials, length, volume) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!audio) {
            audio = new Audio();
            out = audio.createDynamicsCompressor();
            out.connect(audio.destination);
        }
        audio.resume();
        const at = audio.currentTime + 0.01, gain = audio.createGain();
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        gain.connect(out);
        partials.forEach((amount, i) => {
            const wave = audio.createOscillator(), level = audio.createGain();
            wave.frequency.value = frequency * (i + 1);
            level.gain.value = amount;
            wave.connect(level).connect(gain);
            wave.start(at);
            wave.stop(at + length + 0.02);
        });
    }

    const piano = (frequency, length = 1.3) => tone(frequency, [1, 0.45, 0.2, 0.1], length, 0.2);
    const pure = (frequency, length = 1.7) => tone(frequency, [1], length, 0.22);


    // ---- playing several things in a row, with a button that turns into Stop

    let timer = 0, running = null;

    function stop() {
        clearTimeout(timer);
        if (running) running.button.innerHTML = running.label;
        running = null;
    }

    // Calls step(0), step(1), … and waits wait(i) milliseconds after each.
    function sequence(button, count, wait, step) {
        const again = running?.button === button;
        stop();
        if (again) return;
        running = { button, label: button.innerHTML };
        button.textContent = 'Stop';
        const next = (i) => {
            if (i === count) return stop();
            step(i);
            timer = setTimeout(next, wait(i), i + 1);
        };
        next(0);
    }


    // ---- a keyboard: a row of keys that can be lit, flashed and pressed

    const black = (m) => [1, 3, 6, 8, 10].includes(mod(m));

    function flash(node, time = 380) {
        if (!node) return;
        node.classList.add('on');
        clearTimeout(node.off);
        node.off = setTimeout(() => node.classList.remove('on'), time);
    }

    function keyboard(board, from, to, heard = () => {}) {
        const keys = new Map();

        function press(m, length) {
            piano(hertz(m), length);
            flash(keys.get(m));
            heard(mod(m));
        }

        function range(low, high) {
            keys.clear();
            board.replaceChildren();
            let whites = 0;
            for (let m = low; m <= high; m++) whites += !black(m);
            board.style.setProperty('--whites', whites);
            for (let m = low, before = 0; m <= high; m++) {
                const key = document.createElement('button');
                key.type = 'button';
                key.className = black(m) ? 'black' : 'white';
                key.setAttribute('aria-label', keyName(m));
                key.append(document.createElement('span'));
                if (black(m)) key.style.left = `${100 * before / whites}%`; else before++;
                key.addEventListener('click', () => { stop(); press(m); });
                keys.set(m, key);
                board.append(key);
            }
        }

        // labels maps each lit key to the text written on it
        function light(labels) {
            for (const [m, key] of keys) {
                key.classList.toggle('lit', labels.has(m));
                key.firstChild.textContent = labels.get(m) || '';
            }
        }

        range(from, to);
        return { keys, range, light, press };
    }


    // ---- 1. the plucked string: the exact solution of the wave equation, up to 60 terms

    (() => {
        const lab = $('#lab-string'), svg = $('svg', lab), slider = $('input', lab), TERMS = 60;
        make('line', { x1: 20, y1: 110, x2: 780, y2: 110, class: 'rest' }, svg);
        const path = make('path', { class: 'string' }, svg);
        for (const cx of [20, 780]) make('circle', { cx, cy: 110, r: 7, class: 'end' }, svg);
        const hand = make('circle', { r: 11, class: 'hand' }, svg);

        const bars = $('.bars', lab);
        const columns = Array.from({ length: 10 }, (_, i) => {
            make('text', { x: 26 + 38.5 * i, y: 184 }, bars).textContent = i + 1;
            return make('rect', { x: 13 + 38.5 * i, width: 26 }, bars);
        });

        let at = 1 / 2, name = [1, 2], a = [], frame = 0;
        const gcd = (x, y) => (y ? gcd(y, x % y) : x);

        function draw(turn) {
            let d = '';
            const waves = a.map((an, i) => an * Math.cos(2 * Math.PI * (i + 1) * turn));
            for (let k = 0; k <= 190; k++) {
                let u = 0;
                for (let n = 1; n <= TERMS; n++) u += waves[n - 1] * Math.sin(n * Math.PI * k / 190);
                d += `${k ? 'L' : 'M'}${20 + 4 * k} ${(110 - 84 * u).toFixed(1)}`;
            }
            path.setAttribute('d', d);
        }

        // plucks at the fraction p = top/bottom of the length
        function place(top, bottom) {
            const g = gcd(top, bottom);
            name = [top / g, bottom / g];
            at = top / bottom;
            a = Array.from({ length: TERMS }, (_, i) => 2 * Math.sin((i + 1) * Math.PI * at) / (Math.PI ** 2 * (i + 1) ** 2 * at * (1 - at)));
            cancelAnimationFrame(frame);
            draw(0);
            hand.setAttribute('cx', 20 + 760 * at);
            hand.setAttribute('cy', 26);
            hand.style.opacity = 1;
            slider.value = 100 * at;
            const most = Math.abs(a[0]);
            columns.forEach((bar, i) => {
                const height = 150 * Math.abs(a[i]) / most;
                bar.setAttribute('y', 162 - height);
                bar.setAttribute('height', height);
            });
            const q = name[1], where = q <= 20 ? `${name[0]}/${q}` : at.toFixed(2);
            $('.verdict', lab).textContent = `Plucked at ${where} of the length. ` + (q === 2 ? 'All the even harmonics are missing.'
                : q <= 10 ? `The harmonics ${q}, ${2 * q}, ${3 * q}, … are missing.`
                    : at < 0.12 || at > 0.88 ? 'Near the end the high harmonics are strong, so the sound is bright.' : 'All of the first ten harmonics are present.');
            $$('.places button', lab).forEach((b) => b.setAttribute('aria-pressed', name[0] === 1 && +b.dataset.at === q));
        }

        function pluck() {
            stop();
            // the bridge feels the slope of the string, so the n-th harmonic sounds with strength n times a_n
            const loud = a.slice(0, 20).map((an, i) => (i + 1) * an), sum = loud.reduce((s, x) => s + Math.abs(x), 0);
            tone(hertz(60), loud.map((x) => 1.6 * x / sum), 2.4, 0.22);
            cancelAnimationFrame(frame);
            if (still.matches) return;
            hand.style.opacity = 0;
            const start = performance.now();
            const tick = (now) => {
                const t = Math.min(1, (now - start) / 4000);
                draw(t < 1 ? 4 * t : 0);
                if (t < 1) frame = requestAnimationFrame(tick); else hand.style.opacity = 1;
            };
            frame = requestAnimationFrame(tick);
        }

        slider.addEventListener('input', () => place(Math.round(slider.value), 100));
        slider.addEventListener('change', pluck);
        $$('.places button', lab).forEach((b) => b.addEventListener('click', () => { place(1, +b.dataset.at); pluck(); }));
        $('.pluck', lab).addEventListener('click', pluck);
        place(1, 2);
    })();


    // ---- 2. harmonics of C4

    (() => {
        const BASE = hertz(60);
        const part = $('#lab-harmonics'), keys = keyboard($('.keyboard', part), 60, 96), list = $('.strings', part);
        const ABOVE = {
            2: 'an octave', 3: 'a perfect fifth', 4: 'a perfect fourth', 5: 'a major third', 6: 'a minor third',
        };
        const near = (n) => 60 + Math.round(12 * Math.log2(n));
        let chosen = 3, frame = 0;

        const rows = Array.from({ length: 8 }, (_, i) => {
            const n = i + 1, row = document.createElement('button');
            row.type = 'button';
            row.innerHTML = `<b>${n}</b>`;
            row.setAttribute('aria-label', `Harmonic ${n}`);
            const svg = make('svg', { viewBox: '0 0 400 48', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, row);
            const other = make('path', { class: 'other', d: shape(n, -1) }, svg);
            const string = make('path', { class: 'string', d: shape(n, 1) }, svg);
            const name = document.createElement('span');
            name.textContent = keyName(near(n));
            row.append(name);
            row.addEventListener('click', () => { stop(); choose(n, true); });
            list.append(row);
            return { row, string, other };
        });

        function shape(n, height) {
            let d = '';
            for (let x = 0; x <= 400; x += 4) d += `${x ? 'L' : 'M'}${x} ${(24 - 20 * height * Math.sin(n * Math.PI * x / 400)).toFixed(1)}`;
            return d;
        }

        function vibrate(n) {
            cancelAnimationFrame(frame);
            rows.forEach(({ string }, i) => string.setAttribute('d', shape(i + 1, 1)));
            if (still.matches) return;
            const start = performance.now(), turns = 3 + n;
            const tick = (now) => {
                const t = Math.min(1, (now - start) / 1600);
                rows[n - 1].string.setAttribute('d', shape(n, Math.cos(2 * Math.PI * turns * t)));
                if (t < 1) frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
        }

        function choose(n, play) {
            chosen = n;
            rows.forEach(({ row }, i) => row.setAttribute('aria-pressed', i + 1 === n));
            const key = near(n), cents = Math.round(1200 * Math.log2(n) - 100 * (key - 60));
            keys.light(new Map([[key, NAMES[mod(key)]]]));
            $('.now', part).innerHTML = `<strong>Harmonic ${n}</strong> ${(n * BASE).toFixed(1)} Hz`;
            const where = cents === 0 ? `This is exactly the key ${keyName(key)}.`
                : `The nearest key is ${keyName(key)}, and the harmonic is ${Math.abs(cents)} cents ${cents > 0 ? 'above' : 'below'} it.`;
            const step = n === 1 ? 'It is the lowest sound of the string.'
                : ABOVE[n] ? `The ratio to harmonic ${n - 1} is ${n}:${n - 1}, ${ABOVE[n]}.`
                    : `The ratio to harmonic ${n - 1} is ${n}:${n - 1}, which lies between a whole tone and a minor third.`;
            $('.verdict', part).textContent = `${step} ${where}`;
            if (play) {
                pure(n * BASE);
                flash(keys.keys.get(key), 600);
                vibrate(n);
            }
        }

        $('.string-sound', part).addEventListener('click', () => { stop(); choose(chosen, true); });
        $('.key-sound', part).addEventListener('click', () => { stop(); keys.press(near(chosen), 1.7); });
        $('.all', part).addEventListener('click', (e) => sequence(e.target, 8, () => 900, (i) => choose(i + 1, true)));

        choose(chosen);
    })();


    // ---- 3. the Pythagorean scale: the first n notes F, C, G, … and the steps between them

    (() => {
        const lab = $('#lab-scale'), svg = $('svg', lab), keys = keyboard($('.keyboard', lab), 60, 72), R = 176;
        const LINE = ['F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'];
        const TWO = [2, 3, 5, 7, 12];
        const WORDS = { '9/8': 'tone', '256/243': 'semitone', '32/27': 'minor third', '4/3': 'fourth', '3/2': 'fifth', '2187/2048': 'larger semitone' };
        const COLOURS = ['#143a4a', '#9a2318', '#b9974a'];
        let count = 7;

        // b fifths above C, brought back into the octave: the ratio 3^b / 2^c
        const note = (b) => { const c = Math.floor(b * Math.log2(3)); return { b, name: LINE[b + 1], value: 3 ** b / 2 ** c, key: 60 + mod(7 * b) }; };
        const written = (value, b) => { const three = 3 ** Math.abs(b); return b < 0 ? `${Math.round(value * three)}/${three}` : `${three}/${Math.round(three / value)}`; };
        const at = (turn, r) => [240 + r * Math.sin(2 * Math.PI * turn), 240 - r * Math.cos(2 * Math.PI * turn)];

        const notes = () => Array.from({ length: count }, (_, i) => note(i - 1)).sort((x, y) => x.value - y.value);

        function draw() {
            const all = notes(), kinds = new Map();
            all.forEach((n, i) => {
                const next = all[i + 1] || { ...all[0], value: 2 * all[0].value };
                n.step = written(next.value / n.value, next.b - n.b);
                n.to = next.value;
                const kind = kinds.get(n.step) || { size: next.value / n.value, times: 0 };
                kind.times++;
                kinds.set(n.step, kind);
            });
            const sizes = [...kinds].sort((x, y) => y[1].size - x[1].size);
            const colour = (step) => COLOURS[sizes.findIndex(([s]) => s === step)];

            svg.replaceChildren();
            for (const n of all) {
                const from = Math.log2(n.value), to = Math.log2(n.to), pad = 0.004;
                const [a, b] = [at(from + pad, R), at(to - pad, R)];
                make('path', { class: 'arc', d: `M${a}A${R} ${R} 0 ${to - from > 0.5 ? 1 : 0} 1 ${b}`, stroke: colour(n.step) }, svg);
            }
            for (const n of all) {
                const turn = Math.log2(n.value), [x, y] = at(turn, R + 34), [u, v] = at(turn, R - 40);
                const [cx, cy] = at(turn, R);
                make('circle', { cx, cy, r: 11, class: 'dot' }, svg);
                make('text', { x, y: y + 7, class: 'big' }, svg).textContent = n.name;
                if (count <= 7) make('text', { x: u, y: v + 6, class: 'small' }, svg).textContent = n.value === 1 ? '1' : written(n.value, n.b);
            }
            keys.light(new Map(all.map((n) => [n.key, n.name])));

            $('.now', lab).innerHTML = `<strong>${count} notes</strong> ${all.map((n) => n.name).join(' ')}`;
            $('.steps', lab).innerHTML = sizes.map(([step, { size, times }], i) =>
                `<li style="--colour: ${COLOURS[i]}"><b>${step}</b> ${Math.round(1200 * Math.log2(size))} cents, ${times === 1 ? 'once' : times + ' times'}${WORDS[step] ? ` (${WORDS[step]})` : ''}</li>`).join('');
            $('.verdict', lab).textContent = { 5: 'Two sizes. This is a pentatonic scale.', 7: 'Two sizes. This is the C major scale.', 12: 'Two sizes. This is the chromatic scale.' }[count]
                || (sizes.length === 2 ? 'Two sizes.' : 'Three sizes.');
            $('.add', lab).textContent = count === 12 ? 'Back to 2 notes' : 'Add a fifth';
            $$('.sizes button', lab).forEach((b) => b.setAttribute('aria-pressed', +b.textContent === count));
        }

        const sound = (n, up = 1) => { piano(hertz(60) * n.value * up); flash(keys.keys.get(up === 1 ? n.key : 72)); };
        for (const n of TWO) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = n;
            b.addEventListener('click', () => { stop(); count = n; draw(); });
            $('.sizes', lab).append(b);
        }
        $('.add', lab).addEventListener('click', () => {
            stop();
            count = count === 12 ? 2 : count + 1;
            draw();
            sound(note(count - 2));
        });
        $('.play', lab).addEventListener('click', (e) => {
            const all = notes();
            sequence(e.target, all.length + 1, () => 340, (i) => (i < all.length ? sound(all[i]) : sound({ value: 1, key: 60 }, 2)));
        });
        draw();
    })();


    // ---- 4. pure fifths around the octave

    (() => {
        const FIFTH = Math.log2(3 / 2), R = 186;
        const part = $('#lab-comma'), svg = $('svg', part);
        const at = (turn, r) => [240 + r * Math.sin(2 * Math.PI * turn), 240 - r * Math.cos(2 * Math.PI * turn)];
        const place = (k) => mod(k * FIFTH, 1);
        let count = 0;

        NAMES.forEach((name, i) => {
            const [x1, y1] = at(i / 12, 0), [x2, y2] = at(i / 12, R), [x, y] = at(i / 12, R + 28);
            make('line', { x1, y1, x2, y2, class: 'spoke' }, svg);
            make('text', { x, y: y + 6 }, svg).textContent = name;
        });
        make('circle', { cx: 240, cy: 240, r: R, class: 'rim' }, svg);
        NAMES.forEach((_, i) => { const [cx, cy] = at(i / 12, R); make('circle', { cx, cy, r: 9, class: 'equal' }, svg); });
        const drawing = make('g', {}, svg);

        function draw(play) {
            drawing.replaceChildren();
            drawing.classList.toggle('many', count > 12);
            const turn = place(count), miss = 1200 * (turn > 0.5 ? turn - 1 : turn);
            if ([5, 12, 41, 53].includes(count)) {
                const [a, b] = [at(0, R), at(turn, R)];
                make('path', { class: 'gap', d: `M240 240L${a}A${R} ${R} 0 0 ${miss > 0 ? 1 : 0} ${b}Z` }, drawing);
            }
            for (let k = 1; k <= count; k++) {
                const [x1, y1] = at(place(k - 1), R), [x2, y2] = at(place(k), R);
                make('line', { x1, y1, x2, y2, class: k === count ? 'chord last' : 'chord' }, drawing);
            }
            for (let k = 0; k <= count; k++) {
                const [cx, cy] = at(place(k), R);
                make('circle', { cx, cy, r: k === count ? 8 : count > 12 ? 4 : 6, class: 'dot' }, drawing);
            }

            $('.now', part).innerHTML = `<strong>${count} ${count === 1 ? 'fifth' : 'fifths'}</strong>`;
            $('.verdict', part).textContent = count === 0 ? 'We start at C.'
                : `We are ${Math.abs(miss).toFixed(1)} cents ${miss > 0 ? 'past' : 'short of'} C.`
                    + (count === 12 ? ' This gap is the Pythagorean comma.' : '');
            $('.add', part).disabled = count === 53;
            $('.gap-sound', part).disabled = count === 0;
            $$('.stops button', part).forEach((b) => b.setAttribute('aria-pressed', +b.textContent === count));
            if (play) piano(hertz(60) * 2 ** turn);
        }

        $('.add', part).addEventListener('click', () => { stop(); count++; draw(true); });
        $('.go', part).addEventListener('click', (e) => sequence(e.target, 13, () => 650, (i) => { count = i; draw(true); }));
        $('.again', part).addEventListener('click', () => { stop(); count = 0; draw(); });
        $('.gap-sound', part).addEventListener('click', () => {
            stop();
            const turn = place(count);
            piano(hertz(60), 3);
            piano(hertz(60) * 2 ** (turn > 0.5 ? turn - 1 : turn), 3);
        });
        $$('.stops button', part).forEach((b) => b.addEventListener('click', () => { stop(); count = +b.textContent; draw(true); }));

        count = 12;
        draw();
    })();


    // ---- 5. where to put the comma

    (() => {
        const lab = $('#lab-tuning'), svg = $('svg', lab), R = 178;
        const PURE = 1200 * Math.log2(3 / 2), THIRD = 1200 * Math.log2(5 / 4), COMMA = 12 * PURE - 8400;
        const NOTE = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'E♭', 'B♭', 'F'];       // in the order of fifths
        // which of the twelve fifths C–G, G–D, … are narrowed, and by how much of the comma
        const TUNINGS = {
            wolf: { narrow: { 8: 1 }, text: 'Pythagorean tuning. Eleven fifths are pure, and G♯ to E♭ takes the whole comma. It howls, so it is called the wolf.' },
            four: { narrow: { 0: 1 / 4, 1: 1 / 4, 2: 1 / 4, 5: 1 / 4 }, text: 'A tuning described by Andreas Werckmeister in 1691. Four fifths take a quarter of the comma each. Every key can be used, and each has its own colour.' },
            equal: { narrow: Object.fromEntries(NOTE.map((_, i) => [i, 1 / 12])), text: 'Equal temperament. Every fifth takes a twelfth of the comma, about 2 cents, and all keys sound the same.' },
        };
        let tuning = 'wolf', root = 0;

        const size = (i) => PURE - COMMA * (TUNINGS[tuning].narrow[mod(i)] || 0);
        const height = (i) => { let sum = 0; for (let k = 0; k < mod(i); k++) sum += size(k); return mod(sum, 1200); };
        const up = (from, steps) => mod(height(from + steps) - height(from), 1200);
        const at = (place, r) => [240 + r * Math.sin(Math.PI * place / 6), 240 - r * Math.cos(Math.PI * place / 6)];

        const arcs = NOTE.map((_, i) => make('path', { class: 'arc', d: `M${at(i + 0.02, R)}A${R} ${R} 0 0 1 ${at(i + 0.98, R)}` }, svg));
        const labels = NOTE.map((_, i) => { const [x, y] = at(i + 0.5, R - 40); return make('text', { x, y: y + 6 }, svg); });
        const nodes = NOTE.map((name, i) => {
            const g = make('g', { class: 'note', transform: `translate(${at(i, R)})`, tabindex: 0, role: 'button', 'aria-label': `Major chord on ${name}` }, svg);
            make('circle', { r: 25 }, g);
            make('text', { y: 7 }, g).textContent = name;
            const pick = () => { stop(); root = i; draw(); chord(); };
            g.addEventListener('click', pick);
            g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
            return g;
        });

        function draw() {
            NOTE.forEach((_, i) => {
                const loss = PURE - size(i);
                arcs[i].setAttribute('class', `arc ${loss < 0.01 ? 'pure' : loss > 20 ? 'wolf' : loss > 3 ? 'narrow' : 'slight'}`);
                labels[i].textContent = Math.round(size(i));
                nodes[i].classList.toggle('in', i === root || i === mod(root + 1) || i === mod(root + 4));
                nodes[i].classList.toggle('first', i === root);
            });
            $('.verdict', lab).textContent = TUNINGS[tuning].text;
            $('.now', lab).innerHTML = `<strong>Major chord on ${NOTE[root]}</strong>`;
            const off = (value, pure) => { const d = value - pure; return Math.abs(d) < 0.05 ? 'pure' : `${Math.abs(d).toFixed(1)} cents ${d > 0 ? 'wider' : 'narrower'} than pure`; };
            const fifth = up(root, 1), third = up(root, 4);
            $('.sizes-list', lab).innerHTML = `<li>Fifth ${NOTE[root]} to ${NOTE[mod(root + 1)]}: <b>${fifth.toFixed(1)}</b>, ${off(fifth, PURE)}</li>`
                + `<li>Third ${NOTE[root]} to ${NOTE[mod(root + 4)]}: <b>${third.toFixed(1)}</b>, ${off(third, THIRD)}</li>`;
            $$('.tunings button', lab).forEach((b) => b.setAttribute('aria-pressed', b.dataset.tuning === tuning));
        }

        const play = (...cents) => { const base = hertz(60) * 2 ** ((height(root) > 700 ? height(root) - 1200 : height(root)) / 1200); cents.forEach((c) => piano(base * 2 ** (c / 1200), 2.8)); };
        function chord() {
            play(0, up(root, 4), up(root, 1));
            [0, 4, 1].forEach((k) => flash(nodes[mod(root + k)], 700));
        }
        $('.chord-sound', lab).addEventListener('click', () => { stop(); chord(); });
        $('.fifth-sound', lab).addEventListener('click', () => { stop(); play(0, up(root, 1)); [0, 1].forEach((k) => flash(nodes[mod(root + k)], 700)); });
        $('.pure-sound', lab).addEventListener('click', () => { stop(); play(0, THIRD, PURE); });
        $$('.tunings button', lab).forEach((b) => b.addEventListener('click', () => { stop(); tuning = b.dataset.tuning; draw(); }));
        draw();
    })();


    // ---- 6. the circle of fifths and scales

    const circle = (() => {
        const R = 186;
        const part = $('#lab-circle'), svg = $('svg', part);
        const keys = keyboard($('.keyboard', part), 60, 84, (note) => flash(nodes[note]));
        const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

        // Baig-e-Dani, from the pitch, onset and duration maps in the report. The origin is F♯4.
        const PITCH = [0,-3,0,0,0,2,5,5,5,5,7,9,9,10,9,7,5,5,0,0,0,2,5,3,2,0,0,0,5,5,3,2,0,2,5,5,3,2,0,-2,-3,-2,-4,-4,-2,0,0,0,2,-2,-5,-2,-4,-5,-7,-7];
        const ONSET = [0,1,2,3,4.5,5,5.5,7.5,8.5,10,10.5,11,12,13,14,15,16,17,23,24,26,27.75,28.5,29.25,31.5,33,35,36,40,41,42,42.5,43,44,45,46,48,48.5,49,50,51,52,54,58,59,60,61,62.5,63,64,65,67,67.5,68,69,70,72];

        // Each scale is a run of neighbours on the line of fifths … B♭ F C G D …, counted from its first note.
        const RUN = { major: [-1, 5], pentatonic: [0, 4], melody: [-4, 3] };
        let kind = 'major', first = 0, byFifths = true, frame = 0;

        // The name of the note q fifths above C, for example 6 gives F♯ and -2 gives B♭.
        function spell(q) {
            const turns = Math.floor((q + 1) / 7);
            return 'FCGDAEB'[mod(q + 1, 7)] + (turns > 0 ? '♯'.repeat(turns) : '♭'.repeat(-turns));
        }
        const line = (note) => { const q = mod(7 * note); return q > 6 ? q - 12 : q; };

        // The notes of the scale as a map from number to name, in rising order from the first note.
        function scale() {
            if (kind === 'whole tone') return new Map([0, 2, 4, 6, 8, 10].map((i) => [mod(first + i), NAMES[mod(first + i)]]));
            const [a, b] = RUN[kind], notes = [];
            for (let q = line(first) + a; q <= line(first) + b; q++) notes.push([mod(7 * q), spell(q)]);
            return new Map(notes.sort((m, n) => mod(m[0] - first) - mod(n[0] - first)));
        }

        const shape = make('path', { class: 'shape' }, svg);
        const nodes = NAMES.map((name, x) => {
            const g = make('g', { class: 'note', tabindex: 0, role: 'button', 'aria-label': `Start on ${name}` }, svg);
            make('circle', { r: 27 }, g);
            make('text', { y: 7 }, g);
            const pick = () => { stop(); if (kind !== 'melody') { first = x; show(); } keys.press(60 + x); };
            g.addEventListener('click', pick);
            g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
            return g;
        });

        const point = (place) => [240 + R * Math.sin(Math.PI * place / 6), 240 - R * Math.cos(Math.PI * place / 6)];

        // t = 0 is the order of semitones, t = 1 the order of fifths, where the note x sits at the place 7x.
        function arrange(t) {
            nodes.forEach((g, x) => {
                const a = point(x), b = point(7 * x);
                g.setAttribute('transform', `translate(${a[0] + (b[0] - a[0]) * t} ${a[1] + (b[1] - a[1]) * t})`);
            });
            shape.style.opacity = t === 0 || t === 1 ? 1 : 0;
        }

        function outline(notes) {
            const places = [...notes.keys()].map((x) => mod(byFifths ? 7 * x : x)).sort((a, b) => a - b);
            shape.setAttribute('d', `M${places.map((p) => point(p).join(' ')).join('L')}Z`);
        }

        function reorder(on) {
            if (on === byFifths) return;
            byFifths = on;
            show();
            cancelAnimationFrame(frame);
            const from = on ? 0 : 1, start = performance.now();
            if (still.matches) return arrange(1 - from);
            const tick = (now) => {
                const s = Math.min(1, (now - start) / 1100), e = s * s * (3 - 2 * s);
                arrange(on ? e : 1 - e);
                if (s < 1) frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
        }

        const title = () => kind === 'melody' ? 'Baig-e-Dani' : `${kind === 'whole tone' ? NAMES[first] : spell(line(first))} ${kind}`;

        function about() {
            if (kind === 'melody') return 'The melody uses eight different notes, and they are eight neighbours on the circle of fifths. They are the notes of A major and E major together.';
            if (kind === 'whole tone') return 'Whole tones never leave the even numbers or the odd numbers, so there are only two such scales. Each looks the same in both orders.';
            const q = line(first);
            if (kind === 'major') return `Seven neighbours on the circle of fifths, from ${spell(q - 1)} to ${spell(q + 5)}, with ${WORD[Math.abs(q)]} ${q < 0 ? 'flat' : 'sharp'}${Math.abs(q) === 1 ? '' : 's'}.`.replace('no sharps', 'no sharps or flats');
            return `Five neighbours on the circle of fifths, from ${spell(q)} to ${spell(q + 4)}. The seven notes left out are neighbours too, so they form a major scale: ${NAMES[mod(first + 6)]} major.`;
        }

        function show(message) {
            const notes = scale();
            nodes.forEach((g, x) => {
                g.classList.toggle('in', notes.has(x));
                g.classList.toggle('first', x === first);
                g.lastChild.textContent = notes.get(x) || NAMES[x];
            });
            outline(notes);
            const lit = new Map();
            for (const m of keys.keys.keys()) if (notes.has(mod(m))) lit.set(m, notes.get(mod(m)));
            keys.light(lit);
            $('.now', part).innerHTML = `<strong>${title()}</strong> ${[...notes.values()].join(' ')}`;
            $('.verdict', part).textContent = message || about();
            $$('.order button', part).forEach((b, i) => b.setAttribute('aria-pressed', (i === 0) === byFifths));
            $$('.scales button', part).forEach((b) => b.setAttribute('aria-pressed', b.dataset.scale === kind));
            $('.up', part).disabled = $('.down', part).disabled = kind === 'melody';
            if (running?.button !== $('.play', part)) $('.play', part).textContent = kind === 'melody' ? 'Play the melody' : 'Play the scale';
        }

        function move(step) {
            stop();
            const before = scale(), old = title();
            first = mod(first + 7 * step);
            const after = scale();
            const lost = [...before].filter(([x]) => !after.has(x)), won = [...after].filter(([x]) => !before.has(x));
            show(lost.length === 1
                ? `From ${old}, only one note changes: ${lost[0][1]} moves ${mod(won[0][0] - lost[0][0]) === 1 ? 'up' : 'down'} a semitone to ${won[0][1]}.`
                : `From ${old}, all six notes change. This is the other whole tone scale.`);
        }

        function choose(name) {
            stop();
            if (name === 'melody') { first = 6; keys.range(53, 77); }
            else if (kind === 'melody') { first = 0; keys.range(60, 84); }
            kind = name;
            show();
        }

        $$('.order button', part).forEach((b, i) => b.addEventListener('click', () => reorder(i === 0)));
        $$('.scales button', part).forEach((b) => b.addEventListener('click', () => choose(b.dataset.scale)));
        $('.up', part).addEventListener('click', () => move(1));
        $('.down', part).addEventListener('click', () => move(-1));
        $('.play', part).addEventListener('click', (e) => {
            if (kind === 'melody') return sequence(e.target, PITCH.length, (i) => 375 * (ONSET[i + 1] - ONSET[i]), (i) => keys.press(66 + PITCH[i]));
            const steps = [...scale().keys()].map((x) => mod(x - first)).concat(12);
            sequence(e.target, steps.length, () => 360, (i) => keys.press(60 + first + steps[i]));
        });

        arrange(1);
        choose('major');
        return choose;
    })();


    // ---- 7. transpositions, inversions and symmetries

    (() => {
        const lab = $('#lab-groups'), svg = $('svg', lab), R = 178;
        const KINDS = [
            ['Major chord', [0, 4, 7], (r) => `${r} major`],
            ['Augmented', [0, 4, 8], (r) => `${r} augmented`],
            ['Diminished 7th', [0, 3, 6, 9], (r) => `${r} diminished seventh`],
            ['Whole tone', [0, 2, 4, 6, 8, 10], (r) => `${r} whole tone scale`],
            ['Major scale', [0, 2, 4, 5, 7, 9, 11], (r) => `${r} major scale`],
            ['Minor chord', [0, 3, 7], (r) => `${r} minor`],
        ];
        // the 24 elements of the dihedral group, as [letter, n]
        const GROUP = ['T', 'I'].flatMap((letter) => NAMES.map((_, n) => [letter, n]));
        const act = ([letter, n], set) => new Set([...set].map((x) => mod(letter === 'T' ? x + n : n - x)));
        const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
        const at = (place, r) => [240 + r * Math.sin(Math.PI * place / 6), 240 - r * Math.cos(Math.PI * place / 6)];

        let set = new Set([0, 4, 7]);

        const mirrors = make('g', {}, svg);
        const shape = make('path', { class: 'shape' }, svg);
        const nodes = NAMES.map((name, x) => {
            const g = make('g', { class: 'note', transform: `translate(${at(x, R)})`, tabindex: 0, role: 'button', 'aria-label': `Add or remove ${name}` }, svg);
            make('circle', { r: 27 }, g);
            make('text', { y: 7 }, g).textContent = name;
            const pick = () => {
                stop();
                if (set.has(x) && set.size > 1) set.delete(x); else set.add(x);
                draw();
                if (set.has(x)) piano(hertz(60 + x));
            };
            g.addEventListener('click', pick);
            g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
            return g;
        });

        function title() {
            for (const [, notes, name] of KINDS) for (let r = 0; r < 12; r++) {
                if (same(set, act(['T', r], new Set(notes)))) return name(NAMES[r]);
            }
            return 'Your own set';
        }

        function draw(before) {
            const order = [...set].sort((a, b) => a - b);
            shape.setAttribute('d', `M${order.map((x) => at(x, R).join(' ')).join('L')}Z`);
            nodes.forEach((g, x) => g.classList.toggle('in', set.has(x)));
            const fixed = GROUP.filter((g) => same(act(g, set), set));
            mirrors.replaceChildren();
            for (const [letter, n] of fixed) if (letter === 'I') {
                const [x1, y1] = at(n / 2, 236), [x2, y2] = at(n / 2 + 6, 236);
                make('line', { x1, y1, x2, y2, class: 'mirror' }, mirrors);
            }
            $('.now', lab).innerHTML = `<strong>${title()}</strong> ${order.map((x) => NAMES[x]).join(' ')}`;
            const list = fixed.map(([letter, n]) => `<i>${letter}</i><sub>${n}</sub>`).join(' ');
            $('.verdict', lab).innerHTML = (before || '') + (fixed.length === 1
                ? 'Only the identity <i>T</i><sub>0</sub> fixes it, so it has 24 different copies.'
                : `It has ${fixed.length} symmetries: ${list}. So it has 24/${fixed.length} = ${24 / fixed.length} different copies.`);
            $$('.kinds button', lab).forEach((b, i) => b.setAttribute('aria-pressed', same(set, new Set(KINDS[i][1]))));
        }

        function sound(button) {
            const order = [...set].sort((a, b) => a - b);
            if (order.length < 5) {
                stop();
                order.forEach((x) => { piano(hertz(60 + x), 1.8); flash(nodes[x], 600); });
            } else sequence(button, order.length, () => 260, (i) => { piano(hertz(60 + order[i])); flash(nodes[order[i]]); });
        }

        for (const [label, notes] of KINDS.slice(0, 5)) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = label;
            b.addEventListener('click', () => { stop(); set = new Set(notes); draw(); });
            $('.kinds', lab).append(b);
        }
        $$('.moves button', lab).forEach((b) => b.addEventListener('click', () => {
            stop();
            const move = [b.dataset.move[0], +b.dataset.move.slice(1)], old = title();
            set = act(move, set);
            const now = title(), sent = now === 'Your own set' ? '' : `<i>${move[0]}</i><sub>${move[1]}</sub> sends ${old} to ${now === old ? 'itself' : now}. `;
            draw(sent);
            const from = move[0] === 'T' ? `rotate(${-30 * move[1]}deg)` : 'scaleX(-1)';
            if (!still.matches) shape.animate([{ transform: from }, { transform: move[0] === 'T' ? 'rotate(0deg)' : 'scaleX(1)' }], { duration: 600, easing: 'ease-in-out' });
            if (set.size < 5) sound();
        }));
        $('.play', lab).addEventListener('click', (e) => sound(e.target));
        draw();
    })();


    // ---- 8. chords on a torus

    (() => {
        const part = $('#lab-torus'), keys = keyboard($('.keyboard', part), 60, 84), svg = $('svg', part), canvas = $('canvas', part);
        const note = (i, j) => mod(7 * i + 4 * j);              // right is a fifth, up is a major third
        const flat = (i, j) => [44 + 120 * i + 60 * j, 356 - 104 * j];
        const minorOf = (x) => x + 12;                          // chords 0–11 are major, 12–23 are minor
        const notes = (c) => [c % 12, mod(c + (c < 12 ? 4 : 3)), mod(c + 7)];
        const name = (c) => `${NAMES[c % 12]} ${c < 12 ? 'major' : 'minor'}`;

        const triangles = [];
        for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
            triangles.push({ chord: note(i, j), corners: [[i, j], [i + 1, j], [i, j + 1]] });
            triangles.push({ chord: minorOf(note(i, j + 1)), corners: [[i + 1, j], [i + 1, j + 1], [i, j + 1]] });
        }
        triangles.sort((a, b) => a.chord - b.chord);

        let chord = 0, voices = [60, 64, 67], visited = new Set([0]);

        // the flat picture
        const faces = triangles.map(({ chord: c, corners }) => {
            const face = make('polygon', { points: corners.map((p) => flat(...p)).join(' '), tabindex: 0, role: 'button', 'aria-label': name(c) }, svg);
            const pick = () => { stop(); visited = new Set(); const [a, b, d] = notes(c); go(c, [60 + a, 60 + a + mod(b - a), 60 + a + mod(d - a)]); };
            face.addEventListener('click', pick);
            face.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
            return face;
        });
        const edge = (p, q, kind) => { const [x1, y1] = flat(...p), [x2, y2] = flat(...q); make('line', { x1, y1, x2, y2, class: kind }, svg); };
        for (let j = 0; j <= 3; j++) for (let i = 0; i <= 4; i++) {
            if (j < 3) edge([i, j], [i, j + 1], '');
            if (j < 3 && i < 4) edge([i + 1, j], [i, j + 1], '');
            if (i < 4) edge([i, j], [i + 1, j], 'fifth');
        }
        const dots = [];
        for (let j = 0; j <= 3; j++) for (let i = 0; i <= 4; i++) {
            const [x, y] = flat(i, j), g = make('g', { class: 'note', transform: `translate(${x} ${y})` }, svg);
            make('circle', { r: 21 }, g);
            make('text', { y: 6 }, g).textContent = NAMES[note(i, j)];
            dots.push({ g, x: note(i, j) });
        }

        // the torus: the point (i, j) has angles 2πi/4 and 2π(j + i/4)/3, so that (4, -1) and (0, 3) come back to the start
        const angles = ([i, j]) => [Math.PI * i / 2, 2 * Math.PI * (j + i / 4) / 3];
        const middle = (c) => { const p = triangles[c].corners; return angles([0, 1].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3)); };
        let turn = middle(0), frame = 0;
        const TILT = 0.95, BIG = 1, SMALL = 0.46;

        function project([i, j]) {
            const [a, b] = angles([i, j]), u = a - turn[0], v = b - turn[1] + 0.75;   // 0.75 puts the chosen chord a little above the front
            const r = BIG + SMALL * Math.cos(v), x = r * Math.sin(u), y = r * Math.cos(u), z = SMALL * Math.sin(v);
            const facing = Math.cos(v) * Math.cos(u) * Math.sin(TILT) + Math.sin(v) * Math.cos(TILT);
            return [x, z * Math.sin(TILT) - y * Math.cos(TILT), y * Math.sin(TILT) + z * Math.cos(TILT), facing];
        }

        const FINE = 12;                                        // each triangle is drawn as 12 × 12 small ones
        function paint() {
            const ratio = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
            if (!w) return;
            if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
            const pen = canvas.getContext('2d'), size = Math.min(w / 3.05, h / 2.36);
            pen.setTransform(ratio * size, 0, 0, -ratio * size, ratio * w / 2, ratio * h / 2);
            pen.clearRect(-9, -9, 18, 18);
            pen.lineJoin = pen.lineCap = 'round';
            const pieces = [];
            triangles.forEach(({ chord: c, corners: [A, B, C] }) => {
                const p = (s, t) => project([A[0] + (B[0] - A[0]) * s / FINE + (C[0] - A[0]) * t / FINE, A[1] + (B[1] - A[1]) * s / FINE + (C[1] - A[1]) * t / FINE]);
                const colour = c === chord ? '#9a2318' : visited.has(c) ? (c < 12 ? '#c9ad5d' : '#6d9f80') : (c < 12 ? '#eadfb9' : '#bdd3c4');
                for (let s = 0; s < FINE; s++) for (let t = 0; s + t < FINE; t++) {
                    pieces.push({ at: [p(s, t), p(s + 1, t), p(s, t + 1)], colour });
                    if (s + t < FINE - 1) pieces.push({ at: [p(s + 1, t), p(s + 1, t + 1), p(s, t + 1)], colour });
                }
                // each edge belongs to one major chord, whose corners are root, fifth and third
                if (c < 12) for (let s = 0; s < FINE; s++) {
                    pieces.push({ at: [p(s, 0), p(s + 1, 0)], line: 0.03, colour: '#143a4a' });
                    pieces.push({ at: [p(0, s), p(0, s + 1)], line: 0.009, colour: '#51707b' });
                    pieces.push({ at: [p(s, FINE - s), p(s + 1, FINE - s - 1)], line: 0.009, colour: '#51707b' });
                }
            });
            const seen = pieces.filter((q) => !q.line || q.at[0][3] + q.at[1][3] > 0);     // no lines on the far side
            for (const q of seen) q.depth = q.at.reduce((sum, p) => sum + p[2], 0) / q.at.length + (q.line ? 0.16 : 0);
            seen.sort((a, b) => a.depth - b.depth);
            for (const { at, colour, line } of seen) {
                pen.beginPath();
                at.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
                pen.fillStyle = pen.strokeStyle = colour;
                pen.lineWidth = line || 0.006;
                if (!line) { pen.closePath(); pen.fill(); }
                pen.stroke();
            }
        }

        // slides the surface along itself until the chosen chord is in front
        function face(c) {
            cancelAnimationFrame(frame);
            const from = turn, to = middle(c).map((a, k) => from[k] + mod(a - from[k] + Math.PI, 2 * Math.PI) - Math.PI);
            const start = performance.now();
            if (still.matches) { turn = to; return paint(); }
            const tick = (now) => {
                const s = Math.min(1, (now - start) / 500), e = s * s * (3 - 2 * s);
                turn = [0, 1].map((k) => from[k] + (to[k] - from[k]) * e);
                paint();
                if (s < 1) frame = requestAnimationFrame(tick);
            };
            frame = requestAnimationFrame(tick);
        }

        // The three neighbours of a chord: P keeps the fifth, R the major third, L the minor third.
        function across(c, move) {
            const x = c % 12, major = c < 12;
            if (move === 'P') return major ? minorOf(x) : x;
            if (move === 'R') return major ? minorOf(mod(x + 9)) : mod(x + 3);
            return major ? minorOf(mod(x + 4)) : mod(x + 8);
        }

        // Moves one voice by the shortest way and keeps the other two.
        function lead(c, to) {
            const goal = notes(to), extra = goal.find((x) => !notes(c).includes(x));
            let next = voices.map((v) => {
                if (goal.includes(mod(v))) return v;
                const d = mod(extra - v + 6) - 6;
                return v + d;
            }).sort((a, b) => a - b);
            if (next[2] > 84) next = next.map((v) => v - 12);
            if (next[0] < 60) next = next.map((v) => v + 12);
            return next;
        }

        function show(message) {
            faces.forEach((f, c) => {
                f.setAttribute('class', `${c < 12 ? 'major' : 'minor'}${visited.has(c) ? ' seen' : ''}${c === chord ? ' here' : ''}`);
            });
            const mine = notes(chord);
            dots.forEach(({ g, x }) => g.classList.toggle('in', mine.includes(x)));
            keys.light(new Map(voices.map((v) => [v, NAMES[mod(v)]])));
            $('.now', part).innerHTML = `<strong>${name(chord)}</strong> ${mine.map((x) => NAMES[x]).join(' ')}`;
            $('.verdict', part).textContent = message || 'Cross one of its three edges, or click any triangle.';
            $$('.cross button', part).forEach((b) => {
                const to = across(chord, b.dataset.move), kept = mine.filter((x) => notes(to).includes(x));
                b.innerHTML = `<b>${b.dataset.move}</b> to ${name(to)}`;
                b.setAttribute('aria-label', `Keep ${NAMES[kept[0]]} and ${NAMES[kept[1]]}, go to ${name(to)}`);
            });
            face(chord);
        }

        function go(to, next, message) {
            chord = to;
            voices = next;
            visited.add(to);
            show(message);
            next.forEach((v) => { piano(hertz(v), 1.6); flash(keys.keys.get(v), 500); });
        }

        function cross(move, count) {
            const to = across(chord, move), old = notes(chord), mine = notes(to);
            const lost = old.find((x) => !mine.includes(x)), won = mine.find((x) => !old.includes(x));
            const kept = old.filter((x) => mine.includes(x)).map((x) => NAMES[x]);
            const size = Math.abs(mod(won - lost + 6) - 6);
            const text = `We keep ${kept.join(' and ')}, and ${NAMES[lost]} moves by ${size === 1 ? 'a semitone' : 'a whole tone'} to ${NAMES[won]}.`;
            go(to, lead(chord, to), count ? `${count} ${text}` : text);
        }

        $$('.cross button', part).forEach((b) => b.addEventListener('click', () => { stop(); cross(b.dataset.move); }));
        // Two moves in turn: an orbit of the subgroup they generate. The loop closes only because of a comma.
        const WALKS = {
            PL: [6, '128/125, about 41 cents,'],
            PR: [8, '648/625, about 63 cents,'],
            RL: [24, 'a Pythagorean comma, about 23 cents,'],
        };
        $$('.walks button', part).forEach((b) => b.addEventListener('click', () => {
            const moves = b.dataset.walk, [length, comma] = WALKS[moves], home = chord;
            sequence(b, length + 1, () => 750, (i) => {
                if (i === 0) {
                    visited = new Set();
                    return go(home, voices, `Chord 1 of ${length}. We use ${moves[0]} and ${moves[1]} in turn.`);
                }
                cross(moves[(i - 1) % 2], i < length && `Chord ${i + 1} of ${length}.`);
                if (i === length) $('.verdict', part).textContent = `Back at ${name(home)} after ${length} chords. In pure tuning we would now be ${comma} away from the start.`;
            });
        }));
        new ResizeObserver(paint).observe(canvas);

        show();
    })();


    // ---- a link to #baig-e-dani opens the circle of fifths with the melody

    function follow() {
        if (location.hash !== '#baig-e-dani') return;
        circle('melody');
        $('#circle-of-fifths').scrollIntoView();
    }
    addEventListener('hashchange', follow);
    follow();
})();
