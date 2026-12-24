// Plays Baig-e-Dani from the pitch, onset and duration maps in the Rubato Composer report.
// The bars are already drawn in index.html; this file adds the sound and the playhead.
(() => {
    const box = document.querySelector('.melody');
    if (!box) return;

    // The first entry is the origin of the maps: F#4 (MIDI 66) at time zero. 55 events follow.
    const PITCH = [0,-3,0,0,0,2,5,5,5,5,7,9,9,10,9,7,5,5,0,0,0,2,5,3,2,0,0,0,5,5,3,2,0,2,5,5,3,2,0,-2,-3,-2,-4,-4,-2,0,0,0,2,-2,-5,-2,-4,-5,-7,-7];
    const ONSET = [0,1,2,3,4.5,5,5.5,7.5,8.5,10,10.5,11,12,13,14,15,16,17,23,24,26,27.75,28.5,29.25,31.5,33,35,36,40,41,42,42.5,43,44,45,46,48,48.5,49,50,51,52,54,58,59,60,61,62.5,63,64,65,67,67.5,68,69,70];
    const LENGTH = [1,1,1,1,.5,.5,1.5,1,1,.5,.5,.5,.5,1,.5,.5,1,3,1,1,1,1,1,5,2,2,1,1,1,1,.5,.5,1,1,1,2,.5,.5,1,1,1,2,2,1,1,1,1.5,.5,1,1,2,.5,.5,1,1,2];
    const BEAT = 0.375; // seconds per eighth note, at 80 quarter notes a minute

    const play = document.getElementById('play');
    const flip = document.getElementById('flip');
    const head = box.querySelector('.head');
    const tune = [...box.querySelectorAll('.tune rect')];
    const inverse = [...box.querySelectorAll('.inverse rect')];
    let audio = null, frame = 0, now = -1;

    const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
    const inverted = () => box.classList.contains('inverted');

    // A simple flute: three sine waves with a slow vibrato.
    function tone(out, freq, at, length, volume) {
        const gain = audio.createGain();
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(volume, at + 0.05);
        gain.gain.setValueAtTime(volume * 0.85, at + Math.max(0.06, length - 0.07));
        gain.gain.linearRampToValueAtTime(0, at + length);
        gain.connect(out);

        const vibrato = audio.createOscillator(), depth = audio.createGain();
        vibrato.frequency.value = 5.1;
        depth.gain.setValueAtTime(0, at);
        depth.gain.linearRampToValueAtTime(freq * 0.006, at + 0.45);
        vibrato.connect(depth);
        vibrato.start(at);
        vibrato.stop(at + length);

        for (const [multiple, amount] of [[1, 1], [2, 0.22], [3, 0.09]]) {
            const wave = audio.createOscillator(), level = audio.createGain();
            wave.frequency.value = freq * multiple;
            level.gain.value = amount;
            depth.connect(wave.frequency);
            wave.connect(level).connect(gain);
            wave.start(at);
            wave.stop(at + length + 0.02);
        }
    }

    function show(i) {
        if (i === now) return;
        for (const set of [tune, inverse]) {
            set[now]?.classList.remove('now');
            set[i]?.classList.add('now');
        }
        now = i;
        head.setAttribute('opacity', i < 0 ? 0 : 1);
        if (i >= 0) {
            const x = ONSET[i] * 1200 / 72;
            head.setAttribute('x1', x);
            head.setAttribute('x2', x);
        }
    }

    function stop() {
        cancelAnimationFrame(frame);
        audio?.close();
        audio = null;
        show(-1);
        play.textContent = 'Play the melody';
    }

    function start() {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        audio = new Audio();
        audio.resume();
        const out = audio.createGain();
        out.gain.value = 0.32;
        out.connect(audio.destination);

        const begin = audio.currentTime + 0.12;
        PITCH.forEach((p, i) => {
            const at = begin + ONSET[i] * BEAT, length = LENGTH[i] * BEAT * 0.97;
            tone(out, hz(66 + p), at, length, 0.7);
            if (inverted()) tone(out, hz(66 - p), at, length, 0.4);
        });

        play.textContent = 'Stop';
        const tick = () => {
            if (!audio) return;
            const beat = (audio.currentTime - begin) / BEAT;
            if (beat > 72.5) return stop();
            show(ONSET.findLastIndex ? ONSET.findLastIndex((t) => t <= beat) : ONSET.filter((t) => t <= beat).length - 1);
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
    }

    play.addEventListener('click', () => (audio ? stop() : start()));
    flip.addEventListener('click', () => {
        const playing = !!audio;
        if (playing) stop();
        const on = box.classList.toggle('inverted');
        flip.setAttribute('aria-pressed', on);
        flip.textContent = on ? 'Remove the inversion' : 'Add its inversion';
        if (playing) start();
    });
})();
