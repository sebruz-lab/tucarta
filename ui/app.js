// Orquesta la pagina: formulario -> huso -> calculo (worker) -> rueda,
// tablas, interpretaciones y llamado a consultar.

import { localAUtc, cargarZona, configurarHusos } from '../time/tz.js';
import { dibujarRueda } from './wheel.js';
import {
    tablaPosiciones, tablaAspectos, tablaCasas, detallePunto,
    tablaPosicionesTransito, tablaAspectosTransito, detalleTransito, detalleNatalConTransitos,
    tablaPosicionesRevolucion, detalleRevolucion, tablaAspectosANatal,
    tablaPosicionesSinastria, tablaCasasSinastria, detalleVarios, tablaPosicionesAnillo
} from './tables.js';
import { husoEn } from '../time/tz.js';
import { panelHuso, trianguloHuso } from './huso.js';
import { panelAjustes, ajustesDesde, leerAjustes, guardarAjustes, orbesModificados } from './settings.js';
import { conectarBuscador, opcionesZonas, parsearCoordenada, descripcionLugar } from './form.js';
import { bloquesInterpretacion, cuerpoInterpretacion, posicionesInterpretacion } from './interp.js';
import { configRemota } from './firestore.js';
import { textosInterpretacion } from './interpretaciones.js';
import { CONFIG_POR_DEFECTO } from './config.js';
import { evento } from './analytics.js';
import { NOMBRE_PUNTO, NOMBRE_ASPECTO, NOMBRE_SIGNO, gradoMin, orbeTexto, escapar, utcTexto, duracionTexto, coordTexto } from './textos.js';
import { ENGRANAJE, PERILLAS, COMPLETA, COMPARTIR, INSTALAR } from './iconos.js';
import { SISTEMAS_CASAS, PUNTOS, PUNTOS_OPCIONALES, ANGULOS, enLaCarta } from '../engine/config.js';
import { casaDe } from '../engine/chart.js';
import { almacenLocal, igualQue } from './miscartas.js';
import { imagenCarta, imagenEfemerides, entregarImagen, compartirImagen, ENLACE_COMPARTIR } from './descarga.js';
import { listaCalendario, jdDeFecha, fechaDeJd, fechaCorta, fechaParaVer } from './calendario.js';
import { grillaMes, agendaDias, tituloMes, bloqueDeUnDia } from './calendarioMes.js';
import { dibujarEfemerides, geometria } from './efemerides.js';
import { normalizarFecha, completarFecha, completarHora } from './fecha.js';
import { dibujarAnexo } from './anexo.js';
import { calcularAspectos, aspecta, participantes } from '../engine/aspects.js';
import { figurasDe } from '../engine/figuras.js';
import { PUNTOS as G_PUNTOS, iconoSvg } from './glyphs.js';
import { TRANSITAN_EFEMERIDES } from '../engine/efemerides.js';
import { PUNTOS_CIELO } from '../engine/eventos.js';
import { conectarCuenta, sesionIniciada, conCuenta, abrirEntrar, esAdmin,
    estadoDeNovedades, avisarmeDeLaCuenta } from './panelCuenta.js';
import { montarSuscripcion, yaEstaEnLaLista } from './suscribirse.js';
import { montarInstalar, prepararAviso, senal, abrirVentanaInstalar, estaInstalada } from './instalar.js';
import { leerArchivoCartas, textoDeArchivo, completarLugares } from './importar.js';
import { buscar as buscarLugar } from './form.js';
import { TIPOS, buscarEnLista } from './miscartas.js';
import { claveDeCarta, lugarDe, conLugar } from './lugarcarta.js';
import {
    PASOS, PASO_POR_DEFECTO, VELOCIDADES, VELOCIDAD_POR_DEFECTO,
    momentoLocal, fechaDeMomento as fechaDeTransito, avanzar, textoMomento, horaValida
} from './animacion.js';

const $ = (sel) => document.querySelector(sel);
const CLAVE_DATOS = 'tucarta:ultima';

// ---------- Estado ----------

const estado = {
    datos: null,        // { nombre, fecha, hora, lugar, correccion, eleccion }
    ajustes: leerAjustes(),
    tz: null,           // resultado de localAUtc
    carta: null,
    seleccion: [],      // puntos tocados en la rueda ("t-..." si estan en transito)
    // 'natal' | 'revolucion-sola' | 'revolucion' | 'transitos' | 'calendario'
    // | 'progresion-sola' | 'progresion' | 'lunacion'
    modo: 'natal',
    calendario: null,   // { desde: 'AAAA-MM-DD', lista }
    revolucion: null,   // { anio (null: el cumpleanios mas cercano), lugar (null: el de nacimiento), resultado }
    progresion: null,   // { fecha: 'AAAA-MM-DD' (a la que se progresa), resultado }
    lunacion: null,     // { referencia: { fecha, hora } }; el resultado va en estado.transitos
    lunacionProgresada: null, // { cual: 'prenatal' | 'actual', resultado }
    lunacionSola: null, // { tipo: 'nueva' | 'llena' } de la vista Luna Nueva o Llena
    transito: null,     // { fecha: 'AAAA-MM-DD', hora: 'HH:MM' } en la hora del dispositivo
    transitos: null,    // resultado de engine/transits.js
    delMomento: null,   // { carta, lugar } la carta del cielo de un momento
    // Sinastria: la otra persona, con sus propios datos, su huso y su
    // carta. La de adentro siempre es estado.carta; invertir las ruedas
    // intercambia las dos, asi todo lo demas (titulo, esquinas, guardar)
    // sigue hablando de la carta de adentro.
    pareja: null,       // { datos, tz, carta }
    sinastria: null,    // { aspectos } los aspectos de la de afuera a la de adentro
    compuesta: null,    // la carta compuesta (puntos medios de las dos)
    lugarAhora: null,   // donde esta la persona (para "Los astros ahora")
    // Animacion: la carta corrida en el tiempo, como la pagina animada de
    // Solar Fire. Los datos de nacimiento (estado.datos) no se tocan.
    animacion: null     // { activa, fecha, hora, paso, velocidad, reproduciendo }
};

// ---------- Worker de calculo ----------

const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let siguienteId = 0;
const esperando = new Map();
worker.onmessage = ({ data }) => {
    const p = esperando.get(data.id);
    esperando.delete(data.id);
    if (data.error) p.reject(new Error(data.error));
    else p.resolve(data.carta);
};
const calcularEnWorker = (pedido) => new Promise((resolve, reject) => {
    const id = ++siguienteId;
    esperando.set(id, { resolve, reject });
    worker.postMessage({ id, pedido });
});

// ---------- Formulario ----------

const form = $('#datos');
const formPareja = $('#form-pareja');
const formEditar = $('#form-editar');
// Cuando el indice propio no tiene el lugar, se le pregunta a GeoNames
// por la misma function que usan los formularios del sitio. Es lo UNICO
// que la calculadora manda a un servidor, y solo cuando el indice no
// encontro nada: va el texto del campo de lugar, y nada mas (ni el
// nombre, ni la fecha, ni la hora).
const URL_RESPALDO_LUGARES = 'https://us-central1-sebabru-e5563.cloudfunctions.net/buscarLugar';
const cacheRespaldo = new Map();
const respaldoDeLugares = (input, lista) => async (texto) => {
    const clave = texto.trim().toLowerCase();
    if (clave.length < 3) return [];
    if (cacheRespaldo.has(clave)) return cacheRespaldo.get(clave);
    lista.innerHTML = '<li class="sin-resultados" role="presentation">Buscando…</li>';
    lista.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    // GeoNames da 1.000 consultas por hora para todo el sitio, asi que no
    // se va a la red en cada tecla: se espera a que la mano frene. El
    // buscador ya espero 150 ms antes de mirar el indice.
    await new Promise((listo) => setTimeout(listo, 350));
    if (input.value.trim().toLowerCase() !== clave) return [];
    try {
        const r = await fetch(`${URL_RESPALDO_LUGARES}?q=${encodeURIComponent(clave)}`);
        if (!r.ok) return [];
        const lugares = (await r.json()).lugares || [];
        cacheRespaldo.set(clave, lugares);
        return lugares;
    } catch {
        // Sin red, o la cuota agotada: queda el indice y las coordenadas
        // a mano, que es como funcionaba antes de tener respaldo.
        return [];
    }
};
const conRespaldo = (input, lista) => ({ respaldo: respaldoDeLugares(input, lista) });

let lugarElegido = null;
conectarBuscador($('#lugar'), $('#sugerencias'), (l) => { lugarElegido = l; },
    conRespaldo($('#lugar'), $('#sugerencias')));
let lugarRS = null;
conectarBuscador($('#lugar-rs'), $('#sugerencias-rs'), (l) => { lugarRS = l; },
    conRespaldo($('#lugar-rs'), $('#sugerencias-rs')));
let lugarPareja = null;
conectarBuscador($('#lugar-pareja'), $('#sugerencias-pareja'), (l) => { lugarPareja = l; },
    conRespaldo($('#lugar-pareja'), $('#sugerencias-pareja')));
let lugarEditar = null;
conectarBuscador($('#lugar-editar'), $('#sugerencias-editar'), (l) => { lugarEditar = l; },
    conRespaldo($('#lugar-editar'), $('#sugerencias-editar')));
// Al cargar las coordenadas a mano hay que elegir la zona horaria. Se
// arranca con la del dispositivo, que suele ser la correcta y evita que
// alguien de otro pais deje Buenos Aires sin darse cuenta. No se consulta
// a nadie: el dato ya esta en el navegador.
const ZONA_DEL_DISPOSITIVO = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Argentina/Buenos_Aires'; }
    catch { return 'America/Argentina/Buenos_Aires'; }
})();
form.elements.zona.innerHTML = opcionesZonas(ZONA_DEL_DISPOSITIVO);
formPareja.elements.zona.innerHTML = opcionesZonas(ZONA_DEL_DISPOSITIVO);
formEditar.elements.zona.innerHTML = opcionesZonas(ZONA_DEL_DISPOSITIVO);

// Hora en formato 24 h con dos listas: el <input type="time"> sigue el
// formato del dispositivo y en muchos celulares muestra a. m. / p. m.
const dosCifras = (n) => String(n).padStart(2, '0');
const opcionesNum = (n) => '<option value="">--</option>' +
    Array.from({ length: n }, (_, i) => `<option value="${dosCifras(i)}">${dosCifras(i)}</option>`).join('');

// La hora de nacimiento se escribe como salga ("9", "930", "9.30", "9 pm") y
// se normaliza al salir del campo. Como de 1 a 12 no se sabe si es manana o
// tarde, se avisa lo que se entendio y se ofrece la otra lectura: en una
// carta natal, errarle por 12 horas cambia el Ascendente de signo.
const campoHora = form.elements.hora;
const avisoHora = $('#aviso-hora');

function mostrarAvisoHora() {
    const h = campoHora.value.trim();
    const m = /^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(h);
    if (!m) { avisoHora.hidden = true; return; }
    const hora = +m[1];
    avisoHora.hidden = false;
    avisoHora.textContent = `Lo tomamos como las ${h}. `;
    if (hora >= 1 && hora <= 11) {
        const otra = `${dosCifras(hora + 12)}:${m[2]}`;
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'enlace-huso';
        boton.textContent = `¿Eran las ${otra}?`;
        boton.addEventListener('click', () => {
            campoHora.value = otra;
            mostrarAvisoHora();
        });
        avisoHora.append(boton);
    }
}

campoHora.addEventListener('change', () => {
    campoHora.value = completarHora(campoHora.value);
    mostrarAvisoHora();
});

// Fecha siempre en DD/MM/AAAA (el <input type="date"> sigue el formato del
// navegador, que puede ser MM/DD). Las barras se agregan solas y "-", "."
// o un espacio valen como barra (ver fecha.js). Al salir del campo, el año
// de dos cifras se completa a la vista.
function barrasFecha(e) {
    e.target.value = normalizarFecha(e.target.value, !e.inputType || e.inputType.startsWith('insert'));
}
form.elements.fecha.addEventListener('input', barrasFecha);
form.elements.fecha.addEventListener('change', (e) => {
    e.target.value = completarFecha(e.target.value.trim());
});

// "03/01/1984" -> "1984-01-03", o null si no es una fecha valida.
function fechaIso(texto) {
    const m = completarFecha(texto).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return null;
    const [d, mes, a] = [+m[1], +m[2], +m[3]];
    const f = new Date(Date.UTC(a, mes - 1, d));
    if (a < 1800 || a > 2399 || f.getUTCMonth() !== mes - 1 || f.getUTCDate() !== d) return null;
    return `${a}-${dosCifras(mes)}-${dosCifras(d)}`;
}

function mostrarError(msj) {
    const e = $('#error-form');
    e.textContent = msj;
    e.hidden = !msj;
}

function leerFormulario() {
    return leerDatosDe(form.elements, lugarElegido, $('#manual').open);
}

// Un juego de campos de nacimiento (fecha, hora, lugar o coordenadas a
// mano) -> los datos de la carta, o un texto con que hay que revisar. Lo
// usan el formulario de la primera pagina y el de la otra persona en la
// sinastria.
function leerDatosDe(f, lugarElegido, manualAbierto) {
    const fecha = fechaIso(f.fecha.value.trim());
    if (!fecha) return 'Revisá la fecha: tiene que ser día, mes y año, por ejemplo 03/01/1984.';
    const hora = completarHora(f.hora.value);
    if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(hora)) return 'Revisá la hora de nacimiento: escribila como 09:30 (o 9, 930, 9.30, 9 pm).';
    let lugar = lugarElegido;
    if (!lugar && manualAbierto) {
        const lat = parsearCoordenada(f.lat.value, 'N', 'S');
        const lon = parsearCoordenada(f.lon.value, 'E', 'WO');
        if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return 'Revisá la latitud y la longitud.';
        lugar = { nombre: 'Coordenadas cargadas a mano', lat, lon, zona: f.zona.value, manual: true };
    }
    if (!lugar) return 'Elegí el lugar de la lista que aparece al escribir, o cargá las coordenadas a mano.';
    return {
        nombre: f.nombre.value.trim(), fecha, hora,
        lugar, correccion: null, eleccion: 0
    };
}

// Vistas que usan la revolucion, la progresion, la relocalizacion o la
// draconica, y las que la muestran sola.
const esRS = (m) => m === 'revolucion' || m === 'revolucion-sola';
const esPR = (m) => m === 'progresion' || m === 'progresion-sola';
// draconica-transitos: la draconica adentro y, afuera, el cielo del momento
// medido desde el Nodo de ESE dia. Cada rueda desde su propio Nodo, asi que
// los aspectos no son los de natal + transitos.
const esDRT = (m) => m === 'draconica-transitos';
// transitos-draconicos: la carta del cielo del dia, entera (con casas y
// angulos), medida desde el Nodo de ese dia. Sola, sin la natal.
const esTRD = (m) => m === 'transitos-draconicos';
// astros-ahora: el cielo de este momento donde esta la persona, entero.
// lunacion-sola: esa misma carta, con el instante corrido al de la luna
// nueva o llena mas cercana. Es la carta de la lunacion con sus casas y
// sus angulos, que es lo que la vista "Carta Natal + Luna Nueva o Llena"
// no muestra (ahi la lunacion va dibujada afuera de la natal). Entra por
// esAhora a proposito: todo lo de "la carta de un momento" —el lugar, la
// zona, la animacion, la imagen— es exactamente lo mismo.
const esLNsola = (m) => m === 'lunacion-sola';
const esAhora = (m) => m === 'astros-ahora' || esLNsola(m);
// Las vistas que son la carta de un momento, sin la natal.
const esMomento = (m) => esTRD(m) || esAhora(m);
// Como se llama cada una, en la esquina de la rueda y en la ficha.
const tituloMomento = () => (esLNsola(estado.modo)
    ? (estado.lunacionSola?.tipo === 'llena' ? 'Luna llena' : 'Luna nueva')
    : esAhora(estado.modo) ? 'Tránsitos actuales' : 'Tránsitos dracónicos');
const esDR = (m) => m === 'draconica' || m === 'draconica-sola' || esDRT(m);
const esRL = (m) => m === 'reubicacion';
const esLN = (m) => m === 'lunacion';
// Luna nueva progresada: el momento en que el Sol y la Luna progresados se
// conjuntan. La pre-natal abre el ciclo que estaba vigente al nacer (cae
// antes del nacimiento); la actual es la ultima cumplida. Las dos son una
// carta sola: la progresion a ese momento.
const esLNPpre = (m) => m === 'lunacion-progresada-prenatal';
const esLNP = (m) => m === 'lunacion-progresada' || esLNPpre(m);
// Sinastria: dos cartas de dos personas, una adentro y otra afuera.
const esSIN = (m) => m === 'sinastria';
// Carta compuesta: los puntos medios de las dos, una carta sola.
const esCOM = (m) => m === 'compuesta';
// Las dos vistas que necesitan a la otra persona.
const esDeDos = (m) => esSIN(m) || esCOM(m);
const esSola = (m) => m === 'revolucion-sola' || m === 'progresion-sola' || m === 'draconica-sola' || m === 'reubicacion' || esDRT(m) || esMomento(m) || esCOM(m) || esLNP(m);
// Superponer tres calculos: la natal fija adentro y dos anillos
// elegibles por fuera.
const esTriple = (m) => m === 'triple';

// La lista de vistas, en UN solo lugar. Hasta aca estaba escrita cuatro
// veces (este arreglo y los tres <select> a mano del HTML), y de ahi
// salio el parche de la v1.21.1: una vista que faltaba en uno de los
// tres deja el selector en blanco al entrar en ella, sin manera de
// volver.
//
// Es una lista larga y corrida, sin categorias: se probaron agrupadas
// con optgroup el 26/11/2026 y Seba las prefiere asi. El orden es el de
// siempre, con la rueda de tres al final.
const VISTAS = [
    ['natal', 'Carta Natal'],
    ['revolucion-sola', 'Revolución Solar'],
    ['revolucion', 'Carta Natal + Revolución Solar'],
    ['astros-ahora', 'Tránsitos actuales'],
    ['transitos', 'Carta Natal + tránsitos'],
    ['lunacion-sola', 'Luna Nueva o Llena'],
    ['lunacion', 'Carta Natal + Luna Nueva o Llena'],
    ['calendario', 'Calendario de tránsitos'],
    ['efemerides', 'Efemérides gráficas'],
    ['progresion-sola', 'Progresiones secundarias'],
    ['progresion', 'Carta Natal + Progresiones'],
    ['lunacion-progresada-prenatal', 'Luna nueva progresada pre-natal'],
    ['lunacion-progresada', 'Luna nueva progresada actual'],
    ['reubicacion', 'Carta relocalizada'],
    ['draconica-sola', 'Carta dracónica'],
    ['draconica', 'Carta Natal + dracónica'],
    ['transitos-draconicos', 'Tránsitos dracónicos del día'],
    ['draconica-transitos', 'Carta dracónica + tránsitos dracónicos'],
    ['sinastria', 'Sinastría: dos cartas'],
    ['compuesta', 'Carta compuesta'],
    ['triple', 'Superponer 3 cálculos']
];
const MODOS = VISTAS.map(([id]) => id);

// Que (i) le toca a cada vista. Son veintiuna vistas y catorce partes del
// instructivo: las cuatro dracónicas van con la relocalizada, las dos lunas
// nuevas progresadas con las progresiones, la compuesta con la sinastría.
// La natal usa la (i) que ya existía, "Cómo calculamos las cartas".
const AYUDA_DE_VISTA = {
    'natal': 'como-calculamos',
    'revolucion-sola': 'guia-revolucion',
    'revolucion': 'guia-revolucion',
    'astros-ahora': 'guia-transitos',
    'transitos': 'guia-transitos',
    'lunacion-sola': 'guia-lunaciones',
    'lunacion': 'guia-lunaciones',
    'calendario': 'guia-calendario',
    'efemerides': 'guia-efemerides',
    'progresion-sola': 'guia-progresiones',
    'progresion': 'guia-progresiones',
    'lunacion-progresada-prenatal': 'guia-progresiones',
    'lunacion-progresada': 'guia-progresiones',
    'reubicacion': 'guia-relocalizada',
    'draconica-sola': 'guia-relocalizada',
    'draconica': 'guia-relocalizada',
    'transitos-draconicos': 'guia-relocalizada',
    'draconica-transitos': 'guia-relocalizada',
    'sinastria': 'guia-sinastria',
    'compuesta': 'guia-sinastria',
    'triple': 'guia-superponer'
};

// Un solo boton para las veintiuna: lo unico que cambia es la clave, que
// es lo que decide que texto abre. El rotulo queda fijo, y el titulo de la
// ventana ya nombra la parte: leer el titulo de `INFOS` aca obligaria a
// invocar esta funcion despues de que ese objeto exista, y `aplicarModo`
// puede correr antes.
function ayudaDeVista(modo) {
    const boton = $('#info-vista');
    if (boton) boton.dataset.info = AYUDA_DE_VISTA[modo] || 'como-calculamos';
}

// Los <option> de la lista. `saltear` saca las que no van en ese
// selector.
const opcionesDeVista = (saltear = []) => VISTAS
    .filter(([id]) => !saltear.includes(id))
    .map(([id, nombre]) => `<option value="${id}">${nombre}</option>`)
    .join('');

form.elements.tipo.innerHTML = opcionesDeVista();
$('#selector-modo').innerHTML = opcionesDeVista();
// En pantalla completa no van las dos que no dibujan una carta.
$('.selector-completa').innerHTML = opcionesDeVista(['calendario', 'efemerides']);
// Los transitos que se dibujan afuera de la natal: en la vista de transitos
// y en la de la lunacion, que es el cielo del instante de la lunacion.
const adentroDeLaVista = () => (esDRT(estado.modo) ? 'dracónica' : 'natal');
const transitosDeLaVista = () => (estado.modo === 'transitos' || esLN(estado.modo) || esDRT(estado.modo) ? estado.transitos : null);
// Vistas sin rueda: listas y graficos de tiempo.
const sinRueda = (m) => m === 'calendario' || m === 'efemerides';

// Que calcular. Transitos, calendario y progresiones piden una fecha (hoy
// por defecto); la revolucion, donde se pasa el cumpleanios.
function tipoElegido() {
    const tipo = form.elements.tipo.value;
    $('#campos-transito').hidden = !(tipo === 'transitos' || sinRueda(tipo) || esPR(tipo) || esLN(tipo) || esDRT(tipo) || esMomento(tipo) || esTriple(tipo));
    $('#campos-revolucion').hidden = !(esRS(tipo) || esRL(tipo));
    $('#campos-pareja').hidden = !esDeDos(tipo);
    pintarResumenPareja();
    $('#etiqueta-lugar-rs').textContent = esRL(tipo) ? '¿En qué lugar?' : '¿Dónde pasa el cumpleaños?';
    $('#etiqueta-fechaT').textContent = sinRueda(tipo) ? 'Desde'
        : esPR(tipo) ? 'Progresar al'
            : esLN(tipo) ? 'Lunación más cercana a'
                : esTRD(tipo) ? 'Carta del día'
                    : esLNsola(tipo) ? 'Lunación más cercana a'
                        : esAhora(tipo) ? 'Momento' : 'Fecha del tránsito';
    $('#hora-transito').hidden = !(tipo === 'transitos' || esDRT(tipo) || (esMomento(tipo) && !esLNsola(tipo)));
    try { localStorage.setItem('tucarta:tipo', tipo); } catch {}
    return tipo;
}
form.elements.tipo.addEventListener('change', tipoElegido);
form.elements.fechaT.addEventListener('input', barrasFecha);
form.elements.fechaT.addEventListener('change', (e) => { e.target.value = completarFecha(e.target.value.trim()); });

// Fecha del transito pedida en la primera pagina (la de hoy si se borro).
function transitoDelFormulario() {
    const f = form.elements;
    const fecha = fechaIso(f.fechaT.value.trim());
    return fecha ? { fecha, hora: `${f.hhT.value}:${f.mmT.value}` } : momentoLocal(new Date());
}

// El modo con el que se abre una carta: el elegido en la primera pagina.
function modoDelFormulario() {
    estado.modo = tipoElegido();
    if (estado.modo === 'transitos' || esDRT(estado.modo) || esMomento(estado.modo)) estado.transito = transitoDelFormulario();
    if (estado.modo === 'calendario') estado.calendario = { desde: transitoDelFormulario().fecha };
    if (estado.modo === 'efemerides') estado.efemerides = { anio: Number(transitoDelFormulario().fecha.slice(0, 4)) };
    // El lugar no se siembra: sale del que quedo pegado a esta carta, y lo
    // que se eligio en el campo de aca arriba se pega abajo, en el submit.
    if (esRS(estado.modo)) estado.revolucion = { anio: null, lugar: null };
    if (esPR(estado.modo)) estado.progresion = { fecha: transitoDelFormulario().fecha, hora: HORA_PR_POR_DEFECTO };
    if (esRL(estado.modo)) estado.reubicacion = { lugar: null };
    if (esLN(estado.modo)) estado.lunacion = { referencia: transitoDelFormulario() };
    if (esLNP(estado.modo)) estado.lunacionProgresada = { cual: esLNPpre(estado.modo) ? 'prenatal' : 'actual', salto: 0 };
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = leerFormulario();
    if (typeof datos === 'string') return mostrarError(datos);
    if (form.elements.tipo.value !== 'natal' && form.elements.fechaT.value.trim() && !fechaIso(form.elements.fechaT.value.trim())) {
        return mostrarError('Revisá la fecha del tránsito: tiene que ser día, mes y año, por ejemplo 01/11/2026.');
    }
    if (esDeDos(form.elements.tipo.value) && !estado.pareja?.datos) {
        abrirVentanaPareja(true);
        return mostrarError('Elegí a la otra persona: hacen falta las dos cartas.');
    }
    mostrarError('');
    modoDelFormulario();
    estado.datos = datos;
    // El lugar del campo de arriba es para la carta que se esta
    // calculando: se le pega, y no lo hereda ninguna otra.
    if (lugarRS && (esRS(estado.modo) || esRL(estado.modo))) pegarLugar(esRL(estado.modo) ? 'rl' : 'rs', lugarRS);
    estado.seleccion = [];
    await calcular({ nueva: true });
});

// ---------- Calculo ----------

// El huso de cada zona vive en su propio archivo y se baja cuando hace
// falta. Sin el, el calculo igual sale: se usa Intl.
configurarHusos((archivo) =>
    fetch(import.meta.env.BASE_URL + 'husos/' + archivo).then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
    }));

async function calcular({ nueva = false } = {}) {
    const d = datosVista();
    await cargarZona(d.lugar.zona);
    estado.tz = localAUtc({ fecha: d.fecha, hora: d.hora }, d.lugar.zona, d.correccion, d.lugar.provincia);
    const opcion = estado.tz.opciones[d.eleccion] || estado.tz.opciones[0];

    $('#cargando').hidden = false;
    try {
        estado.carta = await calcularEnWorker({
            utc: opcion.utc, lat: d.lugar.lat, lon: d.lugar.lon, ajustes: estado.ajustes
        });
    } catch (err) {
        $('#cargando').hidden = true;
        mostrarError('No pudimos calcular la carta. Revisá los datos y volvé a probar.');
        console.error(err);
        return;
    }
    if (esDR(estado.modo)) await calcularDraconica();
    if (estado.modo === 'transitos' || esDRT(estado.modo)) await calcularTransitos();
    if (esLNsola(estado.modo)) await ajustarALunacion();
    if (esMomento(estado.modo)) await calcularCartaDelMomento();
    if (estado.modo === 'calendario') await calcularCalendario();
    if (estado.modo === 'efemerides') await calcularEfemerides();
    if (esRS(estado.modo)) await calcularRevolucionSolar();
    if (esPR(estado.modo)) await calcularProgresion();
    if (esRL(estado.modo)) await calcularReubicacion();
    if (esLN(estado.modo)) await calcularLunacion();
    if (esLNP(estado.modo)) await calcularLunacionProgresada();
    if (esSIN(estado.modo)) await calcularSinastria();
    if (esCOM(estado.modo)) await calcularCompuesta();
    if (esTriple(estado.modo)) await calcularTriple();
    $('#cargando').hidden = true;
    guardarDatos();
    pintar();
    pintarBotonGuardar();

    if (nueva) {
        evento('carta_calculada', {
            tipo: estado.modo,
            sistema_casas: estado.ajustes.casas,
            orbes_modificados: orbesModificados(estado.ajustes),
            huso_corregido: Boolean(d.correccion)
        });
        // Para el aviso de instalar: no sale en frio, hace falta esto y una
        // segunda senal de que la calculadora le sirve.
        senal('carta');
        $('#huso').open = false;
        $('#aviso-carta').hidden = true;
        form.hidden = true;
        $('.intro').hidden = true;
        $('#mis-cartas').hidden = true;
        $('#ahora-inicio').hidden = true;
        $('#resultado').hidden = false;
        $('#resultado').scrollIntoView({ block: 'start' });
    }
}

// ---------- Pintado ----------

