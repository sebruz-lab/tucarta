// Reproductor de los clips del instructivo.
//
// Un clip no es un video: son capturas reales de la calculadora con un cursor
// dibujado encima, que se mueve al lugar exacto de cada boton. Lo graba
// `grabar.js` (fuera del repo, en C:/dev/herramientas-sebabru/instructivo,
// con su LEEME) y deja una carpeta con los cuadros y un
// clip.json: { ancho, alto, cuadros: [{ img, cursor, clic, texto, dura, marca }] }.
// Pesa menos que un video, se ve nitido en cualquier pantalla y, si la
// calculadora cambia, se vuelve a grabar sin editar nada a mano.
//
// Uso: <figure class="clip" data-clip="clips/calcular/"></figure>

const MOVER_MS = 650;
const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CURSOR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 8.2-6.3 1.4L16 20l-2.6 1.2-3.3-7.3L5 18.6z" fill="#15151a" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';

function pct(v, total) { return (v / total * 100) + '%'; }

async function montar(fig) {
    const base = fig.dataset.clip;
    const datos = await (await fetch(base + 'clip.json')).json();
    const { ancho, alto, cuadros } = datos;

    fig.innerHTML = `
        <div class="clip-pantalla" style="aspect-ratio:${ancho} / ${alto}">
            <img class="clip-img" alt="" decoding="async">
            <img class="clip-img clip-img-b" alt="" decoding="async">
            <div class="clip-marca" hidden></div>
            <div class="clip-cursor" hidden>${CURSOR}<span class="clip-onda"></span></div>
        </div>
        <figcaption class="clip-texto" aria-live="polite"></figcaption>
        <div class="clip-controles">
            <button type="button" class="clip-boton" data-accion="anterior" aria-label="Paso anterior">&#8249;</button>
            <button type="button" class="clip-boton clip-play" data-accion="play" aria-label="Pausar">&#10074;&#10074;</button>
            <button type="button" class="clip-boton" data-accion="siguiente" aria-label="Paso siguiente">&#8250;</button>
            <div class="clip-barra"><span></span></div>
        </div>`;

    const [imgA, imgB] = fig.querySelectorAll('.clip-img');
    const cursor = fig.querySelector('.clip-cursor');
    const onda = fig.querySelector('.clip-onda');
    const marca = fig.querySelector('.clip-marca');
    const texto = fig.querySelector('.clip-texto');
    const barra = fig.querySelector('.clip-barra span');
    const botonPlay = fig.querySelector('.clip-play');

    // Precarga: sin esto el primer pase parpadea en cada cambio de cuadro.
    cuadros.forEach((c) => { const i = new Image(); i.src = base + c.img; });

    let i = -1, frente = imgA, reloj = null, andando = !reducido, visible = false;

    function mostrar(k, { animar = true } = {}) {
        const c = cuadros[k];
        const src = base + c.img;
        if (!frente.src.endsWith(src)) {
            const atras = frente === imgA ? imgB : imgA;
            atras.src = src;
            atras.classList.add('activa');
            frente.classList.remove('activa');
            frente = atras;
        }
        if (c.cursor) {
            cursor.hidden = false;
            cursor.classList.toggle('sin-transicion', !animar);
            cursor.style.left = pct(c.cursor.x, ancho);
            cursor.style.top = pct(c.cursor.y, alto);
        } else {
            cursor.hidden = true;
        }
        if (c.marca) {
            marca.hidden = false;
            Object.assign(marca.style, {
                left: pct(c.marca.x - 6, ancho), top: pct(c.marca.y - 6, alto),
                width: pct(c.marca.w + 12, ancho), height: pct(c.marca.h + 12, alto),
            });
        } else {
            marca.hidden = true;
        }
        if (texto.textContent !== c.texto) texto.textContent = c.texto;
        barra.style.width = pct(k + 1, cuadros.length);
        onda.classList.remove('va');
        if (c.clic) {
            // El clic va al final del paso, cuando el cursor ya llego.
            setTimeout(() => { void onda.offsetWidth; onda.classList.add('va'); }, Math.min(MOVER_MS + 150, c.dura - 200));
        }
        i = k;
    }

    function programar() {
        clearTimeout(reloj);
        if (!andando || !visible) return;
        reloj = setTimeout(() => {
            const k = (i + 1) % cuadros.length;
            // Al volver al principio, el cursor salta: no cruza la pantalla.
            mostrar(k, { animar: k !== 0 });
            programar();
        }, cuadros[i].dura + (cuadros[i].clic ? 250 : 0));
    }

    function fijarPlay(v) {
        andando = v;
        botonPlay.innerHTML = v ? '&#10074;&#10074;' : '&#9654;';
        botonPlay.setAttribute('aria-label', v ? 'Pausar' : 'Reproducir');
        programar();
    }

    fig.addEventListener('click', (e) => {
        const b = e.target.closest('[data-accion]');
        if (!b) { fijarPlay(!andando); return; }
        const a = b.dataset.accion;
        if (a === 'play') fijarPlay(!andando);
        else {
            fijarPlay(false);
            mostrar((i + (a === 'siguiente' ? 1 : cuadros.length - 1)) % cuadros.length);
        }
    });

    new IntersectionObserver(([e]) => { visible = e.isIntersecting; programar(); }, { threshold: 0.35 }).observe(fig);

    mostrar(0, { animar: false });
    fijarPlay(andando);
}

