const $ = (s) => document.querySelector(s);
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

const MODOS = {
    'enfoque': { boton: '.app__card-button--enfoque', texto: ['Optimiza tu productividad,', 'sumérgete en lo que importa.'] },
    'descanso-corto': { boton: '.app__card-button--corto', texto: ['¿Qué tal tomar un respiro?', '¡Haz una pausa corta!'] },
    'descanso-largo': { boton: '.app__card-button--largo', texto: ['Hora de volver a la superficie.', 'Haz una pausa larga.'] },
};
const minutos = { 'enfoque': 25, 'descanso-corto': 5, 'descanso-largo': 15, ...leer('fk-minutos', {}) };
const audio = (n) => new Audio(`./sonidos/${n}`);
const musica = audio('luna-rise-part-one.mp3'); musica.loop = true;
const sonidos = { play: audio('play.wav'), pausa: audio('pause.mp3'), fin: audio('beep.mp3') };
const sonar = (a) => a.play().catch(() => {});

let modo = 'enfoque';
let restante = minutos[modo] * 1000;
let finEn = 0;
let reloj = null;

function mostrar() {
    const s = Math.ceil(restante / 1000);
    const t = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    $('#timer').textContent = t;
    document.title = `${t} · Fokus`;
}
function boton(activo) {
    $('#start-pause span').textContent = activo ? 'Pausar' : 'Comenzar';
    $('.app__card-primary-butto-icon').src = `./imagenes/${activo ? 'pause' : 'play_arrow'}.png`;
}
function detener() {
    if (reloj) restante = Math.max(0, finEn - Date.now());
    clearInterval(reloj); reloj = null; boton(false);
}
function cambiar(nuevo) {
    detener(); modo = nuevo; restante = minutos[modo] * 60000;
    document.documentElement.dataset.contexto = modo;
    $('.app__image').src = `./imagenes/${modo}.png`;
    const fuerte = Object.assign(document.createElement('strong'), { className: 'app__title-strong', textContent: MODOS[modo].texto[1] });
    $('.app__title').replaceChildren(MODOS[modo].texto[0], document.createElement('br'), fuerte);
    for (const [k, m] of Object.entries(MODOS)) { $(m.boton).classList.toggle('active', k === modo); $(m.boton).setAttribute('aria-pressed', k === modo); }
    $('#estado').textContent = ''; mostrar();
}
// Se calcula contra la hora real: no se atrasa con la pestaña en segundo plano.
function tic() {
    restante = Math.max(0, finEn - Date.now()); mostrar();
    if (restante > 0) return;
    detener(); sonar(sonidos.fin);
    if (modo === 'enfoque') { const r = sesionesHoy(); r.n++; guardar('fk-sesiones', r); pintarSesiones(); }
    const mensaje = '¡Tiempo finalizado!';
    $('#estado').textContent = mensaje;
    if (globalThis.Notification?.permission === 'granted') new Notification('Fokus', { body: mensaje });
    restante = minutos[modo] * 60000;
}
$('#start-pause').addEventListener('click', () => {
    if (reloj) { detener(); sonar(sonidos.pausa); return; }
    if (globalThis.Notification?.permission === 'default') Notification.requestPermission();
    finEn = Date.now() + restante; reloj = setInterval(tic, 250); boton(true); sonar(sonidos.play); $('#estado').textContent = '';
});
for (const [k, m] of Object.entries(MODOS)) $(m.boton).addEventListener('click', () => cambiar(k));
$('#alternar-musica').addEventListener('change', (e) => (e.target.checked ? sonar(musica) : musica.pause()));
document.querySelectorAll('[data-min]').forEach((i) => {
    i.value = minutos[i.dataset.min];
    i.addEventListener('change', () => {
        const v = Math.min(Number(i.max), Math.max(1, Math.round(Number(i.value)) || 1));
        i.value = v; minutos[i.dataset.min] = v; guardar('fk-minutos', minutos);
        if (i.dataset.min === modo) cambiar(modo);
    });
});

function sesionesHoy() { const dia = new Date().toDateString(); const r = leer('fk-sesiones', null); return r?.dia === dia ? r : { dia, n: 0 }; }
function pintarSesiones() { $('#sesiones').textContent = sesionesHoy().n; }
let tareas = leer('fk-tareas', []);
function pintarTareas() {
    guardar('fk-tareas', tareas);
    $('#tareas').replaceChildren(...tareas.map((t, i) => {
        const li = document.createElement('li'); li.classList.toggle('hecha', t.hecha);
        const c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: t.hecha, ariaLabel: `Completar ${t.texto}` });
        c.addEventListener('change', () => { t.hecha = c.checked; pintarTareas(); });
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Quitar' });
        b.addEventListener('click', () => { tareas.splice(i, 1); pintarTareas(); });
        li.append(c, Object.assign(document.createElement('span'), { textContent: t.texto }), b);
        return li;
    }));
}
$('#form-tarea').addEventListener('submit', (e) => {
    e.preventDefault(); const texto = $('#tarea').value.trim(); if (!texto) return;
    tareas.push({ texto, hecha: false }); e.target.reset(); pintarTareas();
});
cambiar('enfoque'); pintarSesiones(); pintarTareas();