// liviano: durante la animacion se saltean las partes caras o que piden
// red (interpretaciones, panel de ajustes, panel del huso). Al parar se
// hace un pintar() completo.
function pintar({ liviano = false } = {}) {
    const d = datosVista();
    const carta = estado.carta;
    const corrida = animando() && (d.fecha !== estado.datos.fecha || d.hora !== estado.datos.hora);
    const dosNombres = () => `${d.nombre || 'una carta'} y ${estado.pareja?.datos?.nombre || 'la otra'}`;
    $('#titulo-carta').textContent = (esSIN(estado.modo) && estado.pareja?.datos ? `Sinastría: ${dosNombres()}`
        : esCOM(estado.modo) && estado.pareja?.datos ? `Carta compuesta: ${dosNombres()}`
            : d.nombre ? `Carta de ${d.nombre}` : 'La carta') +
        (corrida ? ' · momento animado' : '');
    const [a, m, dia] = d.fecha.split('-');
    const sistema = SISTEMAS_CASAS.find((s) => s.id === estado.ajustes.casas)?.nombre;
    $('#resumen-datos').innerHTML = `${dia}/${m}/${a}, ${escapar(d.hora)} h · ` +
        `${escapar(d.lugar.manual ? `${d.lugar.lat.toFixed(4)}, ${d.lugar.lon.toFixed(4)}` : descripcionLugar(d.lugar))}` +
        ` · Casas ${sistema}`;

    pintarControlesTransito();
    if (!liviano) $('#huso-contenido').innerHTML = panelHuso(estado.tz, d.eleccion);
    pintarAdvertencia();
    pintarEsquinas(sistema);
    pintarFichasImpresion(sistema);

    pintarRueda();
    pintarAvisoLunacion();
    const conTransitos = transitosDeLaVista();
    const { sola, externa } = cartasVista();
    const nombresSin = () => ({ nombreAfuera: nombrePareja(), nombreAdentro: nombreAdentro() });
    const anillos = anillosDeLaVista();
    $('#tabla-posiciones').innerHTML = anillos.length
        ? tablaPosiciones(carta) + anillos.map((x) => tablaPosicionesAnillo(x, carta, x.prefijo)).join('')
        : conTransitos ? tablaPosicionesTransito(estado.transitos, adentroDeLaVista())
        : sola ? tablaPosiciones(sola)
            : externa && esSIN(estado.modo) ? tablaPosicionesSinastria(externa, carta, nombresSin())
                : externa ? tablaPosicionesRevolucion(externa, carta, etiquetaExterna())
                    : tablaPosiciones(carta);
    const prANatal = externa && esPR(estado.modo) && estado.progresion?.resultado?.aspectosNatal;
    const drANatal = externa && esDR(estado.modo) && estado.draconica?.aspectosNatal;
    $('#tabla-aspectos').innerHTML = anillos.length
        ? tablaAspectos(carta) + anillos.map((x) => tablaAspectosANatal(x.aspectosNatal || [], x.nombre)).join('')
        : conTransitos ? tablaAspectosTransito(estado.transitos, adentroDeLaVista())
        : prANatal ? tablaAspectosANatal(prANatal, 'Progresión')
        : drANatal ? tablaAspectosANatal(drANatal, 'Dracónica')
        : externa && esSIN(estado.modo) && estado.sinastria ? tablaAspectosANatal(estado.sinastria.aspectos, nombrePareja())
        : sola || externa ? tablaAspectos(sola || externa)
        : tablaAspectos(carta);
    $('#tabla-casas').innerHTML = externa && esSIN(estado.modo)
        ? tablaCasasSinastria(externa, carta, nombresSin())
        : tablaCasas(sola || externa || carta);
    if (liviano) return;
    if (ajustesAbiertos()) pintarPanelAjustes();
    pintarInterpretaciones();
}

// Que aspectos esta dibujando la rueda doble. Mirandola no se distingue
// (las lineas salen iguales) y hasta ahora la unica manera de saberlo era
// abrir los ajustes y acordarse de lo que decia el selector. Va debajo de
// los datos de la esquina derecha, con el camino a donde se cambia.
function leyendaAspectosTransito() {
    if (!transitosDeLaVista()) return '';
    const deLaNatal = estado.ajustes.graficaTransitos === 'natal';
    return '<span class="leyenda-aspectos">'
        + (deLaNatal ? 'Los aspectos graficados son los de la carta natal. '
            : 'Los aspectos graficados son los de los tránsitos a la carta natal. ')
        + '<button type="button" data-accion="abrir-ajustes" data-seccion="ajustes-orbes">Cambialo acá</button>'
        + '</span>';
}

// Datos en las esquinas de la rueda, como en Solar Fire: nacimiento a la
// izquierda; huso, coordenadas y casas a la derecha, con el acceso al
// panel del huso (y el aviso, si hay que revisarlo).
function pintarEsquinas(sistema) {
    const d = datosVista();
    const o = estado.tz.opciones[d.eleccion] || estado.tz.opciones[0];
    const [a, m, dia] = d.fecha.split('-');
    const l = d.lugar;
    // Renglones cortos: mas abajo la rueda deja menos lugar en la esquina.
    const renglonesLugar = (x) => x.manual ? ['Coordenadas', 'a mano'] : [x.nombre, x.provincia, x.paisNombre].filter(Boolean);
    const renglon = (t, clase = '') => t ? `<span class="${clase}">${escapar(t)}</span>` : '';
    // El huso no se anuncia como un problema: va una pregunta tranquila
    // debajo, que lleva al panel de abajo para cambiarlo. La alarma
    // desconcertaba a quien no tenia por que dudar de su hora.
    const botonHuso = `<button type="button" class="huso-engranaje" data-accion="editar-huso" `
        + `aria-label="Ajustar el huso horario" title="Ajustar el huso horario">${ENGRANAJE(13)}</button>`;
    // Entre el huso y la roldanita, cuando hay algo que avisar. Es lo unico
    // que se ve sin abrir el panel del huso, que esta oculto hasta que
    // alguien lo abre.
    const triangulo = trianguloHuso(estado.tz, d.eleccion);
    const verano = o.verano === null ? '' : o.verano ? `verano +${duracionTexto(o.verano)}` : 'sin horario de verano';
    const { sola, externa } = cartasVista();
    const otra = sola || externa;
    const coords = (x) => renglon(`${coordTexto(x.lat, 'N', 'S')} ${coordTexto(x.lon, 'E', 'O')}`);
    // El nombre arriba de todo a la izquierda (en pantalla completa es lo
    // unico que dice de quien es la carta).
    const nombre = renglon(d.nombre, 'nombre-esquina');
    $('.cambiar-carta').hidden = !guardadas.length;
    // El acceso a los ajustes va en todas las vistas, al pie de la esquina
    // de la derecha (debajo del huso, las coordenadas y las casas).

    // Los ajustes y la pantalla completa, al pie de la esquina derecha:
    // debajo del huso, las coordenadas y las casas.
    const acciones = leyendaAspectosTransito() + '<span class="acciones-esquina">'
        + `<button type="button" data-accion="abrir-ajustes" aria-label="Ajustes del cálculo" title="Ajustes del cálculo">${PERILLAS(17)}</button>`
        + (instalable() ? `<button type="button" data-instalar="abrir" data-desde="esquina" aria-label="Instalar la calculadora" title="Instalar la calculadora">${INSTALAR(17)}</button>` : '')
        + `<button type="button" data-completa="entrar" aria-label="Ver en pantalla completa" title="Pantalla completa">${COMPLETA(17)}</button>`
        + '</span>';
    const poner = (izq, der) => {
        $('#esquina-izq').innerHTML = [nombre, ...izq].join('');
        $('#esquina-der').innerHTML = [...der, acciones].join('');
    };
    // La natal: el huso se edita tocando el UTC (o desde la Carta Natal).
    const natal = (titulo = 'Carta Natal') => [
        renglon(titulo, 'titulo-esquina'), renglon(`${dia}/${m}/${a}`, 'principal'),
        `<span class="principal linea-huso">${escapar(d.hora)} h (<button type="button" class="enlace-huso" data-accion="editar-huso">${utcTexto(o.total)}</button>)${triangulo}</span>`,
        ...renglonesLugar(l).map((t) => renglon(t))
    ];

    if (otra && esCOM(estado.modo) && estado.pareja?.datos) {
        // La compuesta no tiene fecha ni lugar: son las dos personas.
        const b = estado.pareja.datos;
        const [ba, bm, bd] = b.fecha.split('-');
        poner([renglon('Carta compuesta', 'titulo-esquina'), renglon('Puntos medios'),
            renglon(d.nombre || 'Carta de adentro', 'principal'), renglon(`${dia}/${m}/${a}`),
            renglon(b.nombre || 'La otra persona', 'principal'), renglon(`${bd}/${bm}/${ba}`)],
        [renglon(sistema), '<button type="button" data-accion="cambiar-pareja">Cambiar</button>']);
        return;
    }
    if (otra && esSIN(estado.modo) && estado.pareja?.datos) {
        // Las dos personas, como en Solar Fire: la de adentro a la
        // izquierda y la de afuera a la derecha.
        const b = estado.pareja.datos;
        const [ba, bm, bd] = b.fecha.split('-');
        poner([renglon('Carta de adentro', 'leyenda'), ...natal()],
            [renglon('Carta de afuera', 'leyenda'),
                renglon(b.nombre || 'La otra persona', 'nombre-esquina'),
                renglon(`${bd}/${bm}/${ba}`, 'principal'), renglon(`${b.hora} h`, 'principal'),
                ...renglonesLugar(b.lugar).map((t) => renglon(t)),
                '<button type="button" data-accion="cambiar-pareja">Cambiar</button>',
                '<button type="button" data-accion="invertir-sinastria">Invertir</button>']);
        return;
    }
    if (esTriple(estado.modo)) {
        // La natal a la izquierda, y a la derecha que hay en cada anillo
        // con su Ascendente y su Medio Cielo, como hace astro.com: los
        // ejes de los anillos no se dibujan, se anotan al costado.
        const ejes = (x) => (x?.angulos || []).map((g) =>
            renglon(`${NOMBRE_PUNTO[g.id]} ${x.sigla} ${gradoMin(g)} ${NOMBRE_SIGNO[g.signo]}`));
        const anillo = (x, donde) => (x
            ? [renglon(`${donde}: ${x.nombre}`, 'leyenda'), ...ejes(x)]
            : [renglon(`${donde}: sin datos`, 'leyenda')]);
        const [ra, rb] = estado.triple?.datos || [];
        poner([renglon('Carta de adentro', 'leyenda'), ...natal()],
            [...anillo(ra, 'Medio'), ...anillo(rb, 'Afuera'), renglon(sistema)]);
        return;
    }
    if (otra && esRS(estado.modo)) {
        const rs = momentoRevolucionLocal();
        const revo = [
            renglon(`Revolución solar ${estado.revolucion.anio}`, 'titulo-esquina'),
            renglon(rs.fecha, 'principal'), renglon(`${rs.hora} h (${utcTexto(rs.huso)})`, 'principal'),
            ...renglonesLugar(rs.lugar).map((t) => renglon(t))
        ];
        const cambiar = '<button type="button" data-accion="cambiar-lugar-rs">Cambiar lugar</button>';
        // Combinada: la natal adentro (izquierda) y la revolucion afuera
        // (derecha), como en Solar Fire. Sola: la revolucion y su lugar.
        if (externa) poner([renglon('Carta de adentro', 'leyenda'), ...natal()], [renglon('Carta de afuera', 'leyenda'), ...revo, cambiar]);
        else poner(revo, [coords(rs.lugar), renglon(sistema), cambiar]);
        return;
    }
    if (otra && esRL(estado.modo)) {
        // El mismo instante del nacimiento, en otro lugar: su hora local ahi.
        const rl = momentoReubicacionLocal();
        poner([renglon('Carta relocalizada', 'titulo-esquina'), renglon(rl.fecha, 'principal'),
            renglon(`${rl.hora} h (${utcTexto(rl.huso)})`, 'principal'), ...renglonesLugar(rl.lugar).map((t) => renglon(t))],
        [coords(rl.lugar), renglon(sistema), '<button type="button" data-accion="cambiar-lugar-rs">Cambiar lugar</button>']);
        return;
    }
    if (esMomento(estado.modo) && otra && estado.delMomento) {
        const mm = momentoDelMomento();
        const ahora = esAhora(estado.modo);
        poner([renglon(tituloMomento(), 'titulo-esquina'),
            renglon(mm.fecha, 'principal'), renglon(`${mm.hora} h (${utcTexto(mm.huso)})`, 'principal'),
            ...renglonesLugar(mm.lugar).map((x) => renglon(x))],
        [renglon(ahora ? '' : 'Carta del día', 'leyenda'),
            renglon(ahora ? '' : textoNodoDe(otra)),
            coords(mm.lugar), renglon(sistema),
            '<button type="button" data-accion="cambiar-lugar-rs">Cambiar lugar</button>']);
        return;
    }
    if (esDRT(estado.modo) && otra) {
        const t = estado.transito;
        poner([renglon('Carta dracónica', 'titulo-esquina'), renglon(textoNodoDraconica(), 'principal'),
            renglon(`${dia}/${m}/${a}`), renglon(d.hora + ' h'), ...renglonesLugar(l).map((x) => renglon(x))],
        [renglon('Tránsitos dracónicos', 'titulo-esquina'),
            renglon(t ? t.fecha.split('-').reverse().join('/') : '', 'principal'),
            renglon(t ? t.hora + ' h' : '', 'principal'),
            renglon('Desde el Nodo del día'), renglon(sistema)]);
        return;
    }
    if (otra && esDR(estado.modo)) {
        const dr = [renglon('Carta dracónica', 'titulo-esquina'), renglon(textoNodoDraconica(), 'principal')];
        if (externa) poner([renglon('Carta de adentro', 'leyenda'), ...natal()], [renglon('Carta de afuera', 'leyenda'), ...dr]);
        else poner([...dr, renglon(`${dia}/${m}/${a}`), renglon(`${d.hora} h`), ...renglonesLugar(l).map((t) => renglon(t))], [renglon(sistema)]);
        return;
    }
    if (otra && esLNP(estado.modo) && laLunacionProg()) {
        const l = laLunacionProg();
        const [cuando, edad] = textoLunacionProg();
        poner([renglon(tituloLunacionProg(), 'titulo-esquina'), renglon(cuando, 'principal'), renglon(edad, 'principal'),
            renglon(`${gradoMin(l)} de ${NOMBRE_SIGNO[l.signo]}`), renglon(`En la casa ${l.casa} natal`)],
        [...natal('Natal'), renglon(sistema)]);
        return;
    }
    if (otra && esPR(estado.modo)) {
        const pr = [renglon('Progresiones', 'titulo-esquina'), ...textoProgresion().map((t) => renglon(t, 'principal'))];
        if (externa) poner([renglon('Carta de adentro', 'leyenda'), ...natal()], [renglon('Carta de afuera', 'leyenda'), ...pr]);
        else poner(pr, natal('Natal'));
        return;
    }
    $('#esquina-izq').innerHTML = [
        nombre, renglon(`${dia}/${m}/${a}`, 'principal'), renglon(`${d.hora} h`, 'principal'), ...renglonesLugar(l).map((t) => renglon(t))
    ].join('');
    $('#esquina-der').innerHTML = [
        `<span class="principal linea-huso">${escapar([utcTexto(o.total), d.correccion ? 'corregido a mano' : '']
            .filter(Boolean).join(' · '))}${triangulo}${botonHuso}</span>`,
        renglon(`${coordTexto(l.lat, 'N', 'S')} ${coordTexto(l.lon, 'E', 'O')}`),
        renglon(sistema),
        acciones
    ].join('');
}

// Fichas de la hoja impresa, como las de Solar Fire: nombre, que carta es,
// fecha, hora con su zona horaria, lugar y coordenadas; y debajo, como se
// calculo (geocentrica, tropical, sistema de casas, nodo real). Con
// otra carta (revolucion, progresiones, transitos), su ficha a la derecha.
function pintarFichasImpresion(sistema) {
    const d = datosVista();
    const o = estado.tz.opciones[d.eleccion] || estado.tz.opciones[0];
    const linea = (t, clase = '') => (t ? `<span${clase ? ` class="${clase}"` : ''}>${escapar(t)}</span>` : '');
    const lugar = (l) => (l.manual ? ['Coordenadas a mano'] : [[l.nombre, l.provincia, l.paisNombre].filter(Boolean).join(', ')]);
    const coords = (l) => `${coordTexto(l.lat, 'N', 'S')} ${coordTexto(l.lon, 'E', 'O')}`;
    const fecha = (iso) => iso.split('-').reverse().join('/');
    const calculo = ['Geocéntrica', esDR(estado.modo) || esTRD(estado.modo) ? 'Dracónica' : 'Tropical', sistema, 'Nodo real']
        .map((t) => linea(t, 'calculo')).join('');
    const natal = (titulo) => [
        linea(d.nombre, 'nombre'), linea(titulo), linea(fecha(d.fecha)), linea(`${d.hora} ${utcTexto(o.total)}`),
        ...lugar(d.lugar).map((t) => linea(t)), linea(coords(d.lugar))
    ];
    const { sola, externa } = cartasVista();
    let izq = natal('Carta Natal');
    let der = [];
    if ((sola || externa) && esRS(estado.modo)) {
        const rs = momentoRevolucionLocal();
        const revo = [linea(`Revolución Solar ${estado.revolucion.anio}`), linea(rs.fecha), linea(`${rs.hora} ${utcTexto(rs.huso)}`),
            ...lugar(rs.lugar).map((t) => linea(t)), linea(coords(rs.lugar))];
        if (externa) der = revo;
        else izq = [linea(d.nombre, 'nombre'), ...revo];
    } else if (sola && esCOM(estado.modo) && estado.pareja?.datos) {
        const b = estado.pareja.datos;
        izq = [linea('Carta compuesta'), linea('Puntos medios'),
            linea(d.nombre || 'Carta de adentro', 'nombre'), linea(fecha(d.fecha)),
            linea(b.nombre || 'La otra persona', 'nombre'), linea(fecha(b.fecha))];
    } else if (externa && esSIN(estado.modo) && estado.pareja?.datos) {
        const b = estado.pareja.datos;
        const o2 = estado.pareja.tz ? (estado.pareja.tz.opciones[b.eleccion] || estado.pareja.tz.opciones[0]) : null;
        der = [linea(b.nombre || 'La otra persona', 'nombre'), linea('Carta de afuera'), linea(fecha(b.fecha)),
            linea(`${b.hora}${o2 ? ' ' + utcTexto(o2.total) : ''}`),
            ...lugar(b.lugar).map((t) => linea(t)), linea(coords(b.lugar))];
    } else if ((sola || externa) && esPR(estado.modo)) {
        const [al, edad] = textoProgresion();
        const pr = [linea('Progresiones secundarias'), linea(al), linea(edad)];
        if (externa) der = pr;
        else izq = [linea(d.nombre, 'nombre'), ...pr, ...lugar(d.lugar).map((t) => linea(t)), linea(coords(d.lugar))];
    } else if ((sola || externa) && esRL(estado.modo)) {
        const rl = momentoReubicacionLocal();
        izq = [linea(d.nombre, 'nombre'), linea('Carta relocalizada'), linea(rl.fecha), linea(`${rl.hora} ${utcTexto(rl.huso)}`),
            ...lugar(rl.lugar).map((t) => linea(t)), linea(coords(rl.lugar))];
        der = [linea('Nacimiento'), linea(fecha(d.fecha)), linea(`${d.hora} ${utcTexto(o.total)}`), ...lugar(d.lugar).map((t) => linea(t))];
    } else if (esMomento(estado.modo) && sola && estado.delMomento) {
        const mm = momentoDelMomento();
        const ahora = esAhora(estado.modo);
        izq = [linea(d.nombre, 'nombre'), linea(tituloMomento()),
            ...(ahora ? [] : [linea(textoNodoDe(sola))]),
            linea(mm.fecha), linea(`${mm.hora} ${utcTexto(mm.huso)}`),
            ...lugar(mm.lugar).map((t) => linea(t)), linea(coords(mm.lugar))];
    } else if (esDRT(estado.modo) && sola) {
        izq = [linea(d.nombre, 'nombre'), linea('Carta dracónica'), linea(textoNodoDraconica()),
            linea(fecha(d.fecha)), linea(`${d.hora} ${utcTexto(o.total)}`),
            ...lugar(d.lugar).map((t) => linea(t)), linea(coords(d.lugar))];
        if (estado.transito) {
            der = [linea('Tránsitos dracónicos'), linea(fecha(estado.transito.fecha)),
                linea(`${estado.transito.hora} h`), linea('Desde el Nodo del día')];
        }
    } else if ((sola || externa) && esDR(estado.modo)) {
        const dr = [linea('Carta dracónica'), linea(textoNodoDraconica())];
        if (externa) der = dr;
        else izq = [linea(d.nombre, 'nombre'), ...dr, linea(fecha(d.fecha)), linea(`${d.hora} ${utcTexto(o.total)}`),
            ...lugar(d.lugar).map((t) => linea(t)), linea(coords(d.lugar))];
    } else if (sola && esLNP(estado.modo) && laLunacionProg()) {
        const l = laLunacionProg();
        const [cuando, edad] = textoLunacionProg();
        izq = [linea(d.nombre, 'nombre'), linea(tituloLunacionProg()), linea(cuando), linea(edad),
            ...lugar(d.lugar).map((t) => linea(t)), linea(coords(d.lugar))];
        der = [linea('Nacimiento'), linea(fecha(d.fecha)), linea(`${d.hora} ${utcTexto(o.total)}`),
            linea(`${gradoMin(l)} de ${NOMBRE_SIGNO[l.signo]}`), linea(`En la casa ${l.casa} natal`)];
    } else if (esLN(estado.modo) && laLunacion()) {
        const ln = momentoLunacionLocal();
        der = [linea(tituloLunacion()), linea(fecha(ln.fecha)), linea(`${ln.hora} h`), linea(`En la casa ${laLunacion().casa}`)];
    } else if (estado.modo === 'transitos' && estado.transito) {
        der = [linea('Tránsitos'), linea(fecha(estado.transito.fecha)), linea(`${estado.transito.hora} h`)];
    }
    $('#ficha-izq').innerHTML = izq.join('') + calculo;
    $('#ficha-der').innerHTML = der.join('');
}

// Los datos de las esquinas no pisan la rueda: si hace falta (en el
// celular), la rueda baja lo justo y los primeros renglones quedan arriba;
// el resto va por el triangulito del costado. La rueda no se achica.
function acomodarEsquinas() {
    const fig = $('.figura-rueda');
    const svg = $('#rueda svg');
    if (!svg || fig.hidden) return;
    fig.style.paddingTop = '0px';
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    const cx = r.left + r.width / 2;
    const cy0 = r.top + r.height / 2;
    const radio = r.width * 300 / 664; // borde de la rueda con sus marcas
    const renglones = [...document.querySelectorAll('#esquina-izq > *, #esquina-der > *')]
        .map((el) => el.getBoundingClientRect()).filter((b) => b.width);
    const pisa = (p) => renglones.some((b) => {
        const cy = cy0 + p;
        const x = Math.min(Math.max(cx, b.left), b.right);
        const y = Math.min(Math.max(cy, b.top), b.bottom);
        return Math.hypot(x - cx, y - cy) < radio;
    });
    let p = 0;
    while (p < 240 && pisa(p)) p += 2;
    fig.style.paddingTop = p + 'px';
}
const acomodarLuego = () => requestAnimationFrame(acomodarEsquinas);

// Pantalla completa: la rueda con sus esquinas ocupa toda la pantalla. Con
// el modo del navegador si lo hay; si no (Safari en el iPhone), la figura
// se agranda sobre la pagina.
const enCompleta = () => document.fullscreenElement === $('.figura-rueda') || $('.figura-rueda').classList.contains('completa');
async function pantallaCompleta(entrar) {
    const fig = $('.figura-rueda');
    if (entrar) {
        evento('pantalla_completa', {});
        try {
            if (!fig.requestFullscreen) throw new Error('sin pantalla completa');
            await fig.requestFullscreen({ navigationUI: 'hide' });
        } catch {
            fig.classList.add('completa');
            document.body.classList.add('sin-scroll');
        }
    } else {
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
        fig.classList.remove('completa');
        document.body.classList.remove('sin-scroll');
    }
    ubicarBarraAnimacion();
    acomodarLuego();
}
document.addEventListener('fullscreenchange', () => {
    ubicarBarraAnimacion();
    acomodarLuego();
});
// Panel de pantalla completa: otra carta de "Mis cartas" y las vistas
// (todas menos el calendario, que no tiene rueda). Con mouse, la vista
// cambia al pasar por la palabra; tocando, al tocarla.
$('.figura-rueda').addEventListener('click', (e) => {
    const accion = e.target.closest('[data-completa]')?.dataset.completa;
    if (accion === 'salir') pantallaCompleta(false);
    else if (accion === 'entrar') pantallaCompleta(true);
    else if (accion === 'cartas') mostrarCartasCompleta($('.cartas-completa').hidden);
    else if (accion === 'animar') abrirAnimacion(!estado.animacion?.activa);
    const id = e.target.closest('[data-abrir-completa]')?.dataset.abrirCompleta;
    if (id) {
        mostrarCartasCompleta(false);
        abrirGuardada(guardadas.find((c) => c.id === id), { mismaVista: true, origen: 'pantalla-completa' });
    }
});
$('.selector-completa').addEventListener('change', (e) => cambiarModo(e.target.value));

function mostrarCartasCompleta(abrir) {
    $('.cartas-completa').hidden = !abrir;
    $('.cambiar-carta').setAttribute('aria-expanded', String(abrir));
    if (abrir) {
        $('.buscar-completa').value = '';
        pintarCartasCompleta();
        $('.buscar-completa').focus();
    }
}
function pintarCartasCompleta() {
    pintarSaltoCartas($('.buscar-completa'), $('.lista-completa'), 'data-abrir-completa');
}

// La lista para saltar a otra carta guardada. La usan el panel de pantalla
// completa y el menu de la cabecera del resultado; `attr` es el data- que
// lleva el id en cada boton. Lo que coincide con la busqueda se marca y la
// lista se corre hasta ahi (no se filtra: asi no se pierde el contexto).
function pintarSaltoCartas(buscar, lista, attr) {
    const r = buscarEnLista(guardadas.map((c) => c.nombre), buscar.value);
    const marcadas = new Set(r.coinciden);
    lista.innerHTML = guardadas.map((c, i) => `<li${marcadas.has(i) ? ' class="coincide"' : ''}>
        <button type="button" ${attr}="${escapar(c.id)}">${escapar(c.nombre || 'Sin nombre')}
        <span class="nota">${c.fecha.split('-').reverse().join('/')}${c.tipo && c.tipo !== 'natal' ? ' · ' + TIPOS[c.tipo] : ''}</span></button></li>`).join('');
    const li = lista.children[r.indice];
    lista.scrollTop = li ? li.offsetTop : 0;
}

// ---- Cambiar la carta desde la cabecera del resultado
// Aparece solo si hay mas de una carta guardada: cambia la carta sin volver
// a la primera pagina y se queda en la vista que estaba.
function actualizarCambiarCarta() {
    const caja = $('#cambiar-carta');
    if (!caja) return;
    caja.hidden = guardadas.length < 2;
    if (caja.hidden) abrirCambiarCarta(false);
}

// Ojo: la ventana de la otra persona usa la clase `lista-cambiar` para su
// estilo y esta antes en el documento, asi que todo lo de este menu se busca
// adentro de #cambiar-carta o se pinta en la lista equivocada.
const enCambiarCarta = (sel) => document.querySelector(`#cambiar-carta ${sel}`);

function abrirCambiarCarta(abrir) {
    $('#menu-cambiar-carta').hidden = !abrir;
    enCambiarCarta('.abrir-cambiar').setAttribute('aria-expanded', String(abrir));
    if (abrir) {
        enCambiarCarta('.buscar-cambiar').value = '';
        pintarSaltoCartas(enCambiarCarta('.buscar-cambiar'), enCambiarCarta('.lista-cambiar'), 'data-abrir-cabecera');
        enCambiarCarta('.buscar-cambiar').focus();
    }
}

$('#cambiar-carta').addEventListener('click', (e) => {
    if (e.target.closest('.abrir-cambiar')) {
        abrirCambiarCarta($('#menu-cambiar-carta').hidden);
        return;
    }
    const id = e.target.closest('[data-abrir-cabecera]')?.dataset.abrirCabecera;
    if (id) {
        abrirCambiarCarta(false);
        abrirGuardada(guardadas.find((c) => c.id === id), { mismaVista: true, origen: 'cabecera' });
    }
});
enCambiarCarta('.buscar-cambiar').addEventListener('input', () =>
    pintarSaltoCartas(enCambiarCarta('.buscar-cambiar'), enCambiarCarta('.lista-cambiar'), 'data-abrir-cabecera'));
enCambiarCarta('.buscar-cambiar').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    enCambiarCarta('.lista-cambiar .coincide button')?.click();
});
// Se cierra al tocar afuera o con Escape.
document.addEventListener('click', (e) => {
    if (!$('#menu-cambiar-carta').hidden && !e.target.closest('#cambiar-carta')) abrirCambiarCarta(false);
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#menu-cambiar-carta').hidden) abrirCambiarCarta(false);
});
$('.buscar-completa').addEventListener('input', pintarCartasCompleta);
$('.buscar-completa').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    $('.lista-completa .coincide button')?.click();
});
// Escape cierra de adentro hacia afuera: primero suelta los planetas
// elegidos y, si no hay ninguno, sale de pantalla completa.
document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (soltarSeleccion()) return;
    if ($('.figura-rueda').classList.contains('completa')) pantallaCompleta(false);
});
window.addEventListener('resize', acomodarLuego);
document.fonts?.ready.then(acomodarLuego);