// Cada clip se arma recien cuando se abre su parte: son catorce, y bajar
// todas las capturas de entrada serian 12 MB para ver una sola.
function armar(f) {
    if (!f || f.dataset.armado) return;
    f.dataset.armado = '1';
    montar(f).catch(() => { f.classList.add('clip-error'); f.textContent = 'No se pudo cargar este clip.'; });
}

// Los botones de arriba abren su parte debajo, de a una, como las casas de
// las paginas de lunaciones. Tocar el que esta abierto la cierra.
const botones = [...document.querySelectorAll('.indice a[aria-controls]')];
const partes = [...document.querySelectorAll('section.seccion[id]')];

function abrir(id, { desplazar = true } = {}) {
    const parte = partes.find((p) => p.id === id);
    if (!parte) return;
    for (const p of partes) p.hidden = p !== parte;
    for (const b of botones) b.setAttribute('aria-expanded', String(b.getAttribute('aria-controls') === id));
    armar(parte.querySelector('figure.clip[data-clip]'));
    history.replaceState(null, '', '#' + id);
    // Solo se corre la pagina si la parte quedo fuera de la vista (en el
    // telefono los botones ocupan casi toda la pantalla): asi los botones
    // siguen a mano para elegir otra.
    if (desplazar) requestAnimationFrame(() => {
        const top = parte.getBoundingClientRect().top;
        if (top > innerHeight * 0.6 || top < 0) parte.scrollIntoView({ block: 'start' });
    });
}
function cerrar() {
    for (const p of partes) p.hidden = true;
    for (const b of botones) b.setAttribute('aria-expanded', 'false');
    history.replaceState(null, '', location.pathname + location.search);
}

if (partes.length) {
    for (const b of botones) {
        b.addEventListener('click', (e) => {
            e.preventDefault();
            const id = b.getAttribute('aria-controls');
            if (b.getAttribute('aria-expanded') === 'true') cerrar();
            else abrir(id);
        });
    }
    // Un enlace del texto a otra parte (#calendario) la abre en su lugar.
    document.addEventListener('click', (e) => {
        const a = e.target.closest('.seccion a[href^="#"]');
        if (!a) return;
        e.preventDefault();
        abrir(a.getAttribute('href').slice(1));
    });
    // Desde afuera (sebabru.com/cartas/instructivo/#transitos) entra abierta.
    const inicial = decodeURIComponent(location.hash.slice(1));
    if (inicial) abrir(inicial);
} else {
    document.querySelectorAll('figure.clip[data-clip]').forEach(armar);
}
