// Mathematics of music: one keyboard and four parts.
//   1. harmonics   2. pure fifths around the octave   3. the circle of fifths   4. chords on a torus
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
        if (running) running.button.textContent = running.label;
        running = null;
    }

    // Calls step(0), step(1), … and waits wait(i) milliseconds after each.
    function sequence(button, count, wait, step) {
        const again = running?.button === button;
        stop();
        if (again) return;
        running = { button, label: button.textContent };
        button.textContent = 'Stop';
        const next = (i) => {
            if (i === count) return stop();
            step(i);
            timer = setTimeout(next, wait(i), i + 1);
        };
        next(0);
    }


    // ---- the keyboard

    const board = $('.keyboard');
    let keys = new Map(), low = 0, high = 0, heard = () => {};

    function keyboard(from, to) {
        if (from === low && to === high) return;
        low = from; high = to;
        keys = new Map();
        board.replaceChildren();
        const black = (m) => [1, 3, 6, 8, 10].includes(mod(m));
        let whites = 0;
        for (let m = from; m <= to; m++) whites += !black(m);
        board.style.setProperty('--whites', whites);
        for (let m = from, before = 0; m <= to; m++) {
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

    // Shows a set of keys; labels maps a key to the text written on it.
    function light(labels) {
        for (const [m, key] of keys) {
            key.classList.toggle('lit', labels.has(m));
            key.firstChild.textContent = labels.get(m) || '';
        }
    }

    function flash(node, time = 380) {
        if (!node) return;
        node.classList.add('on');
        clearTimeout(node.off);
        node.off = setTimeout(() => node.classList.remove('on'), time);
    }

    function press(m, length) {
        piano(hertz(m), length);
        flash(keys.get(m));
        heard(mod(m));
    }


    // ---- 1. harmonics of C4

    const harmonics = (() => {
        const BASE = hertz(60);
        const part = $('#part-harmonics'), list = $('.strings', part);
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
            light(new Map([[key, NAMES[mod(key)]]]));
            $('.now', part).innerHTML = `<strong>Harmonic ${n}</strong> ${(n * BASE).toFixed(1)} Hz`;
            const where = cents === 0 ? `This is exactly the key ${keyName(key)}.`
                : `The nearest key is ${keyName(key)}, and the harmonic is ${Math.abs(cents)} cents ${cents > 0 ? 'above' : 'below'} it.`;
            const step = n === 1 ? 'It is the lowest sound of the string.'
                : ABOVE[n] ? `The ratio to harmonic ${n - 1} is ${n}:${n - 1}, ${ABOVE[n]}.`
                    : `The ratio to harmonic ${n - 1} is ${n}:${n - 1}, which lies between a whole tone and a minor third.`;
            $('.verdict', part).textContent = `${step} ${where}`;
            if (play) {
                pure(n * BASE);
                flash(keys.get(key), 600);
                vibrate(n);
            }
        }

        $('.string-sound', part).addEventListener('click', () => { stop(); choose(chosen, true); });
        $('.key-sound', part).addEventListener('click', () => { stop(); press(near(chosen), 1.7); });
        $('.all', part).addEventListener('click', (e) => sequence(e.target, 8, () => 900, (i) => choose(i + 1, true)));

        return () => { keyboard(60, 96); heard = () => {}; choose(chosen); };
    })();


    // ---- 2. pure fifths around the octave

    const fifths = (() => {
        const FIFTH = Math.log2(3 / 2), R = 186;
        const part = $('#part-twelve-notes'), svg = $('svg', part);
        const at = (turn, r) => [240 + r * Math.sin(2 * Math.PI * turn), 240 - r * Math.cos(2 * Math.PI * turn)];
        const place = (k) => mod(k * FIFTH, 1);
        let count = 0;

        NAMES.forEach((name, i) => {
            const [x1, y1] = at(i / 12, 0), [x2, y2] = at(i / 12, R), [x, y] = at(i / 12, R + 28);
            make('line', { x1, y1, x2, y2, class: 'spoke' }, svg);
            make('text', { x, y: y + 6 }, svg).textContent = name;
        });
        make('circle', { cx: 240, cy: 240, r: R, class: 'rim' }, svg);
        const drawing = make('g', {}, svg);

        function draw(play) {
            drawing.replaceChildren();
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
                make('circle', { cx, cy, r: count > 12 ? 5 : 8, class: k === count ? 'dot last' : 'dot' }, drawing);
            }

            const key = 60 + Math.round(12 * turn);
            light(new Map([[key, NAMES[mod(key)]]]));
            $('.now', part).innerHTML = `<strong>${count} ${count === 1 ? 'fifth' : 'fifths'}</strong>`;
            $('.verdict', part).textContent = count === 0 ? 'We start at C.'
                : `We are ${Math.abs(miss).toFixed(1)} cents ${miss > 0 ? 'past' : 'short of'} C.`
                    + (count === 12 ? ' This gap is the Pythagorean comma.' : '');
            $('.add', part).disabled = count === 53;
            $('.gap-sound', part).disabled = count === 0;
            $$('.stops button', part).forEach((b) => b.setAttribute('aria-pressed', +b.textContent === count));
            if (play) {
                piano(hertz(60) * 2 ** turn);
                flash(keys.get(key));
            }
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

        return () => { keyboard(60, 84); heard = () => {}; draw(); };
    })();


    // ---- 3. the circle of fifths and scales

    const circle = (() => {
        const R = 186;
        const part = $('#part-circle-of-fifths'), svg = $('svg', part);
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
            const pick = () => { stop(); if (kind !== 'melody') { first = x; show(); } press(60 + x); };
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
            for (const m of keys.keys()) if (notes.has(mod(m))) lit.set(m, notes.get(mod(m)));
            light(lit);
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
            if (name === 'melody') { first = 6; keyboard(53, 77); }
            else { if (kind === 'melody') first = 0; keyboard(60, 84); }
            kind = name;
            show();
        }

        $$('.order button', part).forEach((b, i) => b.addEventListener('click', () => reorder(i === 0)));
        $$('.scales button', part).forEach((b) => b.addEventListener('click', () => choose(b.dataset.scale)));
        $('.up', part).addEventListener('click', () => move(1));
        $('.down', part).addEventListener('click', () => move(-1));
        $('.play', part).addEventListener('click', (e) => {
            if (kind === 'melody') return sequence(e.target, PITCH.length, (i) => 375 * (ONSET[i + 1] - ONSET[i]), (i) => press(66 + PITCH[i]));
            const steps = [...scale().keys()].map((x) => mod(x - first)).concat(12);
            sequence(e.target, steps.length, () => 360, (i) => press(60 + first + steps[i]));
        });

        arrange(1);
        return (scaleName) => {
            heard = (note) => flash(nodes[note]);
            choose(scaleName || kind);
        };
    })();


    // ---- 4. chords on a torus

    const chords = (() => {
        const part = $('#part-chords-on-a-torus'), svg = $('svg', part), canvas = $('canvas', part);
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
            light(new Map(voices.map((v) => [v, NAMES[mod(v)]])));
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
            next.forEach((v) => { piano(hertz(v), 1.6); flash(keys.get(v), 500); });
        }

        function cross(move, count) {
            const to = across(chord, move), old = notes(chord), mine = notes(to);
            const lost = old.find((x) => !mine.includes(x)), won = mine.find((x) => !old.includes(x));
            const kept = old.filter((x) => mine.includes(x)).map((x) => NAMES[x]);
            const size = Math.abs(mod(won - lost + 6) - 6);
            const text = `We keep ${kept.join(' and ')}, and ${NAMES[lost]} moves by ${size === 1 ? 'a semitone' : 'a whole tone'} to ${NAMES[won]}.`;
            go(to, lead(chord, to), count ? `Chord ${count} of 24. ${text}` : text);
        }

        $$('.cross button', part).forEach((b) => b.addEventListener('click', () => { stop(); cross(b.dataset.move); }));
        $('.walk', part).addEventListener('click', (e) => sequence(e.target, 25, () => 750, (i) => {
            if (i === 0) { visited = new Set(); return go(0, [60, 64, 67], 'Chord 1 of 24. We alternate R and L.'); }
            if (i < 24) return cross(i % 2 ? 'R' : 'L', i + 1);
            cross('L');
            $('.verdict', part).textContent = 'Back at C major. The path crossed all 24 triangles once and closed up.';
        }));
        new ResizeObserver(paint).observe(canvas);

        return () => { keyboard(60, 84); heard = () => {}; show(); };
    })();


    // ---- choosing a part; the address remembers it, so each part can be linked

    const PARTS = { 'harmonics': harmonics, 'twelve-notes': fifths, 'circle-of-fifths': circle, 'chords-on-a-torus': chords };
    const tabs = $$('.parts button');

    function open(id, ...rest) {
        stop();
        $$('.part').forEach((p) => { p.hidden = p.id !== `part-${id}`; });
        tabs.forEach((t) => t.setAttribute('aria-pressed', t.dataset.part === id));
        PARTS[id](...rest);
    }

    function follow() {
        const id = location.hash.slice(1);
        if (id === 'baig-e-dani') open('circle-of-fifths', 'melody');
        else open(PARTS[id] ? id : 'harmonics');
    }

    tabs.forEach((t) => t.addEventListener('click', () => {
        history.replaceState(null, '', `#${t.dataset.part}`);
        open(t.dataset.part);
    }));
    addEventListener('hashchange', follow);
    follow();
    if (location.hash) page.scrollIntoView();
})();