// Cambiar el lugar de la revolucion sin volver a la primera pagina.
$('.figura-rueda').addEventListener('click', (e) => {
    if (e.target.closest('[data-accion="cambiar-pareja"]')) { abrirVentanaPareja(true); return; }
    if (e.target.closest('[data-accion="invertir-sinastria"]')) { invertirSinastria(); return; }
    if (!e.target.closest('[data-accion="cambiar-lugar-rs"]')) return;
    const panel = $('#panel-lugar-rs');
    panel.hidden = false;
    panel.scrollIntoView({ block: 'center', behavior: 'smooth' });
    $('#lugar-rs-nuevo').focus();
});
conectarBuscador($('#lugar-rs-nuevo'), $('#sugerencias-rs-nuevo'), async (l) => {
    if (!l) return;
    const rl = esRL(estado.modo);
    const ahora = esAhora(estado.modo);
    if (!ahora && (rl ? !estado.reubicacion : !estado.revolucion)) return;
    if (ahora) guardarLugarAhora(l);
    else {
        (rl ? estado.reubicacion : estado.revolucion).lugar = l;
        // Queda pegado a esta carta y a esta vista. Antes se escribia en
        // la variable del formulario, y de ahi se lo llevaba puesto la
        // carta que se abriera despues.
        pegarLugar(rl ? 'rl' : 'rs', l);
    }
    $('#lugar-rs-nuevo').value = '';
    $('#panel-lugar-rs').hidden = true;
    estado.seleccion = [];
    await (ahora ? calcularCartaDelMomento() : rl ? calcularReubicacion() : calcularRevolucionSolar());
    pintar();
    $('.figura-rueda').scrollIntoView({ block: 'start', behavior: 'smooth' });
}, conRespaldo($('#lugar-rs-nuevo'), $('#sugerencias-rs-nuevo')));

// El "?" de al lado de "¿Dónde naciste?": abre y cierra la ayuda.
document.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-ayuda="lugar"]');
    if (!boton) return;
    const caja = $('#ayuda-lugar');
    caja.hidden = !caja.hidden;
    boton.setAttribute('aria-expanded', String(!caja.hidden));
    if (!caja.hidden) caja.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});

// El engranaje vive en la cabecera: entra a los ajustes desde cualquier
// lado, tambien antes de calcular. Por eso el enganche va en el documento
// y no en la rueda, que es donde esta el otro acceso.
document.addEventListener('click', (e) => {
    const aAjustes = e.target.closest('[data-accion="abrir-ajustes"]');
    if (aAjustes) abrirAjustes(aAjustes.dataset.seccion || null);
});

// La roldanita de los avisos, que esta en dos lugares: adentro del panel
// del huso y adentro del globo del triangulito de la esquina de la rueda.
// El panel esta oculto hasta que se lo abre, asi que primero se abre y
// recien despues se busca el corrector para ir hasta el.
function irAlCorrectorDelHuso() {
    $('#huso').open = true;
    const sel = $('#huso-contenido [name="huso-base"]');
    if (!sel) { $('#huso').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    sel.scrollIntoView({ block: 'center', behavior: 'smooth' });
    sel.focus({ preventScroll: true });
}

$('.figura-rueda').addEventListener('click', (e) => {
    // El engranaje de la esquina abre el panel; el de un aviso del globo
    // baja derecho hasta el corrector.
    if (e.target.closest('[data-accion="corregir-huso"]')) { irAlCorrectorDelHuso(); return; }
    if (!e.target.closest('[data-accion="editar-huso"]')) return;
    $('#huso').open = true;
    $('#huso').scrollIntoView({ block: 'start', behavior: 'smooth' });
});

// Si el resultado puede no ser fiel: aviso corto en la esquina de la
// rueda y el motivo completo dentro del panel del huso.
function pintarAdvertencia() {
    const tz = estado.tz;
    const o = tz.opciones[estado.datos.eleccion] || tz.opciones[0];
    let motivo = '';
    if (tz.estado === 'ambigua' || tz.estado === 'inexistente') {
        motivo = 'esa hora coincidió con un cambio de horario. Revisá el huso y elegí cuál corresponde.';
    } else if (tz.estado === 'manual') {
        motivo = '';
    } else if (tz.tentativo) {
        motivo = 'para nacimientos anteriores a 1970 el huso horario puede no ser exacto. Si el Ascendente o las casas no te cierran, revisá el huso.';
    } else if (o.verano === null) {
        motivo = 'para este país no tenemos el detalle histórico del huso horario y del horario de verano. Revisá que el huso sea el correcto.';
    }
    estado.motivoHuso = motivo;
    // Ya no se pinta un recuadro de alarma: el motivo lo cuenta el panel
    // del huso, que es donde se puede hacer algo al respecto.
    const caja = $('#advertencia-huso');
    caja.hidden = true;
    caja.innerHTML = '';
}

// Los datos del momento que se esta mirando: los del nacimiento, o los de
// la animacion si esta corriendo. estado.datos siempre guarda el original:
// es lo que se guarda en "Mis cartas" y en el dispositivo.
const animando = () => Boolean(estado.animacion?.activa);
const datosVista = () => (animando()
    ? { ...estado.datos, fecha: estado.animacion.fecha, hora: estado.animacion.hora }
    : estado.datos);

// Que se dibuja: la otra carta (revolucion o progresion) sola, o afuera
// de la natal.
function cartasVista() {
    const otra = esLNP(estado.modo) ? estado.lunacionProgresada?.resultado?.carta
        : esRS(estado.modo) ? estado.revolucion?.resultado?.carta
        : esPR(estado.modo) ? estado.progresion?.resultado?.carta
            : esRL(estado.modo) ? estado.reubicacion?.carta
                : esMomento(estado.modo) ? estado.delMomento?.carta
                    : esDR(estado.modo) ? estado.draconica?.carta
                        : esSIN(estado.modo) ? estado.pareja?.carta
                            : esCOM(estado.modo) ? estado.compuesta : null;
    return esSola(estado.modo) ? { sola: otra || null, externa: null } : { sola: null, externa: otra || null };
}
// Los aspectos que la carta de afuera le hace a la natal: la revolucion,
// la progresion y la draconica los traen cada una por su lado.
const aspectosExternaANatal = () => (esPR(estado.modo) ? estado.progresion?.resultado?.aspectosNatal || null
    : esDR(estado.modo) ? estado.draconica?.aspectosNatal || null
        : esRS(estado.modo) ? estado.revolucion?.resultado?.aspectosNatal || null
            : esSIN(estado.modo) ? estado.sinastria?.aspectos || null : null);
const etiquetaExterna = () => (esPR(estado.modo)
    ? { titulo: 'Progresión', sigla: 'PR', de: 'de la progresión' }
    : esDR(estado.modo) ? { titulo: 'Dracónica', sigla: 'DR', de: 'de la dracónica' }
        : esSIN(estado.modo) ? {
            titulo: nombrePareja(), sigla: 'af.',
            de: estado.pareja?.datos?.nombre ? `de ${estado.pareja.datos.nombre}` : 'de la carta de afuera'
        }
            : { titulo: 'Revolución', sigla: 'RS', de: 'de la revolución' });

// Quien entra en los aspectos entre dos cartas: lo elegido en "Puntos
// aspectados". El Ascendente y el Medio Cielo entran solo si estan
// prendidos ahi, tambien para recibir transitos. La regla vive en
// engine/aspects.js, que es de donde la leen tambien los motores.
const seAspecta = (id) => aspecta(estado.ajustes, id);
const pts = (c) => participantes(c, estado.ajustes);

function pintarRueda() {
    const transitos = transitosDeLaVista();
    const { sola, externa } = cartasVista();
    const anillos = anillosDeLaVista();
    const base = sola || estado.carta;
    $('#rueda').innerHTML = dibujarRueda(base, {
        nombres: NOMBRE_PUNTO, seleccion: estado.seleccion, anillos,
        clara: tema === 'claro', transitos, revolucion: externa, aspectosDe: estado.ajustes.graficaTransitos,
        aspectosCruzados: esSIN(estado.modo) ? estado.sinastria?.aspectos || null : null
    });
    acomodarLuego();
    pintarFiguras(base, { transitos, externa });
    const s = unico();
    const e = etiquetaExterna();
    $('#detalle-punto').innerHTML = estado.seleccion.length > 1
        ? detalleVarios(base, estado.seleccion, figuraElegida()?.nombre || null)
        : !s
        ? (anillos.length ? `Tocá un planeta natal (adentro) o de los anillos de afuera.`
            : transitos ? `Tocá un planeta ${adentroDeLaVista()} o en tránsito para ver sus aspectos.`
            : externa ? `Tocá un planeta ${e.de} (afuera) o natal (adentro).`
                : 'Tocá un planeta para ver sus aspectos aislados.')
        : s.startsWith('a-') || s.startsWith('b-')
            ? detalleAnillo(anillos[s.startsWith('a-') ? 0 : 1] || { puntos: [] }, estado.carta, s)
        : s.startsWith('r-') ? detalleRevolucion(externa, estado.carta, s, e.de, externa ? aspectosExternaANatal() : null)
        : s.startsWith('t-') ? detalleTransito(transitos, s, adentroDeLaVista())
            : transitos ? detalleNatalConTransitos(base, transitos, s, adentroDeLaVista())
                : detallePunto(base, s);
}

// El punto elegido, cuando hay uno solo: todo el detalle de siempre
// trabaja con un id suelto.
const unico = () => (estado.seleccion.length === 1 ? estado.seleccion[0] : null);

// ---------- Figuras de aspectos ----------
//
// Las configuraciones clasicas de la carta que se esta mirando. Tocar
// una elige sus puntos, y de ahi en mas es una seleccion de varias como
// cualquier otra: la rueda deja encendidos los aspectos que van de un
// elegido a otro y apaga el resto.
//
// Solo se muestran donde la rueda dibuja los aspectos de esa carta
// consigo misma. En una rueda doble el centro tiene los cruzados, asi
// que resaltar una figura de la de adentro no encenderia nada.
let figuras = [];

const mismoGrupo = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const figuraElegida = () => figuras.find((f) => mismoGrupo(f.puntos, estado.seleccion));

function pintarFiguras(base, { transitos, externa }) {
    const caja = $('#figuras');
    const propias = !externa && (!transitos || estado.ajustes.graficaTransitos === 'natal');
    figuras = propias && base ? figurasDe(base.aspectos || []) : [];
    caja.hidden = !figuras.length;
    if (!figuras.length) { caja.innerHTML = ''; return; }
    const elegida = figuraElegida();
    // Van cerradas: debajo de la rueda hay poco lugar y la mayoria de
    // las veces no se las esta buscando. Se mantiene abierto lo que la
    // persona haya abierto, y se abre solo si hay una figura elegida
    // (al volver de tocar una, tiene que verse cual quedo marcada).
    const abierto = caja.open || Boolean(elegida);
    // La flechita va al final, donde antes estaba la cuenta de figuras.
    caja.innerHTML = '<summary class="figuras-titulo">Figuras de aspectos'
        + '<span class="tri-figuras" aria-hidden="true">&#9656;</span></summary>'
        + '<div class="figuras-chapas">' + figuras.map((f, i) => `
        <button type="button" class="chapa-figura" data-figura="${i}" aria-pressed="${f === elegida}">
            <span>${escapar(f.nombre)}</span>
            ${f.puntos.map((id) => (G_PUNTOS[id]
                ? iconoSvg(G_PUNTOS[id], 15, NOMBRE_PUNTO[id] || id)
                : `<span class="sigla-punto">${escapar(NOMBRE_PUNTO[id] || id)}</span>`)).join('')}
        </button>`).join('') + '</div>';
    caja.open = abierto;
}

$('#figuras').addEventListener('click', (e) => {
    const b = e.target.closest('[data-figura]');
    if (!b) return;
    const f = figuras[Number(b.dataset.figura)];
    if (!f) return;
    // Volver a tocar la que ya estaba elegida la suelta.
    estado.seleccion = f === figuraElegida() ? [] : [...f.puntos];
    pintarRueda();
});

// ---------- Transitos ----------

const formTransito = $('#form-transito');
formTransito.elements.hh.innerHTML = opcionesNum(24).replace('<option value="">--</option>', '');
formTransito.elements.mm.innerHTML = opcionesNum(60).replace('<option value="">--</option>', '');
formTransito.elements.fecha.addEventListener('input', barrasFecha);

// momentoLocal (Date -> { fecha, hora } del dispositivo) y fechaDeTransito
// (la vuelta) viven en animacion.js, que tambien los usa para los pasos.

async function calcularTransitos() {
    estado.transito ||= momentoLocal(new Date());
    const t = fechaDeTransito(estado.transito);
    const utc = {
        anio: t.getUTCFullYear(), mes: t.getUTCMonth() + 1, dia: t.getUTCDate(),
        hora: t.getUTCHours(), minuto: t.getUTCMinutes()
    };
    // En la vista draconica, adentro va la draconica y afuera el cielo del
    // momento medido desde el Nodo de ese dia.
    const dr = esDRT(estado.modo);
    const base = dr ? estado.draconica?.carta : estado.carta;
    if (!base) { estado.transitos = null; return; }
    try {
        estado.transitos = await calcularEnWorker({
            tipo: 'transitos', utc, natal: base, ajustes: estado.ajustes,
            draconica: dr ? (estado.ajustes.nodoDraconica === 'medio' ? 'medio' : 'real') : null
        });
    } catch (err) {
        console.error(err);
        estado.transitos = null;
    }
}

function pintarControlesTransito() {
    const enTransitos = estado.modo === 'transitos' || esDRT(estado.modo) || esMomento(estado.modo)
        || usaAnillo('transitos');
    $('#selector-modo').value = estado.modo;
    $('.selector-completa').value = estado.modo;
    formTransito.hidden = !enTransitos;
    pintarCalendario();
    pintarEfemerides();
    pintarControlesRevolucion();
    pintarControlesProgresion();
    pintarControlesLunacion();
    pintarControlesLnp();
    pintarControlesSinastria();
    pintarControlesTriple();
    pintarControlesAnimacion();
    if (!enTransitos || !estado.transito) return;
    const f = formTransito.elements;
    if (document.activeElement !== f.fecha) f.fecha.value = estado.transito.fecha.split('-').reverse().join('/');
    [f.hh.value, f.mm.value] = estado.transito.hora.split(':');
    const offset = -fechaDeTransito(estado.transito).getTimezoneOffset() * 60;
    $('#nota-transito').textContent = `Fecha y hora de tu dispositivo (${utcTexto(offset)}).`;
}

// Con la rueda de tres hay que rehacer los dos anillos: el que cambio y
// el otro, porque su instantanea se toma al final de cada calculo.
const recalcularTransitoDeLaVista = () =>
    (esTriple(estado.modo) ? calcularTriple()
        : esMomento(estado.modo) ? calcularCartaDelMomento() : calcularTransitos());

async function cambiarTransito(nuevo) {
    estado.transito = nuevo;
    await recalcularTransitoDeLaVista();
    pintar();
}

// Menu de la pagina de la carta: cambia la vista al instante y queda
// elegido tambien en el de la primera pagina.
// Cambio de vista. Van de a uno: si se pide otro mientras se calcula (al
// pasar el mouse por el panel de pantalla completa), queda el ultimo.
let cambiandoModo = false;
let modoPendiente = null;
async function cambiarModo(modo) {
    if (cambiandoModo) {
        modoPendiente = modo;
        return;
    }
    cambiandoModo = true;
    try {
        await aplicarModo(modo);
    } finally {
        cambiandoModo = false;
    }
    if (modoPendiente) {
        const m = modoPendiente;
        modoPendiente = null;
        cambiarModo(m);
    }
}
$('#selector-modo').addEventListener('change', (e) => cambiarModo(e.target.value));

async function aplicarModo(modo) {
    $('#selector-modo').value = modo;
    ayudaDeVista(modo);
    if (modo === estado.modo) return;
    pararAnimacion();
    if (animando() && animable(modo) !== animable()) {
        if (animable() === 'carta') await cerrarYRestaurar();
        else estado.animacion.activa = false;
    }
    estado.modo = modo;
    form.elements.tipo.value = modo;
    tipoElegido();
    estado.seleccion = [];
    if (modo === 'transitos') {
        await calcularTransitos();
        evento('transitos_vistos', {});
    }
    if (esDRT(modo)) {
        await calcularDraconica();
        await calcularTransitos();
        evento('draconica_transitos_vista', {});
    }
    if (esMomento(modo)) {
        if (esLNsola(modo)) await ajustarALunacion();
        await calcularCartaDelMomento();
        evento(esLNsola(modo) ? 'lunacion_sola_vista'
            : esAhora(modo) ? 'astros_ahora_vista' : 'transitos_draconicos_vista', {});
    }
    if (esRS(modo)) {
        estado.revolucion ||= { anio: null, lugar: null };
        await calcularRevolucionSolar();
        evento('revolucion_vista', { sola: esSola(modo) });
    }
    if (esPR(modo)) {
        await calcularProgresion();
        evento('progresion_vista', { sola: esSola(modo) });
    }
    if (esRL(modo)) {
        estado.reubicacion ||= { lugar: null };
        await calcularReubicacion();
        evento('relocalizada_vista', {});
    }
    if (esDR(modo) && !esDRT(modo)) {
        await calcularDraconica();
        evento('draconica_vista', { sola: esSola(modo) });
    }
    if (esLN(modo)) {
        estado.lunacion ||= { referencia: momentoLocal(new Date()) };
        await calcularLunacion();
        evento('lunacion_vista', { tipo: laLunacion()?.tipo || 'ninguna' });
    }
    if (esLNP(modo)) {
        await calcularLunacionProgresada();
        evento('lunacion_progresada_vista', { cual: esLNPpre(modo) ? 'prenatal' : 'actual' });
    }
    if (esDeDos(modo)) {
        $('#cargando').hidden = false;
        if (esSIN(modo)) await calcularSinastria();
        else await calcularCompuesta();
        $('#cargando').hidden = true;
        if (!estado.pareja?.datos) abrirVentanaPareja(true);
        evento(esSIN(modo) ? 'sinastria_vista' : 'compuesta_vista', {});
    }
    if (esTriple(modo)) {
        estado.triple ||= tripleGuardado();
        $('#cargando').hidden = false;
        await calcularTriple();
        $('#cargando').hidden = true;
        evento('triple_vista', { a: estado.triple.a, b: estado.triple.b });
    }
    if (modo === 'calendario') {
        $('#cargando').hidden = false;
        await calcularCalendario();
        $('#cargando').hidden = true;
        evento('calendario_visto', { formato: cal.formato, carriles: carrilesTexto() });
    }
    if (modo === 'efemerides') {
        $('#cargando').hidden = false;
        await calcularEfemerides();
        $('#cargando').hidden = true;
        evento('efemerides_vistas', {});
    }
    pintar();
}

// ---------- Superponer 3 calculos ----------
//
// La natal va fija adentro, con sus casas y sus columnas, y los dos
// anillos de afuera se eligen. Cada anillo reusa el calculo que ya
// existe y sus controles de siempre: no hay un motor nuevo.
//
// De momento se eligen entre cuatro. La lunacion y la carta de la otra
// persona quedaron afuera porque sus controles (la fecha de referencia,
// el boton de invertir) estan atados a su propia vista; sumarlas es
// desatarlos primero.
const ANILLOS = [
    ['transitos', 'Tránsitos', 'Tr'],
    ['progresion', 'Progresiones', 'PR'],
    ['revolucion', 'Revolución Solar', 'RS'],
    ['draconica', 'Dracónica', 'DR']
];
const nombreAnillo = (cual) => ANILLOS.find(([id]) => id === cual)?.[1] || cual;
const siglaAnillo = (cual) => ANILLOS.find(([id]) => id === cual)?.[2] || '';

const TRIPLE_POR_DEFECTO = { a: 'progresion', b: 'transitos' };
function tripleGuardado() {
    try {
        const g = JSON.parse(localStorage.getItem('tucarta:triple'));
        const vale = (x) => ANILLOS.some(([id]) => id === x);
        if (g && vale(g.a) && vale(g.b)) return { a: g.a, b: g.b, datos: [null, null] };
    } catch {}
    return { ...TRIPLE_POR_DEFECTO, datos: [null, null] };
}

// Si uno de los dos anillos usa ese calculo: lo miran los controles,
// para mostrarse tambien en esta vista.
const usaAnillo = (cual) => esTriple(estado.modo)
    && (estado.triple?.a === cual || estado.triple?.b === cual);

// Lo que la rueda y las tablas necesitan de un anillo, ya desprendido de
// donde lo dejo su calculo. Se toma apenas termina cada uno porque dos
// calculos pueden compartir el mismo lugar en `estado`.
function instantaneaAnillo(cual, carta, aspectos = null) {
    if (!carta) return null;
    const puntos = carta.puntos || [];
    const angulos = carta.angulos || [];
    return {
        cual, puntos, angulos,
        nombre: nombreAnillo(cual), sigla: siglaAnillo(cual),
        cusps: carta.cusps || null,
        aspectosNatal: aspectos || calcularAspectos(
            pts({ puntos, angulos }), pts(estado.carta),
            { orbesPorAspecto: estado.ajustes.orbesTransito, aspectos: estado.ajustes.aspectosTransito })
    };
}

async function calcularAnillo(cual) {
    if (cual === 'transitos') {
        await calcularTransitos();
        // Los transitos ya traen sus aspectos a la natal, calculados en
        // el worker con los mismos orbes.
        return instantaneaAnillo(cual, estado.transitos, estado.transitos?.aspectos);
    }
    if (cual === 'progresion') {
        await calcularProgresion();
        return instantaneaAnillo(cual, estado.progresion?.resultado?.carta,
            estado.progresion?.resultado?.aspectosNatal);
    }
    if (cual === 'revolucion') {
        estado.revolucion ||= { anio: null, lugar: null };
        await calcularRevolucionSolar();
        return instantaneaAnillo(cual, estado.revolucion?.resultado?.carta,
            estado.revolucion?.resultado?.aspectosNatal);
    }
    if (cual === 'draconica') {
        await calcularDraconica();
        return instantaneaAnillo(cual, estado.draconica?.carta, estado.draconica?.aspectosNatal);
    }
    return null;
}

// Los dos, uno despues del otro: los transitos y la lunacion escriben en
// el mismo lugar de `estado`, asi que no pueden correr a la vez.
async function calcularTriple() {
    estado.triple ||= tripleGuardado();
    const t = estado.triple;
    t.datos = [await calcularAnillo(t.a), await calcularAnillo(t.b)];
}

// Los anillos listos para dibujar, de adentro hacia afuera.
function anillosDeLaVista() {
    if (!esTriple(estado.modo)) return [];
    return (estado.triple?.datos || []).map((d, i) => (d ? {
        ...d, prefijo: i === 0 ? 'a-' : 'b-',
        clase: i === 0 ? 'anillo-a' : 'anillo-b',
        etiqueta: ` en ${d.nombre.toLowerCase()}`
    } : null)).filter(Boolean);
}

function pintarControlesTriple() {
    const fila = $('#fila-anillos');
    fila.hidden = !esTriple(estado.modo);
    if (fila.hidden) return;
    const t = estado.triple || tripleGuardado();
    for (const [sel, cual] of [['#anillo-a', t.a], ['#anillo-b', t.b]]) {
        const s = $(sel);
        if (!s.options.length) {
            s.innerHTML = ANILLOS.map(([id, nombre]) => `<option value="${id}">${nombre}</option>`).join('');
        }
        s.value = cual;
    }
}

for (const [sel, clave] of [['#anillo-a', 'a'], ['#anillo-b', 'b']]) {
    $(sel).addEventListener('change', async (e) => {
        estado.triple ||= tripleGuardado();
        estado.triple[clave] = e.target.value;
        try {
            localStorage.setItem('tucarta:triple',
                JSON.stringify({ a: estado.triple.a, b: estado.triple.b }));
        } catch {}
        estado.seleccion = [];
        $('#cargando').hidden = false;
        await calcularTriple();
        $('#cargando').hidden = true;
        pintar();
    });
}

// Los aspectos van del anillo a la natal, igual que en los transitos: el
// punto "a" es el de afuera.
function detalleAnillo(anillo, natal, id) {
    const p = anillo.puntos.find((x) => x.id === id.slice(2));
    if (!p) return '';
    // Las dos casas: la natal, que es la rueda de adentro, y la del
    // propio anillo cuando la tiene (los transitos no).
    const casa = natal?.cusps ? casaDe(p.lon, natal.cusps.map((c) => c.lon)) : p.casa;
    const propia = anillo.cusps ? casaDe(p.lon, anillo.cusps.map((c) => c.lon)) : null;
    const asp = (anillo.aspectosNatal || [])
        .filter((a) => a.a === p.id)
        .map((a) => `${NOMBRE_ASPECTO[a.aspecto].toLowerCase()} a ${NOMBRE_PUNTO[a.b]} natal (${orbeTexto(a.orbe)})`);
    return `<strong>${NOMBRE_PUNTO[p.id]}</strong> en ${anillo.nombre.toLowerCase()}: `
        + `${gradoMin(p)} de ${NOMBRE_SIGNO[p.signo]}`
        + `${propia ? `, casa ${propia} ${anillo.sigla}` : ''}`
        + `${casa ? `, casa ${casa} natal` : ''}`
        + `${p.retro ? ', retrógrado' : ''}.`
        + (asp.length ? `<br><span class="nota">${asp.join(' · ')}</span>` : '');
}

// ---------- Relocalizacion y draconica ----------

// Relocalizada: el mismo instante del nacimiento en otro lugar (cambian el
// Ascendente, el Medio Cielo y las casas; los planetas quedan iguales).
async function calcularReubicacion() {
    estado.reubicacion ||= { lugar: null };
    const l = estado.reubicacion.lugar || lugarPegado('rl') || estado.datos.lugar;
    await cargarZona(l?.zona);
    const o = estado.tz.opciones[estado.datos.eleccion] || estado.tz.opciones[0];
    try {
        estado.reubicacion.carta = await calcularEnWorker({ utc: o.utc, lat: l.lat, lon: l.lon, ajustes: estado.ajustes });
    } catch (err) {
        console.error(err);
        estado.reubicacion.carta = null;
    }
}

// La hora del nacimiento en el lugar de la relocalizacion.
function momentoReubicacionLocal() {
    const lugar = estado.reubicacion.lugar || lugarPegado('rl') || estado.datos.lugar;
    return { ...momentoEn(estado.carta.meta.jd, lugar), lugar };
}

// ---------- El lugar de la revolucion y de la relocalizada ----------
//
// Queda pegado a cada carta, en este dispositivo. Antes era una variable
// sola: elegir Barcelona para la revolucion de una persona y abrir
// despues la carta de otra calculaba la revolucion de esa otra en
// Barcelona, sin que nadie lo hubiera pedido.
//
// No se guarda con la carta ni va a la nube: no es un dato del nacimiento
// sino como se la esta mirando. Y sin lugar pegado se usa el de
// nacimiento, que es lo que los dos calculos ya hacian.
const CLAVE_LUGARES = 'tucarta:lugares-carta';
// La clave de cada carta, la lectura y el recorte viven en
// ui/lugarcarta.js, que tiene sus tests. Aca queda el dispositivo.
function lugaresPegados() {
    try {
        const v = JSON.parse(localStorage.getItem(CLAVE_LUGARES));
        return v && typeof v === 'object' ? v : {};
    } catch {
        return {};
    }
}
const lugarPegado = (cual, datos = estado.datos) =>
    lugarDe(lugaresPegados(), claveDeCarta(datos), cual);
function pegarLugar(cual, lugar, datos = estado.datos) {
    const todos = conLugar(lugaresPegados(), claveDeCarta(datos), cual, lugar);
    try { localStorage.setItem(CLAVE_LUGARES, JSON.stringify(todos)); } catch {}
}

// Donde esta la persona para "Los astros ahora": lo que haya elegido en
// esta vista, lo que haya elegido alguna vez (guardado en el dispositivo),
// o el lugar de nacimiento. Nunca sale del navegador.
const CLAVE_AHORA = 'tucarta:lugar-ahora';
function lugarAhora() {
    if (estado.lugarAhora) return estado.lugarAhora;
    try {
        const g = JSON.parse(localStorage.getItem(CLAVE_AHORA));
        if (g && Number.isFinite(g.lat) && Number.isFinite(g.lon)) return (estado.lugarAhora = g);
    } catch {}
    // Sin lugar propio: el de la carta que se esta mirando, el de la
    // ultima que se calculo en este dispositivo, o Buenos Aires.
    return estado.datos?.lugar || lugarElegido || LUGAR_POR_DEFECTO;
}

// Mientras no sepamos donde esta la persona. Se dice cual es, para que no
// parezca que el Ascendente es el suyo.
const LUGAR_POR_DEFECTO = {
    nombre: 'Buenos Aires', provincia: 'Buenos Aires', pais: 'AR', paisNombre: 'Argentina',
    lat: -34.6131, lon: -58.3772, zona: 'America/Argentina/Buenos_Aires'
};
function guardarLugarAhora(l) {
    estado.lugarAhora = l;
    try { localStorage.setItem(CLAVE_AHORA, JSON.stringify(l)); } catch {}
}

// La carta del cielo de un momento en un lugar, entera (con casas y
// angulos). "Los astros ahora" la muestra tal cual; los transitos
// draconicos del dia, medida desde el Nodo de ese dia (el Nodo queda en
// 0° Aries), que es la Transits Chart con zodiaco Draconic de Solar Fire.
async function calcularCartaDelMomento() {
    estado.transito ||= momentoLocal(new Date());
    await cargarZona((esAhora(estado.modo) ? lugarAhora() : estado.datos.lugar)?.zona);
    const t = fechaDeTransito(estado.transito);
    const utc = {
        anio: t.getUTCFullYear(), mes: t.getUTCMonth() + 1, dia: t.getUTCDate(),
        hora: t.getUTCHours(), minuto: t.getUTCMinutes()
    };
    const ahora = esAhora(estado.modo);
    const lugar = ahora ? lugarAhora() : estado.datos.lugar;
    try {
        const carta = await calcularEnWorker({ utc, lat: lugar.lat, lon: lugar.lon, ajustes: estado.ajustes });
        const nodo = estado.ajustes.nodoDraconica === 'medio' ? 'medio' : 'real';
        estado.delMomento = {
            lugar,
            carta: ahora ? carta : await calcularEnWorker({ tipo: 'draconica', natal: carta, nodo })
        };
    } catch (err) {
        console.error(err);
        estado.delMomento = null;
    }
}

// "Luna Nueva o Llena" es la carta de un momento con el instante corrido
// a la lunacion mas cercana a la fecha elegida. Se corre una sola vez, al
// entrar a la vista: despues la fecha, la animacion y los pasos mueven el
// cielo como en cualquier otra carta de un momento, sin volver a saltar.
async function ajustarALunacion() {
    estado.transito ||= momentoLocal(new Date());
    const t = fechaDeTransito(estado.transito);
    const utc = {
        anio: t.getUTCFullYear(), mes: t.getUTCMonth() + 1, dia: t.getUTCDate(),
        hora: t.getUTCHours(), minuto: t.getUTCMinutes()
    };
    try {
        const l = await calcularEnWorker({ tipo: 'lunacion-cercana', utc });
        estado.lunacionSola = { tipo: l.tipo };
        estado.transito = momentoLocal(fechaDeJd(l.jd));
    } catch (err) {
        // Sin lunacion queda la fecha que estaba: es la carta del cielo de
        // ese momento, que es menos de lo pedido pero no es nada roto.
        console.error(err);
        estado.lunacionSola = null;
    }
}

// El momento de la carta en la hora del lugar donde se calcula.
const momentoDelMomento = () => ({
    ...momentoEn(estado.delMomento.carta.meta.jd, estado.delMomento.lugar),
    lugar: estado.delMomento.lugar
});

// El navegador puede decir donde estas; si no quiere o no puede, queda el
// lugar que ya estaba y se avisa.
$('#mi-ubicacion').addEventListener('click', () => {
    const aviso = $('#nota-ubicacion');
    const decir = (t) => { aviso.textContent = t; aviso.hidden = !t; };
    if (!navigator.geolocation) return decir('Tu navegador no sabe decir dónde estás. Buscá el lugar acá arriba.');
    decir('Buscando dónde estás…');
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
        guardarLugarAhora({
            nombre: 'Donde estás', lat: coords.latitude, lon: coords.longitude,
            zona: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        });
        decir('');
        $('#panel-lugar-rs').hidden = true;
        estado.seleccion = [];
        await calcularCartaDelMomento();
        pintar();
        $('.figura-rueda').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, () => decir('No pudimos saber dónde estás. Buscá el lugar acá arriba.'), { timeout: 10000 });
});

// ---------- Los astros ahora, debajo del formulario ----------
//
// Al entrar a la calculadora ya se ve el cielo de este momento, sin tener
// que cargar nada. Es la misma carta que la vista "Los astros ahora": el
// lugar sale de lugarAhora(), asi que si la persona ya eligio donde esta,
// vale tambien aca (y al reves).
//
// Se dibuja aparte de pintar(): esto vive en la primera pagina, no en la
// carta, y no toca estado.carta ni estado.datos.
let ahoraInicio = null; // { carta, lugar, jd }

async function pintarAhoraInicio() {
    const seccion = $('#ahora-inicio');
    await cargarZona(lugarAhora()?.zona);
    // En la pagina de la carta no va, y si hay una carta abierta tampoco.
    if (!$('#resultado').hidden) { seccion.hidden = true; return; }
    const lugar = lugarAhora();
    const d = new Date();
    const utc = {
        anio: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate(),
        hora: d.getUTCHours(), minuto: d.getUTCMinutes()
    };
    try {
        const carta = await calcularEnWorker({ utc, lat: lugar.lat, lon: lugar.lon, ajustes: estado.ajustes });
        ahoraInicio = { carta, lugar };
    } catch (err) {
        console.error(err);
        seccion.hidden = true;
        return;
    }
    dibujarAhoraInicio();
    seccion.hidden = false;
}

function dibujarAhoraInicio() {
    if (!ahoraInicio) return;
    const { carta, lugar } = ahoraInicio;
    $('#ahora-inicio-rueda').innerHTML = dibujarRueda(carta, { nombres: NOMBRE_PUNTO, clara: tema === 'claro' });
    const m = momentoEn(carta.meta.jd, lugar);
    // "Buenos Aires, Buenos Aires, Argentina" no: la provincia se repite.
    const donde = [...new Set([lugar.nombre, lugar.provincia, lugar.paisNombre].filter(Boolean))].join(', ');
    // Si el lugar no lo eligio la persona, se aclara: el Ascendente y las
    // casas son los de ahi, no los suyos.
    const propio = Boolean(estado.lugarAhora);
    $('#ahora-inicio-pie').innerHTML = `${m.fecha}, ${m.hora} h · ${escapar(donde)}`
        + (propio ? '' : '<br>Las casas y el Ascendente son los de ese lugar.');
}

// Si la persona deja, el navegador dice donde esta y la rueda se rehace.
$('#ahora-inicio-ubicacion').addEventListener('click', (e) => {
    const boton = e.currentTarget;
    if (!navigator.geolocation) { boton.textContent = 'Tu navegador no sabe decir dónde estás.'; return; }
    boton.textContent = 'Buscando dónde estás…';
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
        guardarLugarAhora({
            nombre: 'Donde estás', lat: coords.latitude, lon: coords.longitude,
            zona: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        });
        boton.hidden = true;
        await pintarAhoraInicio();
    }, () => { boton.textContent = 'No pudimos saber dónde estás.'; }, { timeout: 10000 });
});

// Draconica: la natal medida desde el Nodo Norte (real o medio, segun los
// ajustes), con sus aspectos a la natal.
async function calcularDraconica() {
    const nodo = estado.ajustes.nodoDraconica === 'medio' ? 'medio' : 'real';
    try {
        const carta = await calcularEnWorker({ tipo: 'draconica', natal: estado.carta, nodo });
        estado.draconica = {
            carta,
            aspectosNatal: calcularAspectos(pts(carta), pts(estado.carta),
                { orbesPorAspecto: estado.ajustes.orbesTransito, aspectos: estado.ajustes.aspectosTransito })
        };
    } catch (err) {
        console.error(err);
        estado.draconica = null;
    }
}
const textoNodoDe = (c) => (c?.meta?.draconica?.nodo === 'medio' ? 'Desde el Nodo medio' : 'Desde el Nodo real');
const textoNodoDraconica = () => (estado.draconica?.carta.meta.draconica.nodo === 'medio' ? 'Desde el Nodo medio' : 'Desde el Nodo real');

// ---------- Sinastria ----------

// La otra persona se elige de "Mis cartas" o se carga a mano, en la misma
// ventana. Sus datos viven en estado.pareja, aparte de estado.datos: la
// carta de adentro sigue siendo la principal (la que se guarda, la que
// titula y la que se interpreta).
const CLAVE_PAREJA = 'tucarta:ultima-pareja';

// Datos de nacimiento -> { datos, tz, carta }, el mismo camino que la
// carta principal: zona, hora local a UTC y calculo en el worker.
async function cartaDeDatos(datos) {
    await cargarZona(datos.lugar.zona);
    const tz = localAUtc({ fecha: datos.fecha, hora: datos.hora }, datos.lugar.zona, datos.correccion, datos.lugar.provincia);
    const opcion = tz.opciones[datos.eleccion] || tz.opciones[0];
    const carta = await calcularEnWorker({
        utc: opcion.utc, lat: datos.lugar.lat, lon: datos.lugar.lon, ajustes: estado.ajustes
    });
    return { datos, tz, carta };
}

// Los aspectos van de la carta de afuera (la pareja) a la de adentro,
// igual que en los transitos y en la revolucion: el punto "a" es el de
// afuera, que en la rueda lleva el prefijo "r-".
async function calcularSinastria() {
    if (!estado.pareja?.datos) { estado.sinastria = null; return; }
    try {
        estado.pareja = await cartaDeDatos(estado.pareja.datos);
        estado.sinastria = {
            aspectos: calcularAspectos(pts(estado.pareja.carta), pts(estado.carta),
                { orbesPorAspecto: estado.ajustes.orbesSinastria, aspectos: estado.ajustes.aspectos })
        };
    } catch (err) {
        console.error(err);
        estado.pareja = { datos: estado.pareja.datos };
        estado.sinastria = null;
    }
}

// Invertir no cambia los aspectos: cambia quien va adentro. Se
// intercambian las dos cartas enteras para que todo lo demas (el titulo,
// las esquinas, las interpretaciones, el boton de guardar) siga hablando
// de la de adentro.
async function invertirSinastria() {
    if (!estado.pareja?.carta || !esSIN(estado.modo)) return;
    const afuera = estado.pareja;
    estado.pareja = { datos: estado.datos, tz: estado.tz, carta: estado.carta };
    estado.datos = afuera.datos;
    estado.tz = afuera.tz;
    estado.carta = afuera.carta;
    estado.seleccion = [];
    await calcularSinastria();
    guardarDatos();
    guardarPareja();
    pintar();
    pintarBotonGuardar();
}

const nombrePareja = () => (estado.pareja?.datos?.nombre || 'Carta de afuera');
const nombreAdentro = () => (estado.datos?.nombre || 'Carta de adentro');

function pintarResumenPareja() {
    const r = $('#resumen-pareja');
    if (!r) return;
    const d = estado.pareja?.datos;
    r.textContent = d
        ? `${d.nombre || 'Sin nombre'} · ${d.fecha.split('-').reverse().join('/')}, ${d.hora} h`
        : 'Todavía no elegiste a la otra persona.';
}

// La compuesta sale de las dos cartas ya calculadas: puntos medios, sin
// efemerides de por medio.
async function calcularCompuesta() {
    if (!estado.pareja?.datos) { estado.compuesta = null; return; }
    try {
        if (!estado.pareja.carta) estado.pareja = await cartaDeDatos(estado.pareja.datos);
        estado.compuesta = await calcularEnWorker({
            tipo: 'compuesta', a: estado.carta, b: estado.pareja.carta, ajustes: estado.ajustes
        });
    } catch (err) {
        console.error(err);
        estado.compuesta = null;
    }
}

function pintarControlesSinastria() {
    const caja = $('#controles-sin');
    if (!caja) return;
    caja.hidden = !esDeDos(estado.modo);
    if (caja.hidden) return;
    // En la compuesta no hay adentro ni afuera: invertir no cambia nada.
    $('#controles-sin').querySelector('[data-sin="invertir"]').hidden = !esSIN(estado.modo);
    $('#nota-sin').textContent = !estado.pareja?.datos
        ? 'Elegí a la otra persona: hacen falta las dos cartas.'
        : esCOM(estado.modo)
            ? `Carta compuesta de ${nombreAdentro()} y ${nombrePareja()}: los puntos medios de las dos.`
            : `Adentro, ${nombreAdentro()}; afuera, ${nombrePareja()}.`;
}

// ---- La ventana para elegir a la otra persona
const ventanaPareja = $('#ventana-pareja');

function abrirVentanaPareja(abrir) {
    if (!abrir) { ventanaPareja.close(); return; }
    $('#pareja-guardadas').hidden = !guardadas.length;
    $('.buscar-pareja').value = '';
    $('.buscar-pareja').hidden = guardadas.length < 2;
    if (guardadas.length) pintarSaltoCartas($('.buscar-pareja'), $('.lista-pareja'), 'data-pareja-carta');
    $('#error-pareja').hidden = true;
    ventanaPareja.showModal();
}

// Elegida la otra persona, se recalcula y se repinta; si la carta
// principal todavia no esta (se eligio desde el formulario), solo queda
// anotada.
async function usarPareja(datos, { guardar = false } = {}) {
    estado.pareja = { datos };
    guardarPareja();
    pintarResumenPareja();
    if (guardar) {
        try { await almacen.guardar(datos); await pintarBotonGuardar(); } catch (err) { console.error(err); }
    }
    abrirVentanaPareja(false);
    if (!estado.carta) return;
    if (!esDeDos(estado.modo)) { await aplicarModo('sinastria'); return; }
    $('#cargando').hidden = false;
    estado.seleccion = [];
    if (esSIN(estado.modo)) await calcularSinastria();
    else await calcularCompuesta();
    $('#cargando').hidden = true;
    pintar();
}

$('#campos-pareja').addEventListener('click', (e) => {
    if (e.target.closest('[data-pareja="abrir"]')) abrirVentanaPareja(true);
});
$('#controles-sin').addEventListener('click', async (e) => {
    const accion = e.target.closest('[data-sin]')?.dataset.sin;
    if (accion === 'cambiar') abrirVentanaPareja(true);
    else if (accion === 'invertir') await invertirSinastria();
});
ventanaPareja.addEventListener('click', async (e) => {
    if (e.target.closest('[data-pareja="cerrar"]')) { abrirVentanaPareja(false); return; }
    const id = e.target.closest('[data-pareja-carta]')?.dataset.parejaCarta;
    if (!id) return;
    const c = guardadas.find((x) => x.id === id);
    if (c) await usarPareja({ nombre: c.nombre, fecha: c.fecha, hora: c.hora, lugar: c.lugar, correccion: c.correccion || null, eleccion: c.eleccion || 0 });
});
$('.buscar-pareja').addEventListener('input', () =>
    pintarSaltoCartas($('.buscar-pareja'), $('.lista-pareja'), 'data-pareja-carta'));
$('.buscar-pareja').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    $('.lista-pareja .coincide button')?.click();
});
formPareja.elements.fecha.addEventListener('input', barrasFecha);
formPareja.elements.fecha.addEventListener('change', (e) => { e.target.value = completarFecha(e.target.value.trim()); });
formPareja.elements.hora.addEventListener('change', (e) => { e.target.value = completarHora(e.target.value); });
formPareja.addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = leerDatosDe(formPareja.elements, lugarPareja, $('#manual-pareja').open);
    const err = $('#error-pareja');
    if (typeof datos === 'string') { err.textContent = datos; err.hidden = false; return; }
    err.hidden = true;
    await usarPareja(datos, { guardar: formPareja.elements.guardar.checked });
});

function guardarPareja() {
    try {
        if (estado.pareja?.datos) localStorage.setItem(CLAVE_PAREJA, JSON.stringify(estado.pareja.datos));
        else localStorage.removeItem(CLAVE_PAREJA);
    } catch {}
}
function restaurarPareja() {
    try {
        const d = JSON.parse(localStorage.getItem(CLAVE_PAREJA));
        if (d && d.fecha && d.hora && d.lugar) estado.pareja = { datos: d };
    } catch {}
    pintarResumenPareja();
}

// ---- Editar una carta guardada
//
// El lapiz de la lista. No alcanza con guardar() de nuevo: esa busca una
// carta igual para no duplicar, y justamente lo que cambia son los datos
// con los que la buscaria. Por eso los almacenes tienen editar(id, datos),
// que escribe sobre el id que ya existe.
const ventanaEditar = $('#ventana-editar');
let editando = null;

function abrirVentanaEditar(c) {
    if (!c) return;
    editando = c;
    const f = formEditar.elements;
    f.nombre.value = c.nombre || '';
    f.fecha.value = c.fecha.split('-').reverse().join('/');
    f.hora.value = c.hora;
    f.lugar.value = '';
    lugarEditar = null;
    $('#manual-editar').open = false;
    f.lat.value = '';
    f.lon.value = '';
    if (c.lugar.manual) {
        $('#manual-editar').open = true;
        f.lat.value = c.lugar.lat;
        f.lon.value = c.lugar.lon;
        f.zona.value = c.lugar.zona;
    } else {
        f.lugar.value = descripcionLugar(c.lugar);
        // El lugar que ya tenia vale tal cual: si no lo toca, se guarda el
        // mismo (el buscador solo avisa cuando eligen otro).
        lugarEditar = c.lugar;
    }
    $('#error-editar').hidden = true;
    ventanaEditar.showModal();
}

ventanaEditar.addEventListener('click', (e) => {
    if (e.target.closest('[data-editar-accion="cerrar"]')) ventanaEditar.close();
});
// El lugar viene prellenado, y eso puede enganar: si alguien empieza a
// escribir otra ciudad y no la elige de la lista, o carga las coordenadas
// a mano, se guardaria el lugar viejo sin avisar. En cuanto toca el lugar
// se olvida el anterior y vuelve a hacer falta elegirlo.
$('#lugar-editar').addEventListener('input', () => { lugarEditar = null; });
$('#manual-editar').addEventListener('toggle', () => {
    if ($('#manual-editar').open) { lugarEditar = null; $('#lugar-editar').value = ''; }
});
formEditar.elements.fecha.addEventListener('input', barrasFecha);
formEditar.elements.fecha.addEventListener('change', (e) => { e.target.value = completarFecha(e.target.value.trim()); });
formEditar.elements.hora.addEventListener('change', (e) => { e.target.value = completarHora(e.target.value); });
formEditar.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!editando) return;
    const datos = leerDatosDe(formEditar.elements, lugarEditar, $('#manual-editar').open);
    const err = $('#error-editar');
    if (typeof datos === 'string') { err.textContent = datos; err.hidden = false; return; }
    err.hidden = true;
    // El tipo y el grupo no se editan aca: son de la carta, no del
    // nacimiento, y se perderian sin que nadie los haya tocado.
    const completos = { ...datos, tipo: editando.tipo, grupo: editando.grupo };
    // La correccion de huso a mano y la eleccion de una hora ambigua valen
    // para ese momento y ese lugar. Si cambiaron, no se arrastran: un huso
    // corregido para otra fecha da una carta mal sin avisar. Si solo se
    // corrigio el nombre, se conservan.
    const mismoLugar = (a, b) => Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lon - b.lon) < 1e-6
        && a.zona === b.zona;
    const mismoMomento = datos.fecha === editando.fecha && datos.hora === editando.hora
        && mismoLugar(datos.lugar, editando.lugar);
    if (mismoMomento) {
        completos.correccion = editando.correccion || null;
        completos.eleccion = editando.eleccion || 0;
    }
    const id = editando.id;
    // Si la carta que se esta mirando es esta misma, hay que recalcularla:
    // si no, queda en pantalla la vieja con los datos nuevos en la lista.
    const esLaDeAhora = estado.datos && igualQue(estado.datos, editando);
    try {
        await almacen.editar(id, completos);
    } catch (error) {
        console.error(error);
        err.textContent = 'No pudimos guardar los cambios. Probá de nuevo.';
        err.hidden = false;
        return;
    }
    editando = null;
    ventanaEditar.close();
    await pintarBotonGuardar();
    pintarListaCartas();
    evento('carta_editada', {});
    if (esLaDeAhora) await abrirGuardada({ ...completos, id }, { mismaVista: true, origen: 'editar' });
});

// ---------- Revolucion solar ----------

async function calcularRevolucionSolar() {
    estado.revolucion ||= { anio: null, lugar: null };
    const l = estado.revolucion.lugar || lugarPegado('rs') || estado.datos.lugar;
    await cargarZona(l?.zona);
    try {
        estado.revolucion.resultado = await calcularEnWorker({
            tipo: 'revolucion', natal: estado.carta, anio: estado.revolucion.anio,
            ahora: jdDeFecha(new Date()), lat: l.lat, lon: l.lon, ajustes: estado.ajustes
        });
        estado.revolucion.anio = estado.revolucion.resultado.anio;
        estado.revolucion.resultado.aspectosNatal = calcularAspectos(
            pts(estado.revolucion.resultado.carta), pts(estado.carta),
            { orbesPorAspecto: estado.ajustes.orbesTransito, aspectos: estado.ajustes.aspectosTransito });
    } catch (err) {
        console.error(err);
        estado.revolucion.resultado = null;
    }
}

// Momento de la revolucion en la hora del lugar del cumpleanios.
function momentoRevolucionLocal() {
    const lugar = estado.revolucion.lugar || lugarPegado('rs') || estado.datos.lugar;
    return { ...momentoEn(estado.revolucion.resultado.jd, lugar), lugar };
}

// Fecha y hora de un instante (dia juliano) en la hora local de un lugar.
function momentoEn(jd, lugar) {
    const utcSeg = Math.round((jd - 2440587.5) * 86400);
    const { total } = husoEn(lugar.zona, utcSeg);
    const d = new Date((utcSeg + total) * 1000);
    return {
        fecha: `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`,
        hora: `${dosCifras(d.getUTCHours())}:${dosCifras(d.getUTCMinutes())}`,
        huso: total
    };
}

function pintarControlesRevolucion() {
    const r = (esRS(estado.modo) || usaAnillo('revolucion')) && estado.revolucion?.resultado;
    $('#controles-rs').hidden = !r;
    $('#etiqueta-lugar-rs-nuevo').textContent = esRL(estado.modo) ? '¿En qué lugar?'
        : esAhora(estado.modo) ? '¿Dónde estás?' : '¿Dónde pasa el cumpleaños?';
    $('#mi-ubicacion').hidden = !esAhora(estado.modo);
    if (!esAhora(estado.modo)) { $('#nota-ubicacion').hidden = true; $('#nota-ubicacion').textContent = ''; }
    if (!r && !esRL(estado.modo) && !esAhora(estado.modo)) $('#panel-lugar-rs').hidden = true;
    if (!r) return;
    const m = momentoRevolucionLocal();
    $('#nota-rs').textContent = `Revolución solar ${r.anio}: ${m.fecha} a las ${m.hora} h (${utcTexto(m.huso)}) ` +
        `en ${m.lugar.manual ? 'las coordenadas cargadas' : descripcionLugar(m.lugar)}.`;
}

$('#controles-rs').addEventListener('click', async (e) => {
    const paso = e.target.closest('[data-rs]')?.dataset.rs;
    if (!paso) return;
    estado.revolucion.anio += Number(paso);
    estado.seleccion = [];
    if (esTriple(estado.modo)) await calcularTriple();
    else await calcularRevolucionSolar();
    pintar();
});

// ---------- Progresiones secundarias ----------

const NOMBRE_METODO = {
    'arco-long': 'arco solar en longitud', 'arco-ra': 'arco solar en ascensión recta', naibod: 'Naibod en ascensión recta'
};

// Si no se dice otra cosa, se progresa al mediodia: a esa hora la fecha
// manda y el Ascendente progresado queda en el medio del dia.
const HORA_PR_POR_DEFECTO = '12:00';

async function calcularProgresion() {
    estado.progresion ||= { fecha: momentoLocal(new Date()).fecha };
    estado.progresion.hora ||= HORA_PR_POR_DEFECTO;
    const [a, m, d] = estado.progresion.fecha.split('-').map(Number);
    const [hh, mm] = estado.progresion.hora.split(':').map(Number);
    try {
        estado.progresion.resultado = await calcularEnWorker({
            tipo: 'progresion', natal: estado.carta,
            jdObjetivo: jdDeFecha(new Date(a, m - 1, d, hh, mm)), ajustes: estado.ajustes
        });
    } catch (err) {
        console.error(err);
        estado.progresion.resultado = null;
    }
}

// ['al 1/11/2026 a las 12:00', '42,7 años']
function textoProgresion() {
    const r = estado.progresion.resultado;
    const fecha = estado.progresion.fecha.split('-').reverse().map(Number).join('/');
    return [`al ${fecha} a las ${estado.progresion.hora || HORA_PR_POR_DEFECTO}`, `${r.edad.toFixed(1).replace('.', ',')} años`];
}

const formProgresion = $('#controles-pr');
formProgresion.elements.fecha.addEventListener('input', barrasFecha);
formProgresion.elements.hh.innerHTML = opcionesNum(24).replace('<option value="">--</option>', '');
formProgresion.elements.mm.innerHTML = opcionesNum(60).replace('<option value="">--</option>', '');

function pintarControlesProgresion() {
    const r = (esPR(estado.modo) || usaAnillo('progresion')) && estado.progresion?.resultado;
    formProgresion.hidden = !r;
    if (!r) return;
    const f = formProgresion.elements;
    if (document.activeElement !== f.fecha) f.fecha.value = estado.progresion.fecha.split('-').reverse().join('/');
    [f.hh.value, f.mm.value] = (estado.progresion.hora || HORA_PR_POR_DEFECTO).split(':');
    const [al, edad] = textoProgresion();
    $('#nota-pr').textContent = `Progresiones ${al} (${edad}). Ascendente y Medio Cielo por ${NOMBRE_METODO[r.metodo]}; se cambia en Ajustes.`;
}

async function cambiarProgresion(fecha, hora = null) {
    estado.progresion.fecha = fecha;
    if (hora) estado.progresion.hora = hora;
    estado.seleccion = [];
    if (esTriple(estado.modo)) await calcularTriple();
    else await calcularProgresion();
    pintar();
}

// Las flechitas al lado de la hora: suben y bajan hora o minutos de a uno.
// Los minutos dan la vuelta sin arrastrar la hora, como un reloj a mano.
function moverHoraPr(que) {
    const f = formProgresion.elements;
    const signo = que.startsWith('-') ? -1 : 1;
    const campo = que.endsWith('hh') ? f.hh : f.mm;
    const tope = que.endsWith('hh') ? 24 : 60;
    campo.value = dosCifras((Number(campo.value) + signo + tope) % tope);
    cambiarProgresion(estado.progresion.fecha, `${f.hh.value}:${f.mm.value}`);
}

// Pasos de un anio, un mes o un dia. El dia sirve para afinar la
// progresion a una fecha puntual.
formProgresion.addEventListener('click', (e) => {
    const hora = e.target.closest('[data-hora]')?.dataset.hora;
    if (hora) return moverHoraPr(hora);
    const paso = e.target.closest('[data-pr]')?.dataset.pr;
    if (!paso) return;
    if (paso === 'hoy') return cambiarProgresion(momentoLocal(new Date()).fecha);
    const [a, m, d] = estado.progresion.fecha.split('-').map(Number);
    const t = new Date(a, m - 1, d);
    const signo = paso.startsWith('-') ? -1 : 1;
    if (paso.endsWith('dia')) t.setDate(t.getDate() + signo);
    if (paso.endsWith('mes')) t.setMonth(t.getMonth() + signo);
    if (paso.endsWith('anio')) t.setFullYear(t.getFullYear() + signo);
    cambiarProgresion(momentoLocal(t).fecha);
});

formProgresion.addEventListener('change', (e) => {
    const f = formProgresion.elements;
    if (e.target !== f.fecha && e.target !== f.hh && e.target !== f.mm) return;
    f.fecha.value = completarFecha(f.fecha.value.trim());
    const fecha = fechaIso(f.fecha.value.trim());
    if (!fecha) return; // fecha a medio escribir: se espera
    cambiarProgresion(fecha, `${f.hh.value}:${f.mm.value}`);
});
formProgresion.addEventListener('submit', (e) => e.preventDefault());

// ---------- Luna nueva progresada ----------
//
// El Sol y la Luna progresados en conjuncion: el arranque del ciclo de
// lunaciones progresadas, que dura unos 29 anios y medio de vida. La cuenta
// esta en engine/lunacionProgresada.js; aca va solo como se muestra.

const laLunacionProg = () => (esLNP(estado.modo) ? estado.lunacionProgresada?.resultado?.lunacion || null : null);
const tituloLunacionProg = (m = estado.modo) =>
    (esLNPpre(m) ? 'Luna nueva progresada pre-natal' : 'Luna nueva progresada');
// El dia de la vida al que corresponde, en la hora del dispositivo.
const momentoLunacionProgLocal = () => momentoLocal(fechaDeJd(laLunacionProg().jdObjetivo));

async function calcularLunacionProgresada() {
    // `cual` sale siempre del modo. Con `||=` se quedaba con el de la vista
    // anterior: entrar por la pre-natal y pasar a la actual seguia dando la
    // pre-natal, que es lo que Seba vio el 23/11/2026. El salto, en cambio,
    // es de la vista y se reinicia al cambiar de cual.
    const cual = esLNPpre(estado.modo) ? 'prenatal' : 'actual';
    if (estado.lunacionProgresada?.cual !== cual) estado.lunacionProgresada = { cual, salto: 0 };
    const ahora = new Date();
    try {
        estado.lunacionProgresada.resultado = await calcularEnWorker({
            tipo: 'lunacion-progresada', natal: estado.carta, cual: estado.lunacionProgresada.cual,
            salto: estado.lunacionProgresada.salto || 0,
            utc: {
                anio: ahora.getUTCFullYear(), mes: ahora.getUTCMonth() + 1, dia: ahora.getUTCDate(),
                hora: ahora.getUTCHours(), minuto: ahora.getUTCMinutes()
            },
            ajustes: estado.ajustes
        });
    } catch (err) {
        console.error(err);
        estado.lunacionProgresada.resultado = null;
    }
}

// La barra de ciclos, como la de la revolucion solar. Solo en la vista
// "actual": la pre-natal es la que abre el ciclo vigente al nacer, una
// sola, y recorrerla desde ahi no significa nada.
function pintarControlesLnp() {
    const l = laLunacionProg();
    const hay = Boolean(l) && !esLNPpre(estado.modo);
    $('#controles-lnp').hidden = !hay;
    if (!hay) return;
    const [cuando, edad] = textoLunacionProg();
    const salto = estado.lunacionProgresada.salto || 0;
    $('#nota-lnp').textContent = salto === 0
        ? `La \u00faltima luna nueva progresada cumplida: ${cuando}, ${edad}.`
        : `Luna nueva progresada del ${cuando}, ${edad}.`;
    $('[data-lnp="0"]').hidden = salto === 0;
}

$('#controles-lnp').addEventListener('click', async (e) => {
    const paso = e.target.closest('[data-lnp]')?.dataset.lnp;
    if (paso == null) return;
    estado.lunacionProgresada.salto = Number(paso) === 0
        ? 0 : (estado.lunacionProgresada.salto || 0) + Number(paso);
    estado.seleccion = [];
    $('#cargando').hidden = false;
    await calcularLunacionProgresada();
    $('#cargando').hidden = true;
    pintar();
});

// ['12/03/1971', '13,2 anios antes de nacer'] o ['...', 'a los 16,4 anios']
function textoLunacionProg() {
    const l = laLunacionProg();
    const edad = estado.lunacionProgresada.resultado.edad;
    const n = Math.abs(edad).toFixed(1).replace('.', ',');
    return [
        momentoLunacionProgLocal().fecha.split('-').reverse().join('/'),
        edad < 0 ? `${n} años antes de nacer` : `a los ${n} años`
    ];
}

// ---------- Animar la carta en el tiempo ----------
//
// Como la pagina animada de Solar Fire: se elige un paso y la carta se
// recalcula para cada momento, de a un paso o sola. En la natal, la
// draconica y la relocalizada se mueve la carta misma (pasa a ser la carta
// del cielo de ese instante, en el mismo lugar); en las otras vistas se
// mueve lo que ya se movia: el cielo de los transitos, la fecha de la
// progresion o el anio de la revolucion.
//
// estado.datos nunca se toca: sigue siendo el nacimiento, y es lo que se
// guarda. El momento animado se puede guardar aparte, como carta de evento.

// Que mueve la animacion en cada vista (null: esa vista no se anima).
// Solo donde no hay ya una barra que haga lo mismo: los transitos, las
// progresiones y la revolucion tienen la suya y no necesitan esta.
//   'transito': se mueve el cielo (la carta de un momento).
//   'carta':    se mueve la carta misma, en el mismo lugar.
function animable(m = estado.modo) {
    if (esDRT(m) || esMomento(m)) return 'transito';
    if (m === 'natal' || esRL(m) || esDR(m)) return 'carta';
    return null;
}

// El momento que mueve la animacion en la vista actual.
function momentoAnimado() {
    if (animable() === 'transito') return estado.transito || momentoLocal(new Date());
    const d = datosVista();
    return { fecha: d.fecha, hora: d.hora };
}

// Recalcula la carta para el momento animado, en el mismo lugar. Es el
// camino corto de calcular(): no guarda nada ni toca el boton de guardar.
async function recalcularMomento({ liviano = false } = {}) {
    const d = datosVista();
    await cargarZona(d.lugar.zona);
    estado.tz = localAUtc({ fecha: d.fecha, hora: d.hora }, d.lugar.zona, d.correccion, d.lugar.provincia);
    const opcion = estado.tz.opciones[d.eleccion] || estado.tz.opciones[0];
    try {
        estado.carta = await calcularEnWorker({
            utc: opcion.utc, lat: d.lugar.lat, lon: d.lugar.lon, ajustes: estado.ajustes
        });
    } catch (err) {
        console.error(err);
        pararAnimacion();
        return;
    }
    if (esRL(estado.modo)) await calcularReubicacion();
    if (esDR(estado.modo)) await calcularDraconica();
    estado.seleccion = [];
    pintar({ liviano });
}

// Mueve la vista signo * veces pasos.
async function moverMomento(signo, veces = 1, liviano = false) {
    const k = animable();
    if (!k) return;
    estado.seleccion = [];
    const nuevo = avanzar(momentoAnimado(), estado.animacion.paso, signo, veces);
    if (k === 'transito') {
        estado.transito = nuevo;
        await recalcularTransitoDeLaVista();
        return pintar({ liviano });
    }
    estado.animacion.fecha = nuevo.fecha;
    estado.animacion.hora = nuevo.hora;
    return recalcularMomento({ liviano });
}

// El lazo: cada cuadro espera al anterior, asi nunca se encolan pedidos al
// worker. La velocidad elegida es el minimo entre cuadros, no el real.
async function reproducir(signo) {
    const a = estado.animacion;
    if (!a || a.reproduciendo) return;
    a.reproduciendo = true;
    a.signo = signo;
    evento('animacion_play', { vista: estado.modo, paso: a.paso, velocidad: a.velocidad });
    pintarControlesAnimacion();
    while (estado.animacion?.reproduciendo) {
        const t0 = performance.now();
        await moverMomento(estado.animacion?.signo ?? signo, 1, true);
        if (!estado.animacion?.reproduciendo) break;
        const resto = VELOCIDADES[estado.animacion.velocidad] - (performance.now() - t0);
        if (resto > 0) await new Promise((r) => setTimeout(r, resto));
    }
    if (estado.datos) pintar();
}

function pararAnimacion() {
    if (estado.animacion) estado.animacion.reproduciendo = false;
}

// Abre o cierra la barra.
function abrirAnimacion(abrir) {
    const k = animable();
    if (abrir && !k) return;
    if (!abrir) {
        pararAnimacion();
        if (k === 'carta') return cerrarYRestaurar();
        if (estado.animacion) estado.animacion.activa = false;
        return pintar();
    }
    estado.animacion ||= { paso: PASO_POR_DEFECTO, velocidad: VELOCIDAD_POR_DEFECTO };
    estado.animacion.activa = true;
    estado.animacion.reproduciendo = false;
    estado.animacion.signo = 1;
    estado.animacion.fecha ||= estado.datos.fecha;
    estado.animacion.hora ||= estado.datos.hora;
    evento('animacion_abierta', { vista: estado.modo });
    pintarControlesAnimacion();
}

async function cerrarYRestaurar() {
    const a = estado.animacion;
    if (!a) return pintar();
    const movida = a.fecha !== estado.datos.fecha || a.hora !== estado.datos.hora;
    a.fecha = estado.datos.fecha;
    a.hora = estado.datos.hora;
    a.activa = false;
    if (movida) return recalcularMomento();
    pintar();
}

// Vuelve al punto de partida de la vista: el nacimiento, hoy, o el
// cumpleanios mas cercano. La barra queda abierta.
async function volverAlOriginal() {
    pararAnimacion();
    const k = animable();
    if (k === 'transito') {
        estado.transito = momentoLocal(new Date());
        await recalcularTransitoDeLaVista();
        return pintar();
    }
    const movida = estado.animacion &&
        (estado.animacion.fecha !== estado.datos.fecha || estado.animacion.hora !== estado.datos.hora);
    if (estado.animacion) {
        estado.animacion.fecha = estado.datos.fecha;
        estado.animacion.hora = estado.datos.hora;
    }
    if (movida) return recalcularMomento();
    pintar();
}

// Guarda el momento que se esta mirando como carta de evento, aparte de la
// natal (que se sigue guardando con el boton de la barra de abajo).
async function guardarMomento() {
    const d = datosVista();
    const nombre = `${estado.datos.nombre || 'Momento'} ${textoMomento({ fecha: d.fecha, hora: d.hora })}`;
    try {
        await almacen.guardar({ ...d, nombre, tipo: 'evento' });
        evento('momento_guardado', { vista: estado.modo });
        avisar(`Guardado como "${nombre}" en Mis cartas, con el tipo Evento.`);
    } catch (err) {
        console.error(err);
        avisar('No pudimos guardarlo. Probá de nuevo en un rato.');
    }
    pintarBotonGuardar();
}

// ---- Controles de la barra

let pasosPintados = null;
function pintarControlesAnimacion() {
    const k = animable();
    const abierta = Boolean(k && estado.animacion?.activa);
    $('#animar').hidden = !k;
    $('#animar').setAttribute('aria-expanded', String(abierta));
    $('.animar-completa').hidden = !k;
    $('.animar-completa').setAttribute('aria-pressed', String(abierta));
    $('#controles-animacion').hidden = !abierta;
    if (!abierta) return ubicarBarraAnimacion();

    if (!pasosPintados) {
        $('#paso-animacion').innerHTML = PASOS.map((p) => `<option value="${p.id}">${escapar(p.nombre)}</option>`).join('');
        pasosPintados = true;
    }
    $('#paso-animacion').value = estado.animacion.paso;
    $('#velocidad-animacion').value = estado.animacion.velocidad;
    const m = momentoAnimado();
    // No pisar lo que se esta escribiendo.
    if (document.activeElement !== $('#fecha-animacion')) $('#fecha-animacion').value = m.fecha.split('-').reverse().join('/');
    if (document.activeElement !== $('#hora-animacion')) $('#hora-animacion').value = m.hora;
    $('#momento-animacion').textContent = textoMomento(m);
    const play = $('#play-animacion');
    play.innerHTML = estado.animacion.reproduciendo ? '&#9208; Pausa' : '&#9654; Play';
    play.setAttribute('aria-pressed', String(Boolean(estado.animacion.reproduciendo)));
    $('#guardar-momento').hidden = k !== 'carta';
    $('#nota-animacion').textContent = notaAnimacion(k);
    ubicarBarraAnimacion();
}

function notaAnimacion(k) {
    if (k === 'transito') {
        return esAhora(estado.modo) ? 'La animación mueve el cielo, en el lugar donde estás.'
            : esTRD(estado.modo) ? 'La animación mueve la carta del día.'
                : 'La animación mueve el cielo que se dibuja afuera de la dracónica.';
    }
    const o = estado.tz?.opciones[datosVista().eleccion] || estado.tz?.opciones[0];
    const aviso = estado.tz?.estado === 'ambigua' || estado.tz?.estado === 'inexistente'
        ? ' Ese momento cae en un cambio de hora: se tomó el primero de los dos.' : '';
    return `La carta se recalcula para cada momento, en el mismo lugar (${utcTexto(o?.total || 0)}).` + aviso;
}

function ubicarBarraAnimacion() {
    const fig = $('.figura-rueda');
    const barra = $('#controles-animacion');
    const completa = document.fullscreenElement === fig || fig.classList.contains('completa');
    if (completa && barra.parentElement !== fig) fig.appendChild(barra);
    if (!completa && barra.parentElement === fig) $('#resultado').insertBefore(barra, fig);
    fig.classList.toggle('con-animacion', completa && !barra.hidden);
}

// ---- El momento, escrito a mano

// Va directo a un momento, sin pasos. Lo usan los campos de la barra.
async function irAlMomento(nuevo) {
    pararAnimacion();
    const k = animable();
    if (!k) return;
    estado.seleccion = [];
    if (k === 'transito') {
        estado.transito = nuevo;
        await recalcularTransitoDeLaVista();
        return pintar();
    }
    estado.animacion.fecha = nuevo.fecha;
    estado.animacion.hora = nuevo.hora;
    return recalcularMomento();
}

$('#fecha-animacion').addEventListener('input', barrasFecha);
$('#fecha-animacion').addEventListener('change', (e) => {
    e.target.value = completarFecha(e.target.value.trim());
    const fecha = fechaIso(e.target.value.trim());
    // Fecha que no se entiende: vuelve a la que estaba.
    if (!fecha) return pintarControlesAnimacion();
    irAlMomento({ fecha, hora: momentoAnimado().hora });
});

// Los dos puntos se ponen solos mientras se escribe, como las barras de la
// fecha; al borrar no vuelven a aparecer.
$('#hora-animacion').addEventListener('input', (e) => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 4);
    const escribiendo = !e.inputType || e.inputType.startsWith('insert');
    e.target.value = d.length > 2 || (escribiendo && d.length === 2) ? d.slice(0, 2) + ':' + d.slice(2) : d;
});
$('#hora-animacion').addEventListener('change', (e) => {
    const hora = horaValida(e.target.value);
    if (!hora) return pintarControlesAnimacion();
    irAlMomento({ fecha: momentoAnimado().fecha, hora });
});

// Las flechitas suben y bajan la hora; si el cursor esta parado en los
// minutos, suben y bajan los minutos. Cada parte da la vuelta sola.
async function moverHoraAnimacion(signo) {
    const inp = $('#hora-animacion');
    const enMinutos = (inp.selectionStart ?? 0) > 2;
    const m = momentoAnimado();
    const [hh, mm] = m.hora.split(':').map(Number);
    const hora = enMinutos
        ? `${dosCifras(hh)}:${dosCifras((mm + signo + 60) % 60)}`
        : `${dosCifras((hh + signo + 24) % 24)}:${dosCifras(mm)}`;
    await irAlMomento({ fecha: m.fecha, hora });
    // El cursor queda donde estaba, para poder seguir tocando la flecha.
    inp.focus();
    inp.setSelectionRange(enMinutos ? 3 : 0, enMinutos ? 5 : 2);
}

$('#animar').addEventListener('click', () => abrirAnimacion(!estado.animacion?.activa));

$('#controles-animacion').addEventListener('click', (e) => {
    const h = e.target.closest('[data-anim-hora]')?.dataset.animHora;
    if (h) return moverHoraAnimacion(Number(h));
    const v = e.target.closest('[data-anim]')?.dataset.anim;
    if (!v) return;
    if (sostenido.hubo) { sostenido.hubo = false; return; } // ya se movio sola
    if (v === 'play') return estado.animacion.reproduciendo ? pararAnimacion() : reproducir(estado.animacion.signo || 1);
    if (v === 'original') return volverAlOriginal();
    if (v === 'guardar') return guardarMomento();
    pararAnimacion();
    const n = Number(v);
    moverMomento(Math.sign(n), Math.abs(n));
});

// Dejar apretada una flecha la hace correr: es el mismo play, con el signo
// de la flecha, mientras el dedo o el mouse siguen abajo.
const sostenido = { timer: null, activo: false, hubo: false };
$('#controles-animacion').addEventListener('pointerdown', (e) => {
    const v = e.target.closest('[data-anim]')?.dataset.anim;
    if (v !== '1' && v !== '-1') return;
    sostenido.timer = setTimeout(() => {
        sostenido.timer = null;
        sostenido.activo = true;
        reproducir(Number(v));
    }, 450);
});
function soltarFlecha() {
    if (sostenido.timer) { clearTimeout(sostenido.timer); sostenido.timer = null; }
    if (sostenido.activo) { sostenido.activo = false; sostenido.hubo = true; pararAnimacion(); }
}
window.addEventListener('pointerup', soltarFlecha);
window.addEventListener('pointercancel', soltarFlecha);

$('#paso-animacion').addEventListener('change', (e) => { estado.animacion.paso = e.target.value; });
$('#velocidad-animacion').addEventListener('change', (e) => { estado.animacion.velocidad = e.target.value; });
// Si la pestana se va a segundo plano, la animacion para sola.
document.addEventListener('visibilitychange', () => { if (document.hidden) pararAnimacion(); });

// ---------- Lunacion en la carta ----------
//
// La luna nueva o la luna llena mas cercana en el tiempo al momento de
// referencia, dibujada afuera de la natal igual que un transito (que es lo
// que es: el cielo de ese instante), mas en que casa natal cae.

const laLunacion = () => (esLN(estado.modo) ? estado.transitos?.lunacion || null : null);
const tituloLunacion = () => (laLunacion()?.tipo === 'llena' ? 'Luna llena' : 'Luna nueva');
const momentoLunacionLocal = () => momentoLocal(fechaDeJd(laLunacion().jd));
// Donde Seba cuenta que significa cada lunacion.
const PAGINA_LUNACION = { nueva: 'https://sebabru.com/lunanueva', llena: 'https://sebabru.com/lunallena' };
// Medio mes sinodico: alcanza para que la mas cercana sea la de al lado.
const MEDIO_MES = 14.77;

async function calcularLunacion() {
    estado.lunacion ||= { referencia: momentoLocal(new Date()) };
    const t = fechaDeTransito(estado.lunacion.referencia);
    const utc = {
        anio: t.getUTCFullYear(), mes: t.getUTCMonth() + 1, dia: t.getUTCDate(),
        hora: t.getUTCHours(), minuto: t.getUTCMinutes()
    };
    try {
        estado.transitos = await calcularEnWorker({ tipo: 'lunacion', utc, natal: estado.carta, ajustes: estado.ajustes });
    } catch (err) {
        console.error(err);
        estado.transitos = null;
    }
}

function pintarControlesLunacion() {
    const l = laLunacion();
    $('#controles-ln').hidden = !l;
    if (!l) return;
    const ln = momentoLunacionLocal();
    const offset = -fechaDeJd(l.jd).getTimezoneOffset() * 60;
    $('#nota-ln').textContent = `${tituloLunacion()} del ${ln.fecha.split('-').reverse().join('/')} a las ${ln.hora} `
        + `(hora de tu dispositivo, ${utcTexto(offset)}).`;
    // La rueda de esta vista es la natal con el Sol y la Luna afuera: es la
    // lunacion *sobre* la carta. La carta de la lunacion misma, con sus
    // casas y sus angulos, es la del cielo de ese instante.
    $('#ver-carta-ln').textContent = `Ver la carta de la ${tituloLunacion()}`;
}

// La linea de abajo de la rueda: en que casa cae y donde leer que
// significa. Se ve en pantalla, en pantalla completa y en la hoja impresa.
function pintarAvisoLunacion() {
    const caja = $('#aviso-lunacion');
    const lp = laLunacionProg();
    if (lp) {
        // Quien tiene menos de 29 anios y medio sigue en el ciclo que abrio la
        // pre-natal: las dos vistas dan la misma carta, y eso se dice.
        const mismo = lp.cual === 'actual' && lp.antesDeNacer;
        caja.hidden = false;
        caja.innerHTML = `<span class="lunacion-casa">Esta luna nueva progresada cae en la casa ${lp.casa}</span>`
            + `<span class="lunacion-grado">${gradoMin(lp)} de ${escapar(NOMBRE_SIGNO[lp.signo])} · ${escapar(textoLunacionProg()[0])}</span>`
            + (mismo ? '<span class="lunacion-grado">Seguís en el ciclo que abrió tu luna nueva progresada pre-natal: '
                + 'todavía no cumpliste la primera.</span>' : '');
        return;
    }
    const l = laLunacion();
    caja.hidden = !l;
    if (!l) return;
    caja.innerHTML = `<span class="lunacion-casa">Esta ${escapar(tituloLunacion())} cae en la casa ${l.casa}</span>`
        + `<span class="lunacion-grado">${gradoMin(l)} de ${escapar(NOMBRE_SIGNO[l.signo])}</span>`
        + `<a class="lunacion-link" href="${PAGINA_LUNACION[l.tipo]}" target="_blank" rel="noopener">`
        + 'Acá encontrás más info de qué significa</a>';
}

$('#controles-ln').addEventListener('click', async (e) => {
    const paso = e.target.closest('[data-ln]')?.dataset.ln;
    if (!paso) return;
    if (paso === 'carta') {
        // La vista "Luna Nueva o Llena": el cielo entero de ese instante,
        // con sus casas y sus angulos. El instante ya lo tenemos, asi que
        // no hace falta volver a buscar la lunacion mas cercana.
        //
        // Se lee ANTES de cambiar el modo: laLunacion() sale de
        // estado.transitos solo mientras la vista es la de lunacion, y
        // despues del cambio devuelve null.
        const cuando = momentoLocal(fechaDeJd(laLunacion().jd));
        estado.lunacionSola = { tipo: laLunacion().tipo };
        estado.modo = 'lunacion-sola';
        form.elements.tipo.value = estado.modo;
        tipoElegido();
        estado.transito = cuando;
        estado.seleccion = [];
        $('#cargando').hidden = false;
        await calcularCartaDelMomento();
        $('#cargando').hidden = true;
        pintar();
        $('.modo-carta').scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
    }
    estado.lunacion = paso === 'hoy'
        ? { referencia: momentoLocal(new Date()) }
        : { referencia: momentoLocal(fechaDeJd(laLunacion().jd + Number(paso) * MEDIO_MES)) };
    estado.seleccion = [];
    await calcularLunacion();
    pintar();
});

// ---------- Calendario de transitos ----------
//
// Tres formatos de lo mismo, y conviene no confundirlos:
//
//   mes / agenda  los instantes **exactos** del periodo, como el
//                 calendario de Solar Fire (engine/eventos.js).
//   periodos      la ventana de cada transito lento sobre la carta:
//                 cuando entra en orbe, cuando es exacto y cuando sale
//                 (engine/calendar.js). Es lo que esta vista era antes.
//
// Los dos primeros tienen carriles: los aspectos entre dos planetas en
// transito (Tr-Tr), los del transito a la carta abierta (Tr-Na), o los
// dos. Lo que no depende de ninguna carta (ingresos, retrogradaciones y
// fases de la Luna) es un carril aparte.

const MESES_CALENDARIO = 6;   // el periodo de la vista de Periodos
const CAL_POR_DEFECTO = {
    formato: 'mes',
    carriles: { entrePlanetas: true, aLaCarta: true, cielo: true },
    puntos: PUNTOS_CIELO
};
let cal = { ...CAL_POR_DEFECTO };
try { cal = { ...CAL_POR_DEFECTO, ...JSON.parse(localStorage.getItem('tucarta:calendario') || '{}') }; } catch {}
const guardarCal = () => { try { localStorage.setItem('tucarta:calendario', JSON.stringify(cal)); } catch {} };

// Los dos formatos nuevos van de a un mes; la vista de Periodos, de a seis.
const porMes = () => cal.formato !== 'periodos';
const carrilesTexto = () => Object.entries(cal.carriles).filter(([, v]) => v).map(([k]) => k).join('+');

// En los formatos de mes el periodo es el mes entero, no seis meses desde
// la fecha elegida: una grilla que empieza un 17 no es una grilla.
function periodoCalendario() {
    estado.calendario ||= { desde: momentoLocal(new Date()).fecha };
    const [a, m, d] = estado.calendario.desde.split('-').map(Number);
    if (!porMes()) {
        return { desde: jdDeFecha(new Date(a, m - 1, d)), hasta: jdDeFecha(new Date(a, m - 1 + MESES_CALENDARIO, d)) };
    }
    return { desde: jdDeFecha(new Date(a, m - 1, 1)), hasta: jdDeFecha(new Date(a, m, 1)), anio: a, mes: m - 1 };
}

async function calcularCalendario() {
    const { desde, hasta } = periodoCalendario();
    try {
        if (porMes()) {
            estado.calendario.eventos = await calcularEnWorker({
                tipo: 'eventos', natal: estado.carta, desde, hasta,
                carriles: cal.carriles, puntos: cal.puntos, ajustes: estado.ajustes
            });
        } else {
            estado.calendario.lista = await calcularEnWorker({
                tipo: 'calendario', natal: estado.carta, desde, hasta, ajustes: estado.ajustes
            });
        }
    } catch (err) {
        console.error(err);
        if (porMes()) estado.calendario.eventos = null;
        else estado.calendario.lista = null;
    }
}

const EXACTOS_CAL = 'El instante exacto de cada aspecto, cada ingreso de signo, cada retrogradación '
    + 'y cada fase de la Luna, en la hora de tu dispositivo. Tocá un evento para verlo en la rueda.';
const BAJADA_CAL = {
    mes: EXACTOS_CAL,
    agenda: EXACTOS_CAL,
    periodos: 'Júpiter, Saturno, Urano, Neptuno, Plutón, Quirón y el Nodo sobre la carta: '
        + 'cuándo entra en orbe cada tránsito, cuándo es exacto y cuándo sale.'
};

// Las casillas de que puntos transitan. La Luna sola hace la mitad de los
// renglones, asi que es la que mas se apaga: por eso lleva su aclaracion.
function casillasPuntosCal() {
    return PUNTOS.map((p) => `<label class="menor"><input type="checkbox" data-cal-punto="${p.id}"`
        + `${cal.puntos.includes(p.id) ? ' checked' : ''}> <span>${escapar(NOMBRE_PUNTO[p.id])}`
        + `${p.id === 'luna' ? ' <em>(la mitad de los renglones)</em>' : ''}</span></label>`).join('');
}

function pintarCalendario() {
    const enCalendario = estado.modo === 'calendario';
    $('#calendario').hidden = !enCalendario;
    // La hoja impresa del calendario es A4 apaisada, como la de efemerides.
    document.body.classList.toggle('vista-calendario', enCalendario);
    for (const sel of ['.figura-rueda', '.barra-carta', '#huso']) $(sel).hidden = sinRueda(estado.modo);
    if (!enCalendario) return;

    for (const b of document.querySelectorAll('[data-cal-formato]')) {
        b.setAttribute('aria-pressed', String(b.dataset.calFormato === cal.formato));
    }
    for (const c of document.querySelectorAll('[data-cal-carril]')) c.checked = Boolean(cal.carriles[c.dataset.calCarril]);
    $('#cal-ajustes').hidden = !porMes();
    if (porMes() && !$('#cal-puntos').children.length) $('#cal-puntos').innerHTML = casillasPuntosCal();
    $('#cal-bajada').textContent = BAJADA_CAL[cal.formato];

    const { desde, hasta, anio, mes } = periodoCalendario();
    $('#cal-periodo').textContent = porMes() ? tituloMes(anio, mes) : `Del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`;
    $('#cal-antes').setAttribute('aria-label', porMes() ? 'Mes anterior' : '6 meses antes');
    $('#cal-despues').setAttribute('aria-label', porMes() ? 'Mes siguiente' : '6 meses después');

    const eventos = estado.calendario?.eventos;
    const lista = estado.calendario?.lista;
    // Con los dos carriles de aspectos juntos hace falta decir cual es
    // cual, con las mismas dos siglas que usa Solar Fire.
    const conCarril = Boolean(cal.carriles.entrePlanetas && cal.carriles.aLaCarta);
    $('#cal-grilla').hidden = cal.formato !== 'mes' || !eventos;
    $('#cal-agenda').hidden = cal.formato !== 'agenda' || !eventos;
    $('#cal-lista').hidden = porMes() || !lista;
    if (cal.formato === 'mes' && eventos) $('#cal-grilla').innerHTML = grillaMes(eventos, { anio, mes, conCarril });
    if (cal.formato === 'agenda' && eventos) $('#cal-agenda').innerHTML = agendaDias(eventos, { conCarril });
    if (!porMes() && lista) $('#cal-lista').innerHTML = listaCalendario(lista, desde, hasta);
}

async function recalcularCalendario() {
    $('#cargando').hidden = false;
    await calcularCalendario();
    $('#cargando').hidden = true;
    pintar();
}

// A la rueda doble, en el instante exacto del evento.
async function irAlTransito(jd, punto) {
    estado.modo = 'transitos';
    estado.seleccion = punto ? ['t-' + punto] : [];
    estado.transito = momentoLocal(fechaDeJd(jd));
    await calcularTransitos();
    pintar();
    $('.modo-carta').scrollIntoView({ block: 'start', behavior: 'smooth' });
}

$('#calendario').addEventListener('change', async (e) => {
    const carril = e.target.closest('[data-cal-carril]')?.dataset.calCarril;
    const punto = e.target.closest('[data-cal-punto]')?.dataset.calPunto;
    if (carril) cal.carriles = { ...cal.carriles, [carril]: e.target.checked };
    else if (punto) {
        // Se guardan en el orden de PUNTOS, no en el de los clics.
        cal.puntos = PUNTOS.map((p) => p.id)
            .filter((id) => (id === punto ? e.target.checked : cal.puntos.includes(id)));
    } else return;
    guardarCal();
    await recalcularCalendario();
});

// El dia entero en una ventana. En la celda del mes no entran quince
// renglones, asi que lo que pasa el tope se ve aca, completo y con lugar.
function abrirDiaCalendario(clave) {
    const eventos = estado.calendario?.eventos;
    if (!eventos) return;
    const conCarril = Boolean(cal.carriles.entrePlanetas && cal.carriles.aLaCarta);
    const { titulo, html } = bloqueDeUnDia(eventos, clave, { conCarril });
    $('#titulo-dia').textContent = titulo;
    $('#cuerpo-dia').innerHTML = html;
    if (!$('#ventana-dia').open) $('#ventana-dia').showModal();
}

$('#ventana-dia').addEventListener('click', async (e) => {
    if (e.target.closest('[data-dia="cerrar"]')) return $('#ventana-dia').close();
    const ev = e.target.closest('[data-ev]')?.dataset.ev;
    if (ev == null) return;
    const x = estado.calendario.eventos[Number(ev)];
    $('#ventana-dia').close();
    irAlTransito(x.jd, x.a || x.punto || 'luna');
});

$('#calendario').addEventListener('click', async (e) => {
    const dia = e.target.closest('[data-cal-dia]')?.dataset.calDia;
    if (dia) return abrirDiaCalendario(dia);
    const formato = e.target.closest('[data-cal-formato]')?.dataset.calFormato;
    const paso = e.target.closest('[data-cal]')?.dataset.cal;
    const accion = e.target.closest('[data-cal-accion]')?.dataset.calAccion;
    const ev = e.target.closest('[data-ev]')?.dataset.ev;
    const item = e.target.closest('[data-cal-item]')?.dataset.calItem;
    if (formato && formato !== cal.formato) {
        cal.formato = formato;
        guardarCal();
        evento('calendario_visto', { formato, carriles: carrilesTexto() });
        await recalcularCalendario();
    } else if (accion === 'imprimir') {
        evento('carta_impresa', { tipo: 'calendario' });
        window.print();
    } else if (paso) {
        const [a, m, d] = estado.calendario.desde.split('-').map(Number);
        const salto = Number(paso) * (porMes() ? 1 : MESES_CALENDARIO);
        estado.calendario = { desde: momentoLocal(new Date(a, m - 1 + salto, d)).fecha };
        await recalcularCalendario();
    } else if (ev != null) {
        const x = estado.calendario.eventos[Number(ev)];
        irAlTransito(x.jd, x.a || x.punto || 'luna');
    } else if (item != null) {
        const t = estado.calendario.lista[Number(item)];
        const { desde, hasta } = periodoCalendario();
        irAlTransito(fechaParaVer(t, desde, hasta), t.a);
    }
});

// ---------- Efemerides graficas ----------

// Lo elegido (periodo, modulo, planetas y puntos) queda en el dispositivo.
const EF_POR_DEFECTO = { anios: 2, modulo: 30, transitan: TRANSITAN_EFEMERIDES, natales: null };
// Que puntos se pueden elegir. Son funciones y no constantes porque los
// opcionales (Ceres a Sedna, el Nodo Sur, la Tierra, la Parte de Fortuna)
// dependen de lo que este prendido en Ajustes -> Puntos de la carta: lo
// que no esta en la carta no tiene linea natal que dibujar.
// La Luna no transita aca: da la vuelta al modulo cada dos dias.
const extrasDeLaCarta = () => PUNTOS_OPCIONALES.filter((p) => enLaCarta(estado.ajustes, p.id));
// En transito solo los que tienen cuerpo que pedirle a la efemeride. El
// Nodo Sur, la Tierra y la Parte de Fortuna son puntos derivados (y la
// Fortuna sale de las casas, que en un transito no existen): van como
// linea natal y no como linea en transito.
const puntosEfTransitan = () => [...PUNTOS, ...extrasDeLaCarta().filter((p) => p.swe != null)]
    .filter((p) => p.id !== 'luna');
const puntosEfNatales = () => [...PUNTOS, ...extrasDeLaCarta(), ...ANGULOS];
let ef = { ...EF_POR_DEFECTO };
try { ef = { ...EF_POR_DEFECTO, ...JSON.parse(localStorage.getItem('tucarta:efemerides') || '{}') }; } catch {}
const guardarEf = () => { try { localStorage.setItem('tucarta:efemerides', JSON.stringify(ef)); } catch {} };

function periodoEfemerides() {
    estado.efemerides ||= { anio: new Date().getFullYear() };
    const a = estado.efemerides.anio;
    return { desde: jdDeFecha(new Date(a, 0, 1)), hasta: jdDeFecha(new Date(a + ef.anios, 0, 1)) };
}

async function calcularEfemerides() {
    const { desde, hasta } = periodoEfemerides();
    // Lo guardado en el dispositivo puede traer un punto opcional que
    // despues se apago en los ajustes: se filtra contra lo que hay hoy.
    const puedenTransitar = new Set(puntosEfTransitan().map((p) => p.id));
    const planetas = ef.transitan.filter((id) => puedenTransitar.has(id));
    try {
        estado.efemerides.datos = await calcularEnWorker({
            tipo: 'efemerides', natal: estado.carta, desde, hasta,
            modulo: ef.modulo, planetas, natales: ef.natales,
            // Los ajustes van para que el worker baje la efemeride de
            // Sedna o de Eris si alguno de los dos entro al grafico:
            // asegurarEfemerides() mira justamente ajustes.puntos.
            ajustes: estado.ajustes
        });
    } catch (err) {
        console.error(err);
        estado.efemerides.datos = null;
    }
    estado.efemerides.cruce = null;
}

const casilla = (grupo, id, nombre, marcada) =>
    `<label class="casilla"><input type="checkbox" data-ef-${grupo}="${id}"${marcada ? ' checked' : ''}> ${escapar(nombre)}</label>`;

function pintarEfemerides() {
    const e = estado.modo === 'efemerides' && estado.efemerides?.datos;
    $('#efemerides').hidden = !e;
    document.body.classList.toggle('vista-efemerides', Boolean(e));
    if (!e) return;
    const { desde, hasta } = periodoEfemerides();
    $('#ef-periodo').textContent = `${fechaCorta(desde)} al ${fechaCorta(hasta)}`;
    $('#ef-subtitulo').dataset.periodo = `del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`;
    $('#ef-subtitulo').textContent = [estado.datos.nombre, 'Tránsitos geocéntricos', `módulo ${ef.modulo}°`].filter(Boolean).join(' · ');
    $('#ef-anios').value = String(ef.anios);
    $('#ef-modulo').value = String(ef.modulo);
    // Los opcionales apagados no se listan: el renglon de abajo lleva a
    // prenderlos, que es donde se decide si entran en la carta.
    const faltan = PUNTOS_OPCIONALES.length - extrasDeLaCarta().length;
    const masPuntos = faltan
        ? `<p class="nota ef-mas-puntos">Para sumar otros puntos (${faltan} apagados), prendelos en `
            + '<button type="button" data-accion="abrir-ajustes" data-seccion="ajustes-puntos">Puntos de la carta</button>.</p>'
        : '';
    $('#ef-transitan').innerHTML = puntosEfTransitan()
        .map((p) => casilla('t', p.id, NOMBRE_PUNTO[p.id] || p.nombre, ef.transitan.includes(p.id))).join('') + masPuntos;
    $('#ef-natales').innerHTML = puntosEfNatales()
        .map((p) => casilla('n', p.id, NOMBRE_PUNTO[p.id] || p.nombre, !ef.natales || ef.natales.includes(p.id))).join('') + masPuntos;
    $('#ef-grafico').innerHTML = dibujarEfemerides(e, { hoy: jdDeFecha(new Date()) });
    pintarDetalleEf();
}

function pintarDetalleEf() {
    const e = estado.efemerides.datos;
    const c = e.cruces[estado.efemerides.cruce];
    $('#ef-detalle').innerHTML = !c
        ? 'Pasá el mouse para ver la fecha y el grado; tocá un aspecto para ver el detalle.'
        : `<strong>${escapar(NOMBRE_PUNTO[c.a])} en tránsito, ${escapar(NOMBRE_ASPECTO[c.aspecto].toLowerCase())} a ${escapar(NOMBRE_PUNTO[c.b])} natal</strong>` +
          ` · exacto el ${fechaCorta(c.jd)} <button type="button" class="boton-texto en-linea" data-ef-ver>Ver en la rueda</button>`;
    document.querySelectorAll('#ef-grafico .ef-cruce').forEach((g) => g.classList.toggle('sel', Number(g.dataset.cruce) === estado.efemerides.cruce));
}

async function recalcularEfemerides() {
    guardarEf();
    $('#cargando').hidden = false;
    await calcularEfemerides();
    $('#cargando').hidden = true;
    pintarEfemerides();
}

// Pantalla completa del grafico (con el modo del navegador o, si no hay,
// agrandando la seccion sobre la pagina).
async function efPantallaCompleta(entrar) {
    const s = $('#efemerides');
    if (entrar) {
        evento('pantalla_completa', { vista: 'efemerides' });
        try {
            if (!s.requestFullscreen) throw new Error('sin pantalla completa');
            await s.requestFullscreen({ navigationUI: 'hide' });
        } catch {
            s.classList.add('completa');
            document.body.classList.add('sin-scroll');
        }
    } else {
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
        s.classList.remove('completa');
        document.body.classList.remove('sin-scroll');
    }
}
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#efemerides').classList.contains('completa')) efPantallaCompleta(false);
});

async function descargarEfemerides(boton, modo = 'descargar') {
    const d = estado.datos;
    const { desde, hasta } = periodoEfemerides();
    const cs = getComputedStyle(document.body);
    const color = (v) => cs.getPropertyValue(v).trim();
    boton.disabled = true;
    try {
        const blob = await imagenEfemerides($('#ef-grafico svg'), {
            titulo: d.nombre ? `Efemérides gráficas de ${d.nombre}` : 'Efemérides gráficas',
            datos: `Tránsitos geocéntricos · módulo ${ef.modulo}° · del ${fechaCorta(desde)} al ${fechaCorta(hasta)}`,
            colores: { fondo: color('--bg'), texto: color('--texto'), suave: color('--texto-suave') }
        });
        const anio = estado.efemerides.anio;
        const nombre = `efemerides-${slug(d.nombre || 'natal') || 'natal'}-${anio}-${anio + ef.anios - 1}.png`;
        const como = modo === 'compartir'
            ? await compartirImagen(blob, nombre, 'Efemérides gráficas')
            : await entregarImagen(blob, nombre);
        if (como !== 'cancelada') evento('imagen_descargada', { vista: 'efemerides', fondo: tema, como, modo });
    } catch (err) {
        console.error(err);
        $('#ef-detalle').textContent = 'No pudimos armar la imagen. Probá de nuevo.';
    }
    boton.disabled = false;
}

$('#efemerides').addEventListener('click', async (e) => {
    const accion = e.target.closest('[data-ef-accion]')?.dataset.efAccion;
    if (accion === 'completa') return efPantallaCompleta(true);
    if (accion === 'salir') return efPantallaCompleta(false);
    if (accion === 'imprimir') {
        evento('carta_impresa', { tipo: 'efemerides' });
        return window.print();
    }
    // Compartir y descargar ya no son dos botones: se elige en la ventana.
    if (accion === 'compartir') return abrirAnexo('ef-compartir', e.target.closest('button'));
    const paso = e.target.closest('[data-ef]')?.dataset.ef;
    const cruce = e.target.closest('[data-cruce]')?.dataset.cruce;
    if (paso) {
        estado.efemerides.anio += Number(paso) * ef.anios;
        await recalcularEfemerides();
    } else if (cruce != null) {
        estado.efemerides.cruce = Number(cruce);
        pintarDetalleEf();
    } else if (e.target.closest('[data-ef-ver]')) {
        // A la rueda doble, el dia exacto del aspecto.
        const c = estado.efemerides.datos.cruces[estado.efemerides.cruce];
        estado.modo = 'transitos';
        estado.seleccion = ['t-' + c.a];
        estado.transito = momentoLocal(fechaDeJd(c.jd));
        await calcularTransitos();
        pintar();
        $('.modo-carta').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
});

$('#efemerides').addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'ef-anios') ef.anios = Number(t.value);
    else if (t.id === 'ef-modulo') ef.modulo = Number(t.value);
    else if (t.dataset.efT) {
        ef.transitan = [...document.querySelectorAll('[data-ef-t]:checked')].map((c) => c.dataset.efT);
    } else if (t.dataset.efN) {
        const marcados = [...document.querySelectorAll('[data-ef-n]:checked')].map((c) => c.dataset.efN);
        // `null` significa "todos": se compara contra la lista que se esta
        // mostrando, que crece con los opcionales prendidos. Con el numero
        // fijo de antes, un extra prendido hacia que nunca diera "todos".
        ef.natales = marcados.length === puntosEfNatales().length ? null : marcados;
    } else return;
    const abierto = $('.ef-ajustes').open;
    await recalcularEfemerides();
    $('.ef-ajustes').open = abierto;
});

// Lectura de fecha y grado bajo el mouse (o el dedo).
$('#ef-grafico').addEventListener('pointermove', (e) => {
    const svg = e.target.closest('svg');
    const datos = estado.efemerides?.datos;
    if (!svg || !datos) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const g = geometria(datos);
    const linea = svg.querySelector('.ef-cursor');
    const texto = svg.querySelector('.ef-lectura');
    const dentro = g.dentro(p.x, p.y);
    linea.setAttribute('visibility', dentro ? 'visible' : 'hidden');
    texto.setAttribute('visibility', dentro ? 'visible' : 'hidden');
    if (!dentro) return;
    const grado = g.grado(p.y);
    const gr = Math.floor(grado);
    const min = Math.floor((grado - gr) * 60);
    linea.setAttribute('x1', p.x);
    linea.setAttribute('x2', p.x);
    texto.setAttribute('x', p.x + (p.x > 900 ? -8 : 8));
    texto.setAttribute('text-anchor', p.x > 900 ? 'end' : 'start');
    texto.textContent = `${fechaCorta(g.jd(p.x))} · ${gr}°${String(min).padStart(2, '0')}'`;
});
$('#ef-grafico').addEventListener('pointerleave', () => {
    document.querySelectorAll('#ef-grafico .ef-cursor, #ef-grafico .ef-lectura').forEach((x) => x.setAttribute('visibility', 'hidden'));
});

formTransito.addEventListener('click', (e) => {
    const paso = e.target.closest('[data-paso]')?.dataset.paso;
    if (!paso) return;
    const t = fechaDeTransito(estado.transito);
    if (paso === 'hoy') return cambiarTransito(momentoLocal(new Date()));
    if (paso === '-dia' || paso === '+dia') t.setDate(t.getDate() + (paso === '+dia' ? 1 : -1));
    if (paso === '-mes' || paso === '+mes') t.setMonth(t.getMonth() + (paso === '+mes' ? 1 : -1));
    cambiarTransito(momentoLocal(t));
});

formTransito.addEventListener('change', (e) => {
    const f = formTransito.elements;
    if (e.target === f.fecha) f.fecha.value = completarFecha(f.fecha.value.trim());
    const fecha = fechaIso(f.fecha.value.trim());
    if (!fecha) return; // fecha a medio escribir: se espera
    cambiarTransito({ fecha, hora: `${f.hh.value}:${f.mm.value}` });
});
formTransito.addEventListener('submit', (e) => e.preventDefault());

// Las veinticinco posiciones salen de entrada, cerradas y sin texto: el <summary> se
// arma con la carta y no necesita la red. El texto de cada una se pide cuando
// la persona la abre. Antes eran tres y se pedian las tres juntas al calcular;
// con veinticinco eso serian veinticinco pedidos de algo que casi nadie va a leer.
function pintarInterpretaciones() {
    const caja = $('#interpretaciones');
    caja.innerHTML = bloquesInterpretacion(estado.carta);
}

// Cache de esta carta: ruta -> posicion, para encontrarla al abrir.
function posicionDe(ruta) {
    return posicionesInterpretacion(estado.carta).find((p) => p.ruta === ruta);
}

async function abrirInterpretacion(det) {
    if (det.dataset.cargado) return;
    const ruta = det.dataset.texto;
    const pos = posicionDe(ruta);
    if (!pos) return;

    // Marcar antes del await: dos toggle seguidos no tienen que pedir dos veces.
    det.dataset.cargado = '1';
    const carta = estado.carta;
    const textos = await textosInterpretacion([ruta]);

    // Si mientras llegaba el texto se calculo otra carta, este <details> ya no
    // esta en la pagina: escribirlo seria pisar la carta nueva.
    if (estado.carta !== carta || !det.isConnected) return;
    const cuerpo = det.querySelector('.interpretacion-cuerpo');
    if (cuerpo) cuerpo.innerHTML = cuerpoInterpretacion(pos, textos[ruta]);
}

$('#interpretaciones').addEventListener('toggle', (e) => {
    const det = e.target.closest('details.interpretacion');
    if (det?.open) abrirInterpretacion(det);
}, true); // el toggle no burbujea: hay que escucharlo en la fase de captura

// Clics a las paginas de /carta-natal/. Es la unica forma de saber si este
// enlazado sirvio sin esperar tres meses a Search Console.
$('#interpretaciones').addEventListener('click', (e) => {
    const a = e.target.closest('a[data-posicion]');
    if (a) evento('carta_natal_abierta', { posicion: a.dataset.posicion });
});

// ---------- Interacciones del resultado ----------

// Elegir un punto. `sumar` lo agrega al grupo en vez de reemplazarlo:
// con ctrl (o cmd en Mac), o con el boton + prendido, que es el camino
// del telefono, donde no hay teclas que apretar.
function elegirPunto(id, sumar = false) {
    const ya = estado.seleccion.includes(id);
    estado.seleccion = sumar
        ? (ya ? estado.seleccion.filter((x) => x !== id) : [...estado.seleccion, id])
        : (ya && estado.seleccion.length === 1 ? [] : [id]);
    pintarRueda();
}

// Soltar todo lo elegido. El estado se limpia a mano en muchos lados
// (cambiar de carta, de vista, de lugar), pero ahi lo que sigue es un
// `pintar()` entero; esto es el gesto de la rueda y solo repinta la rueda.
function soltarSeleccion() {
    if (!estado.seleccion.length) return false;
    estado.seleccion = [];
    pintarRueda();
    return true;
}

// El + de la rueda: mientras esta prendido, cada toque suma al grupo.
let sumando = false;
const conSumar = (e) => sumando || e.ctrlKey || e.metaKey || e.shiftKey;

// Tocar un planeta lo elige; tocar el vacio suelta todo. El cuadro del
// SVG cubre todo el aire alrededor del circulo (`.fondo-rueda` no recibe
// clicks), asi que "picar afuera de la rueda" cae aca. A proposito no es
// un listener en `document`: ahi tocar el engranaje de ajustes o el boton
// de pantalla completa apagaria la seleccion, que no es lo que se pidio.
// El modo + no se apaga: queda prendido para armar otro grupo.
$('#rueda').addEventListener('click', (e) => {
    const g = e.target.closest('[data-punto]');
    if (g) elegirPunto(g.dataset.punto, conSumar(e));
    else soltarSeleccion();
});
$('#rueda').addEventListener('keydown', (e) => {
    const g = e.target.closest('[data-punto]');
    if (g && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        elegirPunto(g.dataset.punto, conSumar(e));
    }
});
// ---------- Los (i) de la pagina ----------
//
// Cada boton con data-info abre la misma ventana con el texto que le
// toca. Sumar una explicacion nueva en cualquier parte de la pagina es
// un boton con su clave y una entrada mas en esta tabla: no hay una
// ventana ni un listener por cada una.
//
// No confundir con `data-ayuda`, que es el "?" de al lado del lugar:
// ese despliega una nota ahi mismo y no abre ninguna ventana.
const INFOS = {
    'guia-empezar': {
        titulo: '¿Querés aprender a usarla?',
        cuerpo: `<p><a href="/cartas/instructivo/" target="_blank" rel="noopener">Mirá el
            instructivo</a>: cada parte, paso a paso, con la calculadora de verdad.</p>`
    },
    'varios-puntos': {
        titulo: 'Varios planetas a la vez',
        cuerpo: `<p>Tocando el <strong>+</strong> podés sumar varios planetas para ver los
            aspectos que hacen entre ellos. Los demás quedan apagados.</p>
            <p class="nota">En la computadora es lo mismo con ctrl (o cmd en Mac) mientras hacés clic,
            sin tocar el +. Para volver a uno solo, apagá el + y tocá cualquier planeta.</p>`
    },
    'como-calculamos': {
        titulo: 'Cómo calculamos las cartas',
        cuerpo: `<p>Las posiciones las calcula <strong>Swiss Ephemeris</strong> (versión 2.10.03),
            la misma biblioteca que usan los programas de escritorio y las páginas habituales,
            compilada para que corra <strong>dentro de tu navegador</strong>: tus datos de
            nacimiento no viajan a ningún servidor.</p>
            <p>El Sol, la Luna, los planetas, el Nodo Norte verdadero y la Luna Negra media salen
            del modelo analítico de <strong>Moshier</strong>, que no necesita archivos. Quirón y
            los asteroides salen de las efemérides de Swiss Ephemeris, y Sedna y Eris traen la
            suya, que se baja recién cuando los prendés.</p>
            <p>El Zodíaco es <strong>tropical</strong>, y el sistema de casas es
            <strong>Placidus</strong> por defecto (en los ajustes están Koch, Iguales, Enteras,
            Regiomontanus, Campanus y Porfirio).</p>
            <p>Cada cambio se compara contra cartas calculadas en <strong>Solar Fire</strong>, y
            la prueba falla si alguna posición o alguna cúspide se corre más de
            <strong>un minuto de arco</strong>. La diferencia que conocemos y aceptamos es el
            Nodo verdadero, donde Moshier puede irse hasta unos 47 segundos de arco: entra en la
            tolerancia y nos ahorra 1,3 MB de descarga.</p>
            <p>Los lugares salen de un índice propio armado desde <strong>GeoNames</strong>,
            que viaja con la calculadora: Argentina, Uruguay y España completos, y el resto del
            mundo con las ciudades de más de mil habitantes. Si lo que buscás no está ahí, le
            preguntamos a GeoNames en vivo, y ahí va sólo el nombre que escribiste en el campo
            del lugar. Y si tampoco aparece, podés cargar la latitud y la longitud a mano.</p>
            <p class="nota">El huso horario tiene su propia explicación, en el panel
            <em>Huso horario usado</em> que está debajo de la rueda.</p>`
    },
    'husos': {
        titulo: 'De dónde sale el huso horario',
        cuerpo: `<p>De la <strong>base de husos de IANA</strong> (tzdata), la misma que usan los
            sistemas operativos, en una versión fija que viaja con la calculadora. De 544 zonas
            tenemos la historia completa, hora por hora; cada una es un archivo chico que se baja
            cuando hace falta.</p>
            <p>Armamos esa base nosotros en vez de preguntarle al navegador porque el navegador
            dice <em>cuánto</em> hay que corregir y no <em>por qué</em>: no separa el huso de base
            del horario de verano. Acá se ven los dos por separado, y los dos se pueden corregir
            a mano. En las zonas que quedaron afuera mostramos sólo el total, que es todo lo que
            se sabe ahí.</p>
            <p>Si la hora que cargaste <strong>cayó justo en un cambio de hora</strong>, hay dos
            lecturas posibles (o ninguna): la calculadora lo avisa y te deja elegir cuál
            corresponde, y lo elegido queda guardado con la carta.</p>
            <p><strong>Antes de 1970</strong> la base es menos confiable en todo el mundo: ahí la
            carta avisa que el huso es tentativo. Si el Ascendente o las casas no te cierran, ese
            es el primer lugar donde mirar.</p>
            <p>En unos pocos tramos <strong>corregimos la base</strong>, y la regla es estricta:
            sólo donde tzdata misma avisa que su dato no está verificado y hay fuentes mejores
            que la contradicen. Lo que buscamos no es ser fieles a una fuente sino llegar a la
            hora que marcaban los relojes de verdad. El caso grande es el horario de verano
            argentino de 1990 a 1993, donde provincia por provincia hicimos pie en la tabla de la
            hora oficial del Servicio de Hidrografía Naval, el decreto nacional 1074/89 y las
            leyes provinciales 7992 de Córdoba y 6607 de Salta. Cada corrección está escrita en
            el código con su fuente.</p>`
    },
    'guia-revolucion': {
        titulo: 'La revolución solar',
        cuerpo: `<p>Es la carta del <strong>instante exacto en que el Sol vuelve a la longitud
            que tenía al nacer</strong>, al grado, al minuto y al segundo. Por eso puede caer el
            día antes o el día después del cumpleaños.</p>
            <p>El lugar decide la hora local, el Ascendente y las casas: si el cumpleaños se pasa
            en otro lado se cambia con <em>Cambiar lugar</em> y la revolución se recalcula. Sin
            elegir ninguno se usa el de nacimiento, y el que elijas queda guardado con esa carta,
            en tu dispositivo.</p>
            <p class="nota">Comparada contra Solar Fire, igual que la natal.</p>`
    },
    'guia-transitos': {
        titulo: 'Los tránsitos',
        cuerpo: `<p>Son las <strong>posiciones reales del cielo</strong> en la fecha y la hora
            que elijas, calculadas igual que una carta natal y dibujadas afuera de la tuya.</p>
            <p>Los aspectos que se trazan son los de los planetas en tránsito <strong>a los
            puntos de tu carta</strong>; cuáles se miran, con qué orbe y qué puntos los reciben
            sale de <em>Ajustes del cálculo</em>.</p>
            <p class="nota">En <em>Tránsitos actuales</em> no hay carta natal: las casas y el
            Ascendente son los del lugar donde estás.</p>`
    },
    'guia-progresiones': {
        titulo: 'Las progresiones',
        cuerpo: `<p>Progresiones secundarias: <strong>un día después del nacimiento vale un año
            de vida</strong>. Las posiciones de una fecha progresada son las reales de ese día,
            así que salen del mismo cálculo que cualquier carta.</p>
            <p>El <strong>Ascendente y el Medio Cielo progresados</strong> van por arco solar en
            longitud. En <em>Ajustes del cálculo</em> están también arco solar en ascensión recta
            y Naibod.</p>
            <p>Las <strong>lunas nuevas progresadas</strong> son las conjunciones de Sol y Luna
            en ese mismo tiempo progresado: la anterior al nacimiento y la última que se cumplió.
            Antes de los 29 años y medio las dos son la misma.</p>`
    },
    'guia-lunaciones': {
        titulo: 'Las lunas nuevas y llenas',
        cuerpo: `<p>El <strong>instante exacto</strong> de la conjunción (luna nueva) o de la
            oposición (luna llena) entre el Sol y la Luna, al minuto. Arranca en la más cercana
            a hoy.</p>
            <p>Con la carta natal adentro, debajo de la rueda dice en qué casa cae, en qué grado
            y en qué signo.</p>
            <p class="nota">La carta de la lunación sola se levanta en un lugar, que se cambia
            con <em>Cambiar lugar</em>: es el que decide sus casas y su Ascendente.</p>`
    },
    'guia-calendario': {
        titulo: 'El calendario de tránsitos',
        cuerpo: `<p>Los <strong>instantes exactos</strong> de cada aspecto, cada ingreso de
            signo, cada retrogradación y cada fase de la Luna, en la hora de tu dispositivo.</p>
            <p>Qué entra —los aspectos entre tránsitos, los que van a tu carta, los ingresos, las
            lunaciones y qué planetas transitan— se elige en <em>Qué mostrar</em>. <strong>Qué
            aspectos se miran y con qué orbe sale de <em>Ajustes del cálculo</em></strong>.</p>
            <p><em>Períodos</em> es la otra mirada: los tránsitos lentos sobre tu carta, con
            cuándo entran en orbe, cuándo son exactos, en cuántas pasadas y cuándo salen.</p>`
    },
    'guia-efemerides': {
        titulo: 'Las efemérides gráficas',
        cuerpo: `<p>Cada línea es un planeta en tránsito a lo largo del tiempo, y cada punteada
            horizontal es un punto de tu carta. <strong>Donde se cruzan hay un aspecto
            exacto</strong>, marcado con su glifo.</p>
            <p>El eje vertical va de 0° al <strong>módulo</strong>, así que todos los signos
            quedan superpuestos y lo que se mira es el grado. Por eso el módulo decide qué
            aspectos aparecen: 30° los muestra todos, 45° deja los tensos y 90° sólo la
            conjunción, la cuadratura y la oposición.</p>`
    },
    'guia-sinastria': {
        titulo: 'Sinastría y carta compuesta',
        cuerpo: `<p><strong>Sinastría</strong>: las dos cartas en la misma rueda, una adentro y
            otra afuera. Los aspectos que se trazan son los de una carta con la otra.</p>
            <p><strong>Carta compuesta</strong>: una sola carta armada con los <strong>puntos
            medios</strong> de las dos.</p>`
    },
    'guia-superponer': {
        titulo: 'Superponer tres cálculos',
        cuerpo: `<p>La natal adentro y <strong>dos anillos más</strong> alrededor, cada uno con
            el cálculo que elijas: tránsitos, progresiones, revolución solar o dracónica.</p>
            <p>Cada anillo se mueve con sus propios controles, los mismos que en su vista, y la
            esquina de la rueda dice qué es cada uno, con su Ascendente y su Medio Cielo.</p>`
    },
    'guia-relocalizada': {
        titulo: 'Relocalizada y dracónica',
        cuerpo: `<p><strong>Relocalizada</strong>: el mismo instante del nacimiento leído en otro
            lugar. Los planetas quedan donde estaban —el cielo no cambia—; cambian el Ascendente,
            el Medio Cielo y las casas.</p>
            <p><strong>Dracónica</strong>: a cada punto de la carta se le resta la longitud del
            Nodo Norte, que así queda en 0° de Aries. Las distancias no cambian, así que los
            aspectos son los mismos que en la natal. Se arma desde el Nodo real; en <em>Ajustes
            del cálculo</em> se puede pasar al Nodo medio, y la esquina de la rueda dice cuál se
            usó.</p>
            <p class="nota">Los tránsitos dracónicos se miden desde el Nodo de ese día, no desde
            el natal.</p>`
    },
    'guia-mis-cartas': {
        titulo: 'Mis cartas',
        cuerpo: `<p>Las cartas que guardás quedan <strong>en ese dispositivo</strong>. Si entrás
            con tu cuenta —la misma de la escuela de Seba Bru— quedan en la cuenta y las tenés
            desde el teléfono y desde la computadora.</p>
            <p>Las de un programa astrológico se importan desde la primera pantalla. El archivo
            <strong>se lee en tu navegador</strong> y no se sube a ningún lado, y cada carta usa
            el huso y las coordenadas que trae el archivo.</p>`
    },
    'guia-ajustes': {
        titulo: 'Los ajustes del cálculo',
        cuerpo: `<p>Cada cambio <strong>se aplica en el momento</strong>: no hay botón de
            guardar, y lo elegido vale para todas tus cartas.</p>
            <p>Acá están el sistema de casas, qué puntos entran en el gráfico, qué aspectos se
            miran y con qué orbe, qué puntos los reciben, y cómo avanzan el Ascendente y el Medio
            Cielo progresados.</p>
            <p class="nota"><em>Volver a los valores por defecto</em>, al final, deshace todo.</p>`
    },
    'guia-animar': {
        titulo: 'Animar la carta',
        cuerpo: `<p>La carta <strong>se recalcula sola</strong>, momento a momento, con el paso
            que elijas: de un minuto a un año.</p>
            <p>En la carta natal lo que se mueve es la <strong>hora de nacimiento</strong>, en el
            mismo lugar: con pasos de pocos minutos se ve girar el Ascendente y las casas. En las
            cartas de un momento —los tránsitos actuales, la lunación sola— lo que corre es el
            reloj.</p>
            <p class="nota"><em>Volver al original</em> deshace la animación, y <em>Guardar este
            momento</em> lo deja en Mis cartas como un evento.</p>`
    },
    'guia-compartir': {
        titulo: 'Imprimir, compartir e instalar',
        cuerpo: `<p><strong>Imprimir</strong> arma una hoja A4 y antes pregunta qué referencias
            van debajo de la rueda —los planetas, los signos, la grilla de aspectos—, para quien
            no conoce los símbolos.</p>
            <p><strong>Compartir</strong> arma una imagen de la carta. Puede llevar el enlace que
            la abre ya calculada, y ese enlace <strong>lleva la fecha, la hora y el lugar</strong>:
            por eso va sólo si prendés la casilla.</p>
            <p><strong>Instalar</strong> la deja como una app más en el teléfono o en la
            computadora: abre sin la barra del navegador y funciona sin internet.</p>`
    }
};

// El paso a paso de cada parte, con su clip, vive en el instructivo
// (/cartas/instructivo/). Se abre en pestaña nueva a proposito: la carta
// calculada se queda donde esta.
const PARTE_DEL_INSTRUCTIVO = {
    'como-calculamos': 'calcular',
    'guia-revolucion': 'revolucion',
    'guia-transitos': 'transitos',
    'guia-progresiones': 'progresiones',
    'guia-lunaciones': 'lunaciones',
    'guia-calendario': 'calendario',
    'guia-efemerides': 'efemerides',
    'guia-sinastria': 'sinastria',
    'guia-superponer': 'superponer',
    'guia-relocalizada': 'relocalizada',
    'guia-mis-cartas': 'mis-cartas',
    'guia-ajustes': 'ajustes',
    'guia-animar': 'animar',
    'guia-compartir': 'compartir'
};

// Cualquier emergente se cierra tocando afuera, como ya lo cerraba
// Escape (eso lo hace <dialog> solo). Un unico listener para los diez:
// el click del fondo oscuro llega con el <dialog> como target.
//
// Dos cuidados. El padding de la ventana tambien reporta el <dialog>, asi
// que se compara contra su caja: si no, el dedo que cae en el borde de
// adentro la cierra. Y `detail === 0` es un click que no vino del mouse
// (Enter sobre un boton, por ejemplo): ahi clientX y clientY son 0, que
// cae "afuera" de cualquier ventana.
document.addEventListener('click', (e) => {
    if (e.detail === 0 || e.target.tagName !== 'DIALOG') return;
    const d = e.target;
    const r = d.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right
        && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dentro) d.close();
});

const ventanaInfo = $('#ventana-info');
document.addEventListener('click', (e) => {
    if (e.target.closest('[data-info-cerrar]')) { ventanaInfo.close(); return; }
    const boton = e.target.closest('[data-info]');
    const clave = boton?.dataset.info;
    const a = clave && INFOS[clave];
    if (!a) return;
    // Un (i) puede vivir adentro de un <summary> (el del panel del huso):
    // ahi cualquier clic abre y cierra el <details>, asi que se corta.
    if (boton.closest('summary')) e.preventDefault();
    $('#titulo-info').textContent = a.titulo;
    const parte = PARTE_DEL_INSTRUCTIVO[clave];
    $('#cuerpo-info').innerHTML = a.cuerpo + (parte
        ? `<p class="nota instructivo-mas"><a href="/cartas/instructivo/#${parte}"
            target="_blank" rel="noopener">Ver el paso a paso, con el clip</a></p>`
        : '');
    if (!ventanaInfo.open) ventanaInfo.showModal();
});

document.querySelectorAll('[data-accion="sumar-puntos"]').forEach((b) =>
    b.addEventListener('click', () => {
        sumando = !sumando;
        document.querySelectorAll('[data-accion="sumar-puntos"]')
            .forEach((x) => x.setAttribute('aria-pressed', String(sumando)));
    }));

// Pestañas de las tablas.
document.querySelectorAll('.pestanas [role="tab"]').forEach((tab) => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.pestanas [role="tab"]').forEach((t) => {
            const activa = t === tab;
            t.setAttribute('aria-selected', String(activa));
            $('#' + t.getAttribute('aria-controls')).hidden = !activa;
        });
    });
});

// Panel del huso.
$('#huso-contenido').addEventListener('click', (e) => {
    const accion = e.target.closest('[data-accion]')?.dataset.accion;
    const d = estado.datos;
    if (accion === 'corregir-huso') {
        irAlCorrectorDelHuso();
    } else if (accion === 'aplicar-huso') {
        const c = $('#huso-contenido');
        d.correccion = {
            base: Number(c.querySelector('[name="huso-base"]').value),
            verano: Number(c.querySelector('[name="huso-verano"]').value)
        };
        d.eleccion = 0;
            evento('huso_corregido', { tentativo: estado.tz.tentativo });
        calcular();
    } else if (accion === 'huso-iana') {
        d.correccion = null;
        calcular();
    }
});
$('#huso-contenido').addEventListener('change', (e) => {
    if (e.target.name === 'eleccion-huso') {
        estado.datos.eleccion = Number(e.target.value);
        calcular();
    }
});

// ---------- Ajustes del calculo ----------
//
// En una ventana, como Mi cuenta: se abre desde la esquina de la rueda y
// desde el menu de la cuenta, con o sin carta en pantalla. Valen para
// todas las cartas y se guardan en el dispositivo.

const ventanaAjustes = $('#ventana-ajustes');
const ajustesAbiertos = () => ventanaAjustes.open;

// Con `seccion` (el id de un <details> del panel) abre ese desplegable y
// los que lo contienen: los de aspectos estan anidados, y abrir solo el de
// adentro no muestra nada.
function abrirAjustes(seccion = null) {
    $('#form-ajustes').innerHTML = panelAjustes(estado.ajustes);
    if (!ventanaAjustes.open) ventanaAjustes.showModal();
    if (!seccion) return;
    const d = $('#form-ajustes').querySelector('#' + seccion);
    if (!d) return;
    for (let x = d; x; x = x.parentElement?.closest('details')) x.open = true;
    d.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
ventanaAjustes.addEventListener('click', (e) => {
    if (e.target.closest('[data-ajustes="cerrar"]')) ventanaAjustes.close();
});

// El panel se repinta entero en cada cambio (los orbes de los angulos se
// prenden y apagan solos, por ejemplo). Eso cerraria los desplegables, asi
// que se anota cuales estaban abiertos y se vuelven a abrir.
function pintarPanelAjustes() {
    const abiertos = [...$('#form-ajustes').querySelectorAll('details[id]')]
        .filter((d) => d.open).map((d) => d.id);
    $('#form-ajustes').innerHTML = panelAjustes(estado.ajustes);
    for (const id of abiertos) {
        const d = $('#form-ajustes').querySelector('#' + id);
        if (d) d.open = true;
    }
}

// Cambiar un ajuste recalcula la carta que se este mirando; sin carta
// abierta, solo se guarda y vale para la proxima.
function ajusteCambiado() {
    guardarAjustes(estado.ajustes);
    if (estado.datos) calcular();
    else pintarPanelAjustes();
}

$('#form-ajustes').addEventListener('change', () => {
    estado.ajustes = ajustesDesde($('#form-ajustes'), estado.ajustes);
    ajusteCambiado();
});
// "Todos" y "Ninguno" de cada submenu: marcan o desmarcan las casillas
// cuyo nombre empieza con el prefijo.
$('#form-ajustes').addEventListener('click', (e) => {
    const marcar = e.target.closest('[data-marcar]')?.dataset.marcar;
    if (marcar) {
        const [prefijo, que] = marcar.split(':');
        // "Solo asteroides": Ceres, Palas, Juno y Vesta, y nada mas.
        const soloAsteroides = ['ceres', 'palas', 'juno', 'vesta'];
        // "Puntos mas frecuentes": los diez planetas, el Nodo, Lilith y
        // Quiron, o sea la carta como sale sin tocar nada.
        const deSiempre = PUNTOS.map((p) => p.id);
        $('#form-ajustes').querySelectorAll(`input[type="checkbox"][name^="${prefijo}-"]`)
            .forEach((c) => {
                const id = c.name.slice(prefijo.length + 1);
                c.checked = que === 'todos'
                    || (que === 'asteroides' && soloAsteroides.includes(id))
                    || (que === 'siempre' && deSiempre.includes(id));
            });
        estado.ajustes = ajustesDesde($('#form-ajustes'), estado.ajustes);
        return ajusteCambiado();
    }
    if (e.target.closest('[data-accion="ajustes-defecto"]')) {
        try { localStorage.removeItem('tucarta:ajustes'); } catch {}
        estado.ajustes = leerAjustes();
        ajusteCambiado();
    }
});

// Otra carta / borrar.
document.querySelector('.acciones').addEventListener('click', (e) => {
    const accion = e.target.closest('[data-accion]')?.dataset.accion;
    if (accion === 'otra-carta') {
        mostrarFormulario();
    } else if (accion === 'borrar') {
        if (!confirm('Se borran de este dispositivo tus datos, tus ajustes y las cartas guardadas en él. ¿Seguimos?')) return;
        try {
            localStorage.removeItem(CLAVE_DATOS);
            localStorage.removeItem('tucarta:ajustes');
            localStorage.removeItem('tucarta:tema');
            localStorage.removeItem('tucarta:tipo');
        } catch {}
        almacenLocal.borrarTodas();
        estado.ajustes = leerAjustes();
        form.reset();
        lugarElegido = null;
        mostrarFormulario();
    } else if (accion === 'sin-internet') {
        descargarLugares(e.target.closest('button'));
    }
});

// ---------- Los lugares, para usar sin internet ----------
// El indice son 6.751 archivos (33 MB) y no entra en el precache del service
// worker: se bajan aca, de a tandas, y quedan en el cache 'lugares'. Se puede
// cortar y seguir despues: lo ya bajado no se vuelve a pedir.
async function descargarLugares(boton) {
    const aviso = $('#aviso-sin-internet');
    const decir = (txt) => { aviso.hidden = false; aviso.textContent = txt; };
    if (!navigator.onLine) return decir('Para guardarlos hace falta internet. Probá cuando tengas conexión.');

    boton.disabled = true;
    const textoOriginal = boton.textContent;
    boton.textContent = 'Guardando...';
    try {
        const base = import.meta.env.BASE_URL + 'lugares/';
        const claves = await (await fetch(base + 'todos.json')).json();
        const cache = await caches.open('lugares');
        let listos = 0;
        let fallaron = 0;
        const TANDA = 24;
        for (let i = 0; i < claves.length; i += TANDA) {
            await Promise.all(claves.slice(i, i + TANDA).map(async (k) => {
                const url = base + k + '.json';
                try {
                    // Lo que ya esta guardado no se vuelve a pedir.
                    if (await cache.match(url)) return;
                    const r = await fetch(url);
                    if (r.ok) await cache.put(url, r.clone());
                    else fallaron++;
                } catch {
                    fallaron++;
                }
            }));
            listos = Math.min(i + TANDA, claves.length);
            decir(`Guardando los lugares: ${Math.round(listos / claves.length * 100)}%`);
        }
        decir(fallaron
            ? `Listo, con ${fallaron} archivos que no se pudieron bajar. Volvé a tocar el botón para completarlos.`
            : 'Listo: ya podés buscar lugares sin internet.');
        evento('lugares_sin_internet', {});
    } catch (err) {
        decir('No se pudieron guardar. Probá de nuevo en un rato.');
    } finally {
        boton.disabled = false;
        boton.textContent = textoOriginal;
    }
}

$('#resultado').addEventListener('click', (e) => {
    if (e.target.closest('[data-accion="volver"]')) mostrarFormulario();
});

function mostrarFormulario() {
    pararAnimacion();
    estado.animacion = null;
    $('#resultado').hidden = true;
    form.hidden = false;
    $('.intro').hidden = false;
    pintarMisCartas();
    pintarAhoraInicio();
    window.scrollTo({ top: 0 });
}

// ---------- Mis cartas ----------

// Al iniciar sesion se cambia por el almacen de la cuenta.
let almacen = almacenLocal;
let guardadas = [];
let visibles = []; // las de la lista, con el filtro por tipo

// Con la sesion iniciada: el titulo, "Mis cartas" y "Calculá una nueva
// carta". Sin sesion: la pregunta y el texto de bienvenida, y "Mis cartas"
// si hay cartas en el dispositivo.

// Si la ultima vez habia sesion, "Mis cartas" se muestra desde el arranque
// (en gris, con la ruedita, sin desplegarse) mientras Firebase confirma la
// sesion y llegan las cartas de la cuenta.
let esperandoCuenta = (() => { try { return localStorage.getItem('tucarta:sesion') === '1'; } catch { return false; } })();
let errorCartas = false;
let porBorrar = null; // la carta que pide confirmar el borrado
let pedidoCartas = 0;

async function pintarMisCartas() {
    const n = ++pedidoCartas;
    if (esperandoCuenta) { pintarListaCartas(); return; }
    // Si ya tenemos la lista en memoria (viene de la carta que se estaba
    // viendo), se muestra al toque y el pedido a la cuenta la refresca por
    // detras: si no, al volver del resultado la lista tarda en aparecer.
    if (guardadas.length) { porBorrar = null; errorCartas = false; pintarListaCartas(); }
    let lista = [];
    let error = false;
    try { lista = await almacen.listar(); } catch (e) { console.error(e); error = true; }
    // Si mientras tanto cambio el almacen, manda el pedido mas nuevo.
    if (n !== pedidoCartas || esperandoCuenta) return;
    // Si el pedido fallo pero ya habia cartas a la vista, se dejan: mejor la
    // lista de hace un rato que un cartel de error.
    if (error && guardadas.length) return;
    guardadas = lista;
    ordenarCartas();
    errorCartas = error;
    porBorrar = null;
    pintarListaCartas();
}

// En orden alfabetico por nombre (sin distinguir tildes ni mayusculas); las
// de un mismo nombre, por fecha. Va aca y no en el dibujo de la lista porque
// las cartas se muestran en tres lados (la primera pagina, el menu de la
// cabecera y el de pantalla completa) y los tres tienen que coincidir.
function ordenarCartas() {
    guardadas.sort((a, b) => (a.nombre || 'Sin nombre').localeCompare(b.nombre || 'Sin nombre', 'es', { sensitivity: 'base', numeric: true }) ||
        a.fecha.localeCompare(b.fecha));
}

function pintarListaCartas() {
    const sesion = sesionIniciada() || esperandoCuenta;
    $('#pregunta-intro').hidden = sesion;
    $('#texto-intro').hidden = sesion;
    const seccion = $('#mis-cartas');
    $('#titulo-calcular').hidden = !sesion || !$('#resultado').hidden;
    seccion.hidden = !$('#resultado').hidden || (!guardadas.length && !sesion);
    seccion.classList.toggle('cargando', esperandoCuenta);
    seccion.setAttribute('aria-busy', String(esperandoCuenta));
    $('#titulo-mis-cartas').setAttribute('aria-disabled', String(esperandoCuenta));
    if (esperandoCuenta) {
        seccion.open = false;
        return;
    }
    // Con muchas cartas, un buscador por nombre; si hay de varios tipos, un
    // filtro por tipo.
    $('#buscar-cartas').hidden = guardadas.length <= 8;
    const tipoDe = (c) => (TIPOS[c.tipo] ? c.tipo : 'natal');
    // Los grupos (por ejemplo, el curso de las inscripciones) tambien se
    // pueden filtrar.
    const grupos = [...new Set(guardadas.map((c) => c.grupo).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    const filtroSelect = $('#filtro-cartas');
    const elegido = filtroSelect.value;
    filtroSelect.querySelectorAll('[data-grupo]').forEach((o) => o.remove());
    for (const g of grupos) filtroSelect.add(new Option(g, 'g:' + g));
    filtroSelect.querySelectorAll('option[value^="g:"]').forEach((o) => { o.dataset.grupo = ''; });
    filtroSelect.value = [...filtroSelect.options].some((o) => o.value === elegido) ? elegido : '';
    filtroSelect.hidden = !grupos.length && guardadas.every((c) => tipoDe(c) === 'natal');
    if (filtroSelect.hidden) filtroSelect.value = '';
    if (errorCartas) {
        $('#lista-cartas').innerHTML = '<li class="sin-cartas">No pudimos cargar tus cartas. <button type="button" class="boton-texto en-linea" data-reintentar>Reintentar</button></li>';
        return;
    }
    if (!guardadas.length) {
        $('#lista-cartas').innerHTML = '<li class="sin-cartas">Todavía no guardaste ninguna carta.</li>';
        return;
    }
    const filtro = $('#filtro-cartas').value;
    visibles = guardadas.filter((c) => !filtro || (filtro.startsWith('g:') ? c.grupo === filtro.slice(2) : tipoDe(c) === filtro));
    if (!visibles.length) {
        $('#lista-cartas').innerHTML = '<li class="sin-cartas">Ninguna carta de ese tipo.</li>';
        return;
    }
    $('#lista-cartas').innerHTML = visibles.map((c) => {
        const nombre = c.nombre || 'Sin nombre';
        const lugar = c.lugar.manual ? 'Coordenadas a mano' : c.lugar.nombre;
        // Antes de borrar, la fila misma pregunta (sin el confirm del
        // navegador, que algunos navegadores bloquean en silencio).
        if (c.id === porBorrar) {
            return `<li class="confirmar-borrado">
            <span class="pregunta-borrado">¿Borrar la carta de ${escapar(nombre)}?</span>
            <button type="button" class="boton-texto en-linea" data-borrar-si="${escapar(c.id)}">Borrar</button>
            <button type="button" class="boton-texto en-linea" data-borrar-no>Cancelar</button>
        </li>`;
        }
        return `<li>
            <button type="button" class="carta-guardada" data-abrir="${escapar(c.id)}">
                <span class="nombre">${escapar(nombre)}${tipoDe(c) !== 'natal' ? ` <span class="tipo-carta">${TIPOS[tipoDe(c)]}</span>` : ''}${c.grupo ? ` <span class="tipo-carta">${escapar(c.grupo)}</span>` : ''}</span>
                <span class="nota">${c.fecha.split('-').reverse().join('/')} · ${escapar(c.hora)} h · ${escapar(lugar)}</span>
            </button>
            <button type="button" class="quitar" data-editar="${escapar(c.id)}" aria-label="Editar la carta de ${escapar(nombre)}" title="Editar"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3M13.5 6.5l4 4"/></svg></button>
            <button type="button" class="quitar" data-quitar="${escapar(c.id)}" aria-label="Borrar la carta de ${escapar(nombre)}" title="Borrar"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 3h4M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>
        </li>`;
    }).join('');
    irABusqueda();
}

// El buscador no filtra: la lista salta adonde esta lo que se escribe
// (como en una agenda) y resalta las que coinciden; con errores de tipeo,
// va a lo mas parecido. Con Enter queda parada en la primera, y otro
// Enter la abre.
function irABusqueda(enfocar = false) {
    const lista = $('#lista-cartas');
    const items = [...lista.querySelectorAll(':scope > li')];
    const r = buscarEnLista(visibles.map((c) => c.nombre), $('#buscar-cartas').value);
    const marcadas = new Set(r.coinciden);
    items.forEach((li, i) => li.classList.toggle('coincide', marcadas.has(i)));
    const pista = $('#pista-busqueda');
    pista.textContent = r.como === 'parecido' ? 'No hay ninguna con ese nombre: te mostramos las más parecidas.'
        : r.como === 'orden' ? 'Ninguna carta con ese nombre.' : '';
    pista.hidden = !pista.textContent;
    const li = items[r.indice];
    if (r.como === 'vacio') lista.scrollTop = 0;
    else if (li) lista.scrollTop = li.offsetTop; // la lista es relative: offsetTop es dentro de ella
    if (enfocar && li && marcadas.size) li.querySelector('.carta-guardada').focus({ preventScroll: true });
}

// "Mis cartas" es un casillero que se despliega encima del formulario: el
// titulo (y su flecha) lo abre y lo cierra. Tambien se cierra al tocar
// afuera o con Escape.
document.addEventListener('click', (e) => {
    if ($('#mis-cartas').open && e.target.isConnected && !e.target.closest('#mis-cartas, #ventana-importar')) $('#mis-cartas').open = false;
});
// Mientras cargan, el titulo no despliega el casillero.
$('#titulo-mis-cartas').addEventListener('click', (e) => {
    if (esperandoCuenta) e.preventDefault();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#mis-cartas').open) $('#mis-cartas').open = false;
});

// ---------- Menu del sitio ----------

function abrirMenu(abrir) {
    $('#menu-sitio').hidden = !abrir;
    $('#boton-menu').setAttribute('aria-expanded', String(abrir));
}
$('#boton-menu').addEventListener('click', () => abrirMenu($('#menu-sitio').hidden));
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#menu-sitio').hidden) {
        abrirMenu(false);
        $('#boton-menu').focus();
    }
});
document.addEventListener('click', (e) => {
    if (!$('#menu-sitio').hidden && !e.target.closest('#menu-sitio, #boton-menu')) abrirMenu(false);
});
document.querySelector('.comunidad').addEventListener('click', (e) => {
    const red = e.target.closest('[data-comunidad]')?.dataset.comunidad;
    if (red) evento('comunidad', { red });
});

$('#buscar-cartas').addEventListener('input', () => irABusqueda());
$('#buscar-cartas').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    irABusqueda(true);
});
$('#filtro-cartas').addEventListener('change', () => pintarListaCartas());

// ---------- Importar cartas (de Solar Fire; se lee en el navegador) ----------

let paraImportar = [];
// Importar es para quien tiene cuenta: las cartas quedan en su base de datos.
$('[data-importar]').addEventListener('click', () => {
    if (conCuenta()) {
        $('#nota-importar').hidden = true;
        $('#archivo-cartas').click();
        return;
    }
    $('#nota-importar').textContent = 'Para importar tus cartas, entrá con tu cuenta: quedan guardadas en ella y las ves desde cualquier dispositivo.';
    $('#nota-importar').hidden = false;
    abrirEntrar();
});
$('#archivo-cartas').addEventListener('change', async (e) => {
    const archivos = [...e.target.files];
    e.target.value = '';
    if (!archivos.length) return;
    const formatos = new Set();
    let salteadas = 0;
    const problemas = [];
    paraImportar = [];
    for (const a of archivos) {
        const r = leerArchivoCartas(textoDeArchivo(await a.arrayBuffer()));
        // Las planillas (inscripciones) son una herramienta interna.
        if (r.formato === 'planilla' && !esAdmin()) continue;
        if (r.formato) formatos.add(r.formato);
        paraImportar.push(...r.cartas);
        salteadas += r.salteadas;
        problemas.push(...r.problemas);
    }
    // De una planilla llega el lugar escrito: se busca como en el formulario.
    let sinLugar = [];
    if (paraImportar.some((c) => c.lugarPorBuscar)) {
        pintarImportar([...formatos], salteadas, problemas, [], true);
        $('#ventana-importar').showModal();
        ({ cartas: paraImportar, sinLugar } = await completarLugares(paraImportar, buscarLugar));
    }
    pintarImportar([...formatos], salteadas, problemas, sinLugar);
    if (!$('#ventana-importar').open) $('#ventana-importar').showModal();
});

function pintarImportar(formatos, salteadas, problemas = [], sinLugar = [], buscando = false) {
    if (buscando) {
        $('#imp-resumen').textContent = `Buscando los lugares de ${paraImportar.length} cartas…`;
        $('#imp-lista').innerHTML = '';
        $('#imp-todas-caja').hidden = true;
        $('[data-imp="importar"]').hidden = true;
        return;
    }
    const hay = paraImportar.length > 0;
    const nombres = (l) => l.slice(0, 8).map((p) => p.nombre || 'Sin nombre').join(', ') + (l.length > 8 ? '…' : '');
    const cuantas = (t) => paraImportar.filter((c) => c.tipo === t).length;
    const otras = [
        [cuantas('revolucion'), 'revolución solar', 'revoluciones solares'],
        [cuantas('evento'), 'evento', 'eventos']
    ].filter(([n]) => n).map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`);
    $('#imp-resumen').textContent = hay
        ? `Encontramos ${paraImportar.length} cartas (${formatos.join(', ')}).` +
          (problemas.length ? ` No se pudieron leer ${problemas.length} filas (les falta la fecha, la hora o el lugar): ${nombres(problemas)}.`
              : salteadas ? ` ${salteadas} renglones no se pudieron leer.` : '') +
          (sinLugar.length ? ` No encontramos el lugar de ${sinLugar.length}: ${nombres(sinLugar)}.` : '') +
          (formatos.includes('planilla') ? ' Revisá el lugar de cada una: lo buscamos por el nombre.'
              : ' Cada una usa el huso y las coordenadas del archivo, así da igual que en el programa de origen.') +
          ' El archivo no dice de qué tipo es cada carta: ' +
          (otras.length ? `reconocimos ${otras.join(' y ')}, y el resto quedó como natal.` : 'quedaron todas como natales.') +
          ' Podés cambiarlo en cada una.'
        : 'No encontramos cartas en ese archivo. Por ahora se pueden importar las exportaciones de Solar Fire (.txt o .dat).';
    $('#imp-todas-caja').hidden = !hay;
    $('#imp-todas').checked = true;
    $('#imp-lista').innerHTML = paraImportar.map((c, i) => `<li><label class="casilla">
        <input type="checkbox" data-i="${i}" checked>
        <span><span class="nombre">${escapar(c.nombre || 'Sin nombre')}</span>
        <span class="nota">${c.fecha.split('-').reverse().join('/')} · ${escapar(c.hora)} h · ${escapar(c.lugar.provincia ? descripcionLugar(c.lugar) : c.lugar.nombre)}</span></span>
    </label>
    <select data-tipo="${i}" aria-label="Tipo de carta de ${escapar(c.nombre || 'Sin nombre')}">
        ${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}"${k === c.tipo ? ' selected' : ''}>${v}</option>`).join('')}
    </select></li>`).join('');
    $('#imp-destino').textContent = hay ? 'Se guardan en tu cuenta: las vas a ver desde cualquier dispositivo.' : '';
    $('[data-imp="importar"]').hidden = !hay;
    contarImportar();
}

function contarImportar() {
    const n = $('#imp-lista').querySelectorAll('input:checked').length;
    const b = $('[data-imp="importar"]');
    b.textContent = n === 1 ? 'Importar 1 carta' : `Importar ${n} cartas`;
    b.disabled = n === 0;
}

$('#ventana-importar').addEventListener('change', (e) => {
    if (e.target.id === 'imp-todas') {
        $('#imp-lista').querySelectorAll('input').forEach((c) => { c.checked = e.target.checked; });
    }
    if (e.target.dataset.tipo != null) paraImportar[Number(e.target.dataset.tipo)].tipo = e.target.value;
    contarImportar();
});

$('#ventana-importar').addEventListener('click', async (e) => {
    const accion = e.target.closest('[data-imp]')?.dataset.imp;
    if (accion === 'cerrar') {
        $('#ventana-importar').close();
    } else if (accion === 'importar') {
        if (!conCuenta()) return $('#ventana-importar').close();
        const elegidas = [...$('#imp-lista').querySelectorAll('input:checked')].map((c) => paraImportar[Number(c.dataset.i)]);
        const b = e.target.closest('button');
        b.disabled = true;
        try {
            const n = await almacen.guardarVarias(elegidas, (hechas, total) => { b.textContent = `Guardando ${hechas} de ${total}…`; });
            evento('cartas_importadas', { cantidad: n });
            $('#ventana-importar').close();
            $('#nota-importar').textContent = n === 1 ? 'Listo: importaste 1 carta.' : `Listo: importaste ${n} cartas.`;
            $('#nota-importar').hidden = false;
            await pintarMisCartas();
            $('#mis-cartas').open = true;
        } catch (err) {
            console.error(err);
            $('#imp-destino').textContent = 'No pudimos guardarlas todas. Probá de nuevo en un rato: las que ya estaban no se duplican.';
            b.disabled = false;
        }
    }
});

$('#lista-cartas').addEventListener('click', async (e) => {
    const abrir = e.target.closest('[data-abrir]')?.dataset.abrir;
    const quitar = e.target.closest('[data-quitar]')?.dataset.quitar;
    const editar = e.target.closest('[data-editar]')?.dataset.editar;
    const si = e.target.closest('[data-borrar-si]')?.dataset.borrarSi;
    if (abrir) {
        await abrirGuardada(guardadas.find((x) => x.id === abrir));
    } else if (editar) {
        abrirVentanaEditar(guardadas.find((x) => x.id === editar));
    } else if (quitar) {
        porBorrar = quitar;
        pintarListaCartas();
        $('#lista-cartas [data-borrar-no]')?.focus();
    } else if (e.target.closest('[data-borrar-no]')) {
        porBorrar = null;
        pintarListaCartas();
    } else if (si) {
        // La fila se va enseguida (con muchas cartas en la cuenta, volver a
        // pedir la lista tarda); si el borrado falla, vuelve con un aviso.
        const antes = guardadas;
        porBorrar = null;
        guardadas = guardadas.filter((x) => x.id !== si);
        pintarListaCartas();
        try {
            await almacen.borrar(si);
            evento('carta_borrada', {});
        } catch (err) {
            console.error(err);
            guardadas = antes;
            pintarListaCartas();
            $('#pista-busqueda').textContent = 'No pudimos borrarla. Probá de nuevo.';
            $('#pista-busqueda').hidden = false;
        }
    } else if (e.target.closest('[data-reintentar]')) {
        await pintarMisCartas();
    }
});

// Abre una carta guardada. mismaVista: en la vista que se esta mirando
// (desde la pantalla completa); si no, en la elegida en el formulario.
async function abrirGuardada(c, { mismaVista = false, origen = 'lista' } = {}) {
    if (!c) return;
    estado.datos = {
        nombre: c.nombre || '', fecha: c.fecha, hora: c.hora, lugar: c.lugar,
        correccion: c.correccion || null, eleccion: c.eleccion || 0, tipo: c.tipo, grupo: c.grupo
    };
    estado.seleccion = [];
    estado.animacion = null;
    if (mismaVista) {
        form.elements.tipo.value = estado.modo;
        // Los dos guardan el lugar de la carta anterior: se sueltan, y el
        // calculo vuelve a leer el que esta pegado a esta.
        estado.revolucion = null;
        estado.reubicacion = null;
    }
    modoDelFormulario();
    evento('carta_abierta', { origen, pantalla_completa: origen === 'pantalla-completa' });
    await calcular({ nueva: !mismaVista });
}

function avisar(texto) {
    $('#aviso-carta').textContent = texto;
    $('#aviso-carta').hidden = !texto;
}

async function pintarBotonGuardar() {
    // Si falla, se queda con la lista que ya tenia.
    try { guardadas = await almacen.listar(); ordenarCartas(); } catch { /* nada */ }
    actualizarCambiarCarta();
    const ya = guardadas.some((c) => igualQue(c, estado.datos));
    const b = document.querySelector('[data-accion="guardar"]');
    b.textContent = ya ? 'Guardada en mis cartas ✓' : 'Guardar en mis cartas';
    b.disabled = ya;
}

document.querySelector('.barra-carta').addEventListener('click', async (e) => {
    const accion = e.target.closest('[data-accion]')?.dataset.accion;
    if (accion === 'guardar') {
        try {
            await almacen.guardar(estado.datos);
            evento('carta_guardada', {});
            senal('guardar');
            avisar(almacen === almacenLocal
                ? 'Listo: la vas a encontrar en "Mis cartas", en este dispositivo.'
                : 'Listo: la vas a encontrar en "Mis cartas", desde cualquier dispositivo.');
        } catch (err) {
            console.error(err);
            avisar('No pudimos guardarla. Probá de nuevo en un rato.');
        }
        pintarBotonGuardar();
    } else if (accion === 'imprimir' || accion === 'descargar' || accion === 'compartir') {
        // Antes, que referencias van debajo de la rueda (planetas, signos,
        // grilla de aspectos).
        abrirAnexo(accion, e.target.closest('button'));
    } else if (accion === 'pantalla-completa') {
        if (!enCompleta()) pantallaCompleta(true);
    }
});

// ---------- Referencias debajo de la rueda (impresion e imagen) ----------
// Para quien no conoce los simbolos: tabla de planetas, tabla de signos y
// grilla de aspectos (ver anexo.js). Lo elegido queda en el dispositivo.
let incluirAnexo = { planetas: false, signos: false, aspectos: false, enlace: true };
try { incluirAnexo = { ...incluirAnexo, ...JSON.parse(localStorage.getItem('tucarta:anexo') || '{}') }; } catch {}
let pedidoAnexo = null;

function abrirAnexo(accion, boton) {
    pedidoAnexo = { accion, boton };
    const v = $('#ventana-anexo');
    v.querySelectorAll('[data-incluir]').forEach((c) => { c.checked = Boolean(incluirAnexo[c.dataset.incluir]); });
    // En la lunacion afuera estan solo el Sol y la Luna: las tablas de
    // planetas y de signos (con los nombres de los aspectos) no entran en la
    // hoja y tampoco hacen falta. Queda la grilla de los aspectos que hace.
    // Las casillas se esconden, no se destildan: la eleccion para las otras
    // vistas queda como estaba.
    // Las efemerides no son una rueda: ninguna referencia entra ahi.
    const ef = accion === 'ef-compartir';
    for (const cual of ['planetas', 'signos']) {
        v.querySelector(`[data-incluir="${cual}"]`).closest('.casilla').hidden = ef || esLN(estado.modo);
    }
    v.querySelector('[data-incluir="aspectos"]').closest('.casilla').hidden = ef;
    v.querySelector('[data-nota-referencias]').hidden = ef;
    // Compartir y descargar son la misma ventana: antes eran dos botones en
    // la barra y quedaban cinco. El de descargar vive aca adentro.
    const compartiendo = accion === 'compartir' || accion === 'ef-compartir';
    v.querySelector('[data-anexo="seguir"]').textContent = compartiendo ? 'Compartir' : 'Imprimir';
    v.querySelector('[data-anexo="descargar"]').hidden = !compartiendo;
    v.querySelector('h2').textContent = compartiendo ? '¿Qué mandamos?' : '¿Agregamos referencias?';
    // Imprimir no manda ningun enlace, y las efemerides no son una carta.
    const conEnlace = accion === 'compartir' && Boolean(estado.datos?.fecha);
    v.querySelector('.anexo-enlace').hidden = !conEnlace;
    v.querySelector('[data-incluir-enlace]').checked = Boolean(incluirAnexo.enlace);
    v.showModal();
}

$('#ventana-anexo').addEventListener('click', async (e) => {
    const accion = e.target.closest('[data-anexo]')?.dataset.anexo;
    if (!accion) return;
    const v = $('#ventana-anexo');
    if (accion === 'cerrar') return v.close();
    v.querySelectorAll('[data-incluir]').forEach((c) => { incluirAnexo[c.dataset.incluir] = c.checked; });
    incluirAnexo.enlace = v.querySelector('[data-incluir-enlace]').checked;
    try { localStorage.setItem('tucarta:anexo', JSON.stringify(incluirAnexo)); } catch {}
    v.close();
    const { boton } = pedidoAnexo || {};
    // "seguir" es lo que se pidio desde la barra (imprimir o compartir);
    // "descargar" es el otro boton de esta ventana.
    const pedida = pedidoAnexo?.accion;
    const que = accion !== 'descargar' ? pedida
        : pedida === 'ef-compartir' ? 'ef-descargar' : 'descargar';
    const referencias = Object.keys(incluirAnexo).filter((k) => k !== 'enlace' && incluirAnexo[k]).join(',') || 'ninguna';
    if (que === 'imprimir') {
        evento('carta_impresa', { tipo: estado.modo, referencias });
        imprimirCarta();
    } else if (que === 'ef-compartir' || que === 'ef-descargar') {
        await descargarEfemerides(boton, que === 'ef-compartir' ? 'compartir' : 'descargar');
        senal('compartir');
    } else if (que === 'descargar' || que === 'compartir') {
        if (boton) boton.disabled = true;
        try {
            await descargarImagen(que);
            senal(que);
        } catch (err) {
            console.error(err);
            avisar('No pudimos armar la imagen. Probá de nuevo.');
        }
        if (boton) boton.disabled = false;
    }
});

// El anexo de la vista actual: en una carta sola, la grilla triangular de
// sus aspectos; en las dobles, la cuadrada de la de afuera a la natal.
function anexoActual() {
    const { sola, externa } = cartasVista();
    const transitos = transitosDeLaVista();
    const base = sola || estado.carta;
    const ids = (c) => pts(c).map((p) => p.id);
    // La rueda de tres: una grilla por anillo contra la natal. La
    // leyenda de planetas y signos va una sola vez, en la primera.
    const anillos = anillosDeLaVista();
    if (anillos.length) {
        return anillos.map((x, i) => dibujarAnexo({
            incluir: i === 0 ? incluirAnexo : { ...incluirAnexo, planetas: false, signos: false },
            puntos: ids(estado.carta), nombres: NOMBRE_PUNTO,
            filas: ids(x), columnas: ids(estado.carta),
            aspectos: x.aspectosNatal || [], triangular: false,
            tituloGrilla: `${x.nombre} a la natal`
        })).join('');
    }
    let filas, columnas, aspectos, triangular, tituloGrilla = '';
    if (transitos) {
        filas = transitos.puntos.map((p) => p.id);
        columnas = ids(estado.carta);
        aspectos = transitos.aspectos;
        triangular = false;
        tituloGrilla = esLN(estado.modo) ? `${tituloLunacion()} a la natal` : 'Tránsitos a la natal';
    } else if (externa) {
        filas = ids(externa);
        columnas = ids(estado.carta);
        aspectos = esPR(estado.modo)
            ? (estado.progresion?.resultado?.aspectosNatal || [])
            : esDR(estado.modo) ? (estado.draconica?.aspectosNatal || [])
            : esSIN(estado.modo) ? (estado.sinastria?.aspectos || [])
            : calcularAspectos(pts(externa), pts(estado.carta), { orbesPorAspecto: estado.ajustes.orbesTransito, aspectos: estado.ajustes.aspectosTransito });
        triangular = false;
        tituloGrilla = esSIN(estado.modo)
            ? `${nombrePareja()} a ${nombreAdentro()}`
            : `${etiquetaExterna().titulo} a la natal`;
    } else {
        filas = columnas = ids(base);
        aspectos = base.aspectos || [];
        triangular = true;
    }
    const incluir = esLN(estado.modo)
        ? { planetas: false, signos: false, aspectos: incluirAnexo.aspectos }
        : incluirAnexo;
    return dibujarAnexo({ incluir, puntos: columnas, nombres: NOMBRE_PUNTO, filas, columnas, aspectos, triangular, tituloGrilla });
}

function imprimirCarta() {
    const anexo = anexoActual();
    $('#anexo-impresion').innerHTML = anexo;
    document.body.classList.toggle('con-anexo', Boolean(anexo));
    window.print();
}
window.addEventListener('afterprint', () => {
    $('#anexo-impresion').innerHTML = '';
    document.body.classList.remove('con-anexo');
});

// ---------- Imagen para descargar ----------

const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function descargarImagen(modo = 'descargar') {
    // Rueda limpia, sin el planeta tocado, en un contenedor fuera de la vista.
    const caja = $('#para-imagen');
    const transitos = transitosDeLaVista();
    const { sola, externa } = cartasVista();
    const rs = esRS(estado.modo) && (sola || externa);
    const pr = esPR(estado.modo) && (sola || externa);
    const rl = esRL(estado.modo) && sola;
    const mom = esMomento(estado.modo) && sola;
    const trd = esTRD(estado.modo) && sola;
    const drt = esDRT(estado.modo) && sola;
    const dr = esDR(estado.modo) && !drt && (sola || externa);
    const sin = esSIN(estado.modo) && externa;
    const com = esCOM(estado.modo) && sola;
    const lnp = esLNP(estado.modo) && sola && laLunacionProg();
    caja.innerHTML = dibujarRueda(sola || estado.carta, {
        nombres: NOMBRE_PUNTO, clara: tema === 'claro', transitos, revolucion: externa, aspectosDe: estado.ajustes.graficaTransitos,
        aspectosCruzados: sin ? estado.sinastria?.aspectos || null : null
    }) + anexoActual();
    const cs = getComputedStyle(document.body);
    const color = (v) => cs.getPropertyValue(v).trim();
    const d = datosVista();
    try {
        const ln = esLN(estado.modo) && laLunacion() ? momentoLunacionLocal() : null;
        const fechaT = ln ? ln.fecha.split('-').reverse().join('/')
            : transitos || mom ? estado.transito.fecha.split('-').reverse().join('/') : '';
        const blob = await imagenCarta(caja.querySelector('svg.rueda'), {
            anexo: caja.querySelector('svg.anexo'),
            titulo: lnp ? `${tituloLunacionProg()}: ${textoLunacionProg()[0]}`
                : ln ? `${tituloLunacion()} del ${fechaT} en la casa ${laLunacion().casa}`
                : esLNsola(estado.modo) ? `${tituloMomento()} del ${fechaT}`
                : esAhora(estado.modo) && sola ? `Los astros el ${fechaT}`
                : trd ? `Tránsitos dracónicos del ${fechaT}`
                : drt ? `Dracónica + tránsitos dracónicos del ${fechaT}`
                : transitos ? `Tránsitos del ${fechaT}`
                : rs ? `Revolución solar ${estado.revolucion.anio}`
                    : pr ? `Progresiones ${textoProgresion()[0]}`
                        : rl ? `Carta relocalizada en ${descripcionLugar(momentoReubicacionLocal().lugar)}`
                            : sin ? `Sinastría: ${nombreAdentro()} y ${nombrePareja()}`
                            : com ? `Carta compuesta: ${nombreAdentro()} y ${nombrePareja()}`
                            : dr ? 'Carta dracónica' : $('#titulo-carta').textContent,
            datos: rs ? $('#nota-rs').textContent.replace(/^Revolución solar \d+: /, '')
                : transitos || pr || rl || dr || mom ? `${$('#titulo-carta').textContent} · ${$('#resumen-datos').textContent}`
                    : $('#resumen-datos').textContent,
            colores: { fondo: color('--bg'), texto: color('--texto'), suave: color('--texto-suave') }
        });
        const archivo = lnp
            ? `luna-nueva-progresada-${esLNPpre(estado.modo) ? 'prenatal-' : ''}${slug(d.nombre || 'natal') || 'natal'}.png`
            : ln
            ? `lunacion-${slug(d.nombre || 'natal') || 'natal'}-${ln.fecha}.png`
            : rs
            ? `revolucion-${slug(d.nombre || 'natal') || 'natal'}-${estado.revolucion.anio}.png`
            : pr
            ? `progresiones-${slug(d.nombre || 'natal') || 'natal'}-${estado.progresion.fecha}.png`
            : rl
            ? `relocalizada-${slug(d.nombre || 'natal') || 'natal'}-${slug(momentoReubicacionLocal().lugar.nombre || 'lugar') || 'lugar'}.png`
            : esLNsola(estado.modo)
            ? `luna-${estado.lunacionSola?.tipo === 'llena' ? 'llena' : 'nueva'}-${estado.transito.fecha}.png`
            : esAhora(estado.modo) && sola
            ? `los-astros-${estado.transito.fecha}.png`
            : trd
            ? `transitos-draconicos-${estado.transito.fecha}.png`
            : drt
            ? `draconica-transitos-${slug(d.nombre || 'natal') || 'natal'}-${estado.transito.fecha}.png`
            : sin || com
            ? `${com ? 'compuesta' : 'sinastria'}-${slug(d.nombre || 'carta') || 'carta'}-${slug(estado.pareja?.datos?.nombre || 'otra') || 'otra'}.png`
            : dr
            ? `draconica-${slug(d.nombre || 'natal') || 'natal'}-${d.fecha}.png`
            : transitos
            ? `transitos-${slug(d.nombre || 'natal') || 'natal'}-${estado.transito.fecha}.png`
            : `carta-${slug(d.nombre || 'natal') || 'natal'}-${d.fecha}.png`;
        const titulo = $('#titulo-carta').textContent;
        // Con el enlace de la carta, quien la recibe la abre ya calculada; si
        // no, va el de la calculadora pelada. Lo elige la persona al compartir.
        const conDatos = incluirAnexo.enlace && estado.datos?.fecha;
        const enlace = conDatos ? enlaceDeCarta(estado.datos, estado.modo) : ENLACE_COMPARTIR;
        const como = modo === 'compartir'
            ? await compartirImagen(blob, archivo, titulo, { enlace, conDatos })
            : await entregarImagen(blob, archivo);
        if (como === 'enlace-copiado') avisar('Tu dispositivo no puede compartir la imagen. Te copiamos el enlace.');
        if (como === 'sin-soporte') avisar('Tu dispositivo no puede compartir desde aca. Descargala y mandala a mano.');
        if (como !== 'cancelada') evento('imagen_descargada', { fondo: tema, como, modo, enlace: conDatos ? 'carta' : 'pelado' });
    } finally {
        caja.innerHTML = '';
    }
}

// Llamado a consultar.
document.querySelectorAll('[data-destino]').forEach((a) => {
    a.addEventListener('click', () => evento('clic_consulta', { destino: a.dataset.destino }));
});

async function aplicarConfig() {
    const c = { ...CONFIG_POR_DEFECTO, ...(await configRemota()) };
    const seguro = (u) => /^https:\/\//.test(u || '') ? u : null;
    if (seguro(c.linkSeba)) $('#cta-seba').href = c.linkSeba;
    const egresadxs = seguro(c.linkEgresadxs);
    if (egresadxs) $('#cta-egresadxs').href = egresadxs;
    $('#cta-egresadxs').hidden = !egresadxs;
    $('#nota-egresadxs').hidden = !egresadxs;
}
aplicarConfig();

// ---------- Fondo oscuro / claro (lo elige la persona) ----------

// Claro por defecto; el oscuro, si la persona lo eligio.
let tema = 'claro';
try { tema = localStorage.getItem('tucarta:tema') === 'oscuro' ? 'oscuro' : 'claro'; } catch {}

function aplicarTema(nuevo, { medir = false } = {}) {
    tema = nuevo;
    document.body.classList.toggle('tema-claro', tema === 'claro');
    document.querySelectorAll('[data-tema]').forEach((b) =>
        b.setAttribute('aria-pressed', String(b.dataset.tema === tema)));
    try { localStorage.setItem('tucarta:tema', tema); } catch {}
    if (estado.carta) pintarRueda();
    dibujarAhoraInicio();
    if (medir) evento('cambio_fondo', { fondo: tema });
}
// Impresa, siempre en fondo claro (sin cambiar lo que eligio la persona).
let temaAntesDeImprimir = null;
window.addEventListener('beforeprint', () => {
    if (tema === 'claro') return;
    temaAntesDeImprimir = tema;
    tema = 'claro';
    document.body.classList.add('tema-claro');
    if (estado.carta) pintarRueda();
});
window.addEventListener('afterprint', () => {
    if (!temaAntesDeImprimir) return;
    tema = temaAntesDeImprimir;
    temaAntesDeImprimir = null;
    document.body.classList.remove('tema-claro');
    if (estado.carta) pintarRueda();
});
// El selector de fondo vive dentro del panel de ajustes, que se repinta
// entero en cada cambio: por eso el enganche va en el documento.
document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tema]');
    if (b) aplicarTema(b.dataset.tema, { medir: true });
});
aplicarTema(tema);

// ---------- Datos guardados en el dispositivo ----------

function guardarDatos() {
    try { localStorage.setItem(CLAVE_DATOS, JSON.stringify(estado.datos)); } catch {}
}

function restaurar() {
    restaurarPareja();
    let d = null;
    try { d = JSON.parse(localStorage.getItem(CLAVE_DATOS)); } catch {}
    if (!d?.fecha || !d?.lugar) return;
    const f = form.elements;
    f.nombre.value = d.nombre || '';
    f.fecha.value = d.fecha.split('-').reverse().join('/');
    f.hora.value = d.hora;
    if (d.lugar.manual) {
        $('#manual').open = true;
        f.lat.value = d.lugar.lat;
        f.lon.value = d.lugar.lon;
        f.zona.value = d.lugar.zona;
    } else {
        f.lugar.value = descripcionLugar(d.lugar);
        lugarElegido = d.lugar;
    }
}
restaurar();
pintarMisCartas();

// Selector de la primera pagina: el ultimo elegido, y el transito en el
// momento actual.
form.elements.hhT.innerHTML = opcionesNum(24).replace('<option value="">--</option>', '');
form.elements.mmT.innerHTML = opcionesNum(60).replace('<option value="">--</option>', '');
{
    const ahora = momentoLocal(new Date());
    form.elements.fechaT.value = ahora.fecha.split('-').reverse().join('/');
    [form.elements.hhT.value, form.elements.mmT.value] = ahora.hora.split(':');
    try {
        const tipo = localStorage.getItem('tucarta:tipo');
        if (MODOS.includes(tipo)) form.elements.tipo.value = tipo;
    } catch {}
    tipoElegido();
}

// Cuando la sincronizacion trae novedades de la nube, la lista se repinta.
document.addEventListener('tucarta:cartas-al-dia', () => { pintarMisCartas(); });

// Cuenta: al entrar o salir cambia donde se guardan las cartas.
conectarCuenta({
    alPedirAjustes: abrirAjustes,
    alCambiarAlmacen(nuevo) {
        almacen = nuevo;
        esperandoCuenta = false;
        pintarMisCartas();
        if (estado.carta) pintarBotonGuardar();
    }
});

// ---------- Cartas por enlace ----------
// ---------- Instalar: los accesos que no estan en el pie ----------
// La seccion del pie se monta al final de todo, pero el boton de la cabecera,
// el de la esquina de la carta y el de la barra existen desde el principio:
// quien esta mirando su carta no va a bajar hasta el pie a buscar como
// instalarla. En la hoja del PDF (#hoja=) no se muestra ninguno.
const paraElPDF = location.hash.startsWith('#hoja=');
const instalable = () => !estaInstalada() && !paraElPDF;

if (instalable()) {
    document.querySelectorAll('[data-instalar="abrir"]').forEach((b) => {
        b.hidden = false;
        if (b.dataset.desde === 'cabecera') b.innerHTML = INSTALAR(18);
    });
}

document.addEventListener('click', (e) => {
    if (e.target.closest('[data-instalar="cerrar"]')) {
        $('#ventana-instalar').close();
        return;
    }
    const b = e.target.closest('[data-instalar="abrir"]');
    if (b) abrirVentanaInstalar(b.dataset.desde || 'otro');
});

// Datos de nacimiento en la direccion, como base64url de
// { nombre, fecha 'AAAA-MM-DD', hora 'HH:MM', lugar { nombre, provincia,
// pais, paisNombre, lat, lon, zona } }:
//   - /cartas/#carta=...: abre esa carta natal, con los textos de Sol, Luna
//     y Ascendente desplegados. La usa el formulario de otras paginas del
//     sitio ("si no conocés tu Sol, Luna y Ascendente..."), que la abre en
//     una pestaña nueva.
//   - /cartas/#hoja=...: la deja lista para imprimir; avisa con
//     window.hojaLista (o window.hojaError). La usa la funcion que manda la
//     carta por mail a cada inscripto (la imprime a PDF en un Chrome del
//     servidor). No manda eventos.
function datosDeEnlace(b64url) {
    const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
    const l = d.lugar || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha) || !/^\d{2}:\d{2}$/.test(d.hora) ||
        !Number.isFinite(l.lat) || !Number.isFinite(l.lon) || typeof l.zona !== 'string') throw new Error('datos incompletos');
    return {
        nombre: String(d.nombre || '').slice(0, 60), fecha: d.fecha, hora: d.hora,
        lugar: { nombre: l.nombre, provincia: l.provincia, pais: l.pais, paisNombre: l.paisNombre, lat: l.lat, lon: l.lon, zona: l.zona },
        correccion: null, eleccion: 0
    };
}

// La vuelta: la carta de ahora como enlace. Lo usa compartir, para que quien
// la recibe la vea calculada en vez de tener que tipear los datos de nuevo.
//
// Los datos de nacimiento van en el fragmento, que NO viaja al servidor (es
// lo mismo que hace la hoja del PDF). Pero si queda en el chat de quien lo
// recibe, asi que esto sale solo si la persona lo elige al compartir.
//
// Sin el relleno "=": el lector es /^#(hoja|carta)=([A-Za-z0-9_-]+)/ y el "="
// no entra en esa clase. atob acepta base64 sin relleno.
function enlaceDeCarta(d, modo = 'natal') {
    const l = d.lugar || {};
    const crudo = {
        nombre: d.nombre || '', fecha: d.fecha, hora: d.hora,
        lugar: {
            nombre: l.nombre, provincia: l.provincia, pais: l.pais, paisNombre: l.paisNombre,
            lat: l.lat, lon: l.lon, zona: l.zona
        }
    };
    const bytes = new TextEncoder().encode(JSON.stringify(crudo));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const vista = modo && modo !== 'natal' && MODOS.includes(modo) ? `&vista=${modo}` : '';
    return `${ENLACE_COMPARTIR.replace('utm_medium=imagen', 'utm_medium=carta')}#carta=${b64}${vista}`;
}

// La vista con la que abre un enlace: "#vista=lunacion" sola, o
// "&vista=..." detras de "#carta=". Una vista que no existe se ignora.
function vistaDelEnlace() {
    const m = /[#&]vista=([a-z-]+)/.exec(location.hash);
    return m && MODOS.includes(m[1]) ? m[1] : null;
}

// "#vista=lunacion" sin datos: desde una pagina del sitio ("mira donde cae
// en tu carta"). Queda elegida en el formulario y, si la persona ya habia
// calculado su carta en este navegador, se abre directo en esa vista.
async function abrirVista(vista) {
    history.replaceState(null, '', location.pathname + location.search);
    form.elements.tipo.value = vista;
    tipoElegido();
    const datos = leerFormulario();
    if (typeof datos === 'string') return; // sin carta previa: queda el formulario listo
    modoDelFormulario();
    estado.datos = datos;
    estado.seleccion = [];
    estado.animacion = null;
    await calcular({ nueva: true });
    evento('vista_desde_enlace', { vista });
}

async function abrirEnlace() {
    const vista = vistaDelEnlace();
    const m = /^#(hoja|carta)=([A-Za-z0-9_-]+)/.exec(location.hash);
    if (!m) return vista ? abrirVista(vista) : undefined;
    const hoja = m[1] === 'hoja';
    if (hoja) window.gtag = () => {};
    try {
        estado.datos = datosDeEnlace(m[2]);
        estado.animacion = null;
        // La carta queda en la calculadora: la direccion vuelve a ser la de siempre.
        if (!hoja) history.replaceState(null, '', location.pathname + location.search);
        // La hoja del mail es siempre la natal.
        form.elements.tipo.value = hoja ? 'natal' : vista || 'natal';
        modoDelFormulario();
        await calcular({ nueva: true });
        if (!estado.carta) throw new Error('no se pudo calcular');
        if (hoja) {
            // La hoja que se manda por mail lleva siempre las referencias de
            // planetas y signos: quien la recibe no conoce los glifos, y sin
            // la tabla con los nombres la rueda no se puede leer. La grilla de
            // aspectos no va: es para quien ya sabe mirarla.
            incluirAnexo = { planetas: true, signos: true, aspectos: false };
            $('#anexo-impresion').innerHTML = anexoActual();
            document.body.classList.add('con-anexo');
            await document.fonts.ready;
            window.hojaLista = true;
        } else {
            if (estado.modo === 'natal') $('.desplegable-interp').open = true;
            evento('carta_desde_enlace', { vista: estado.modo });
        }
    } catch (err) {
        if (hoja) window.hojaError = String(err?.message || err);
        else console.error(err);
    }
}
// El icono del boton de compartir. Va por JS porque los iconos son cadenas
// de SVG en iconos.js; el boton existe en el HTML y se ve en todos los
// dispositivos, no solo en el celular.
document.querySelectorAll('[data-accion="compartir"], [data-ef-accion="compartir"]').forEach((b) => {
    b.innerHTML = `${COMPARTIR(15)}<span>${b.textContent.trim()}</span>`;
});

abrirEnlace();

// ---------- Suscripcion por mail e instalar la app ----------
// Las dos cosas van al pie y no participan del calculo, asi que se montan al
// final.
//
// A quien ya dijo que si en su cuenta no se le vuelve a preguntar; a quien
// entro pero no dijo nada, el mail ya puesto. Se vuelve a mirar cada vez que
// la sesion cambia, porque esto se monta antes de que Firebase conteste.
{
    const caja = document.querySelector('[data-suscribirse]');
    let montadoCon = null;
    const poner = ({ dentro, mail, novedades }) => {
        const clave = `${dentro}|${mail}|${novedades}`;
        if (clave === montadoCon) return;
        montadoCon = clave;
        if (dentro && novedades) yaEstaEnLaLista(caja);
        else montarSuscripcion(caja, { origen: 'cartas', mail: dentro ? mail : '' });
    };
    if (caja && !paraElPDF) {
        poner(estadoDeNovedades());
        avisarmeDeLaCuenta(poner);
    }
}

if (!paraElPDF) {
    montarInstalar(document.querySelector('.instalar'));
    prepararAviso(document.querySelector('.aviso-instalar'));
}

// El cielo de este momento, debajo del formulario. Va al final y sin apuro:
// primero que la pagina este lista para escribir. Con un enlace de carta (o
// con la hoja que arma el PDF) no corresponde, porque esa pagina no se ve.
if (!location.hash.startsWith('#carta=') && !location.hash.startsWith('#hoja=')) {
    const arrancar = () => pintarAhoraInicio();
    if (window.requestIdleCallback) requestIdleCallback(arrancar, { timeout: 2000 });
    else setTimeout(arrancar, 300);
}
