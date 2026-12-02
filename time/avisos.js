// Avisos que no cambian la hora.
//
// tzdata agrupa provincias enteras en una sola zona, y a veces una de
// ellas tuvo una hora distinta del resto. Donde esa provincia no tiene
// zona propia no hay forma de calcularle bien el huso: la zona es un dato
// fijo del lugar y darle una nueva significaria inventar un nombre que no
// existe en IANA, migrar las cartas ya guardadas y parchear el indice de
// lugares, que se genera aparte.
//
// Lo que si se puede es avisar, para que quien nacio ahi corrija el huso a
// mano (queda guardado con la carta). Es un error de una hora, que mueve
// el Ascendente unos 15 grados: mejor que quede dicho y no escondido.
//
// El aviso sale solo en la provincia afectada, no en toda la zona: el
// indice de lugares guarda la provincia de cada lugar y las cartas
// tambien (ver CAMPOS_LUGAR en ui/miscartas.js). Para las otras siete
// provincias de la zona la hora que calculamos es la correcta y no hay
// nada que avisar.
//
// Las dos cosas que harian falta para sacar un aviso de aca: que IANA le
// de zona propia a esa provincia, o que decidamos inventarsela.

const utc = (a, m, d, h) => Date.UTC(a, m - 1, d, h) / 1000;

// Sin acentos ni mayusculas, por si una carta vieja guardo el nombre de
// la provincia de otra manera.
const llano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export const AVISOS_DE_ZONA = [
    {
        // Verano 90-91: la zona se parte. El atlas de ACS da Cordoba en -3
        // (no adhirio al horario de verano) y Parana en -2 (si adhirio).
        // La zona queda en el -2 nacional, que es lo que dice la lectura de
        // Parana y el mejor pronostico para las seis provincias que no
        // pudimos consultar: no adherir requeria un acto provincial. Para
        // quien nacio en Cordoba, el aviso.
        zonas: ['America/Argentina/Cordoba', 'America/Cordoba', 'America/Rosario'],
        provincia: 'Córdoba',
        desde: utc(1990, 10, 21, 3),
        hasta: utc(1991, 3, 3, 2),
        texto: 'Acá tenemos que reconocer una falla: ese no era el horario real de los relojes. La base de datos '
            + 'que usamos tiene este error y no lo podemos arreglar, pero sabemos que es una hora menos, porque '
            + 'Córdoba no adhirió al horario de verano de 1990-91. Te pedimos que lo corrijas a mano acá:'
    },
    {
        // La zona Cordoba cubre ocho provincias. Santiago del Estero paso a
        // UTC-4 el 1/4/1991 y volvio a UTC-3 el 28/4 (tzdata, citando a
        // Shanks, dice el 26), mientras el resto de la zona seguia en -3.
        // Los nombres de zona van todos porque el generador emite un
        // archivo por alias y aca no hay de donde sacar la zona real.
        zonas: ['America/Argentina/Cordoba', 'America/Cordoba', 'America/Rosario'],
        provincia: 'Santiago del Estero',
        desde: utc(1991, 4, 1, 3),
        hasta: utc(1991, 4, 28, 4),
        texto: 'Acá tenemos que reconocer una falla: ese no era el horario real de los relojes. La base de datos '
            + 'que usamos tiene este error y no lo podemos arreglar, pero sabemos que el huso de Santiago del '
            + 'Estero era UTC-4 entre el 1 y el 28 de abril de 1991. Te pedimos que lo corrijas a mano acá:'
    },
    {
        // Las tres ventanas de Catamarca salen de la cadena de leyes
        // provinciales que aparecio el 1/12/2026 en SAIJ (ver
        // notas/husos-fuentes-primarias.md). La zona cubre tambien Chubut,
        // y ninguna ley catamarquena habla por Chubut: por eso el huso
        // queda como esta y la provincia se avisa, que es la decision de
        // Seba del 1/12/2026. Es el mismo problema que le senalamos a
        // tzdata, operando contra nosotros.
        //
        // Ventana 1. La ley 4579 (BO provincial 11/12/1990) rige desde el
        // 11/11/1990, asi que esas tres semanas Catamarca siguio en el -2
        // nacional y nuestra correccion la pone en -3.
        zonas: ['America/Argentina/Catamarca', 'America/Catamarca', 'America/Argentina/ComodRivadavia'],
        provincia: 'Catamarca',
        desde: utc(1990, 10, 21, 3),
        hasta: utc(1990, 11, 11, 2),
        texto: 'Acá tenemos que reconocer una falla: ese no era el horario real de los relojes. Catamarca recién '
            + 'se bajó del horario de verano el 11 de noviembre de 1990, por su ley provincial 4579, así que '
            + 'hasta ese día siguió el horario del resto del país. Sabemos que es una hora más. Te pedimos que '
            + 'lo corrijas a mano acá:'
    },
    {
        // Ventana 2. La mas importante: aca tzdata tenia razon y nuestra
        // correccion la empeora. La ley 4579 pone a Catamarca en -4 "entre
        // el primer Domingo de Marzo y el tercer Domingo de Octubre", y el
        // primer domingo de marzo de 1991 es el 3, que es justo la fecha
        // que tiene el archivo. El decreto-ley 4592 (BO provincial
        // 7/5/1991) la devuelve a -3 a las 0 h del domingo 5 de mayo.
        zonas: ['America/Argentina/Catamarca', 'America/Catamarca', 'America/Argentina/ComodRivadavia'],
        provincia: 'Catamarca',
        desde: utc(1991, 3, 3, 2),
        hasta: utc(1991, 5, 5, 4),
        texto: 'Acá tenemos que reconocer una falla: ese no era el horario real de los relojes. Catamarca estuvo '
            + 'una hora atrás del resto del país entre el 3 de marzo y el 5 de mayo de 1991, por su ley '
            + 'provincial 4579. Sabemos que es una hora menos. Te pedimos que lo corrijas a mano acá:'
    },
    {
        // Ventana 3. El decreto-ley 4638 (BO provincial 22/10/1991) hace
        // adherir a Catamarca al horario de verano nacional el 20/10/1991,
        // y el 4650 la saca a las 0 h del domingo 10 de noviembre: tres
        // semanas en -2 que nuestra correccion da en -3.
        zonas: ['America/Argentina/Catamarca', 'America/Catamarca', 'America/Argentina/ComodRivadavia'],
        provincia: 'Catamarca',
        desde: utc(1991, 10, 20, 3),
        hasta: utc(1991, 11, 10, 2),
        texto: 'Acá tenemos que reconocer una falla: ese no era el horario real de los relojes. Catamarca sí '
            + 'adhirió al horario de verano de 1991-92, pero sólo tres semanas: del 20 de octubre al 10 de '
            + 'noviembre de 1991. Sabemos que es una hora más. Te pedimos que lo corrijas a mano acá:'
    },
    {
        // De aca abajo, los empates. La prensa de la semana del cambio (el
        // Microsemanario de Exactas, que cita a Pagina/12) contradice al
        // atlas de ACS, provincia por provincia, y no hay norma que lo
        // dirima. La decision de Seba del 1/12/2026: donde hay norma manda
        // la norma, donde hay empate no se toca el huso y se avisa. El
        // aviso dice que el dato esta en disputa, en lugar de afirmar una
        // hora que no sabemos.
        //
        // Verano 91-92. El Microsemanario del 15/10/1991 pone a Santiago
        // del Estero, Chaco, Formosa y Corrientes entre las que adhirieron
        // al -2, y nuestra correccion las deja en -3 con las lecturas de
        // Cordoba y Parana, que son las dos unicas puntas de la zona que
        // se pudieron consultar.
        zonas: ['America/Argentina/Cordoba', 'America/Cordoba', 'America/Rosario'],
        provincia: 'Santiago del Estero',
        desde: utc(1991, 10, 20, 3),
        hasta: utc(1992, 3, 1, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso a Santiago '
            + 'del Estero entre las provincias que sí adhirieron al horario de verano de 1991-92, y el atlas que '
            + 'consultamos la da una hora atrás. Dejamos la hora que calculamos, pero si sabés qué marcaban los '
            + 'relojes ahí, puede ser una hora más. Lo podés corregir a mano acá:'
    },
    {
        zonas: ['America/Argentina/Cordoba', 'America/Cordoba', 'America/Rosario'],
        provincia: 'Chaco',
        desde: utc(1991, 10, 20, 3),
        hasta: utc(1992, 3, 1, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso al Chaco '
            + 'entre las provincias que sí adhirieron al horario de verano de 1991-92, y el atlas que '
            + 'consultamos lo da una hora atrás. Dejamos la hora que calculamos, pero si sabés qué marcaban los '
            + 'relojes ahí, puede ser una hora más. Lo podés corregir a mano acá:'
    },
    {
        zonas: ['America/Argentina/Cordoba', 'America/Cordoba', 'America/Rosario'],
        provincia: 'Formosa',
        desde: utc(1991, 10, 20, 3),
        hasta: utc(1992, 3, 1, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso a Formosa '
            + 'entre las provincias que sí adhirieron al horario de verano de 1991-92, y el atlas que '
            + 'consultamos la da una hora atrás. Dejamos la hora que calculamos, pero si sabés qué marcaban los '
            + 'relojes ahí, puede ser una hora más. Lo podés corregir a mano acá:'
    },
    {
        zonas: ['America/Argentina/Cordoba', 'America/Cordoba', 'America/Rosario'],
        provincia: 'Corrientes',
        desde: utc(1991, 10, 20, 3),
        hasta: utc(1992, 3, 1, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso a Corrientes '
            + 'entre las provincias que sí adhirieron al horario de verano de 1991-92, y el atlas que '
            + 'consultamos la da una hora atrás. Dejamos la hora que calculamos, pero si sabés qué marcaban los '
            + 'relojes ahí, puede ser una hora más. Lo podés corregir a mano acá:'
    },
    {
        // Salta, verano 91-92: la prensa la pone entre las que adhirieron
        // el 20/10/1991 y el atlas la da en -3 el 11/12/1991. Las dos
        // cosas pueden ser ciertas si se bajo en el medio, como hizo
        // Catamarca, pero no hay norma saltena que lo diga. La zona cubre
        // tambien La Pampa, Neuquen y Rio Negro, a las que la prensa pone
        // entre las reacias: para esas tres la hora que calculamos es la
        // correcta y no se avisa.
        zonas: ['America/Argentina/Salta'],
        provincia: 'Salta',
        desde: utc(1991, 10, 20, 3),
        hasta: utc(1992, 3, 1, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso a Salta '
            + 'entre las provincias que sí adhirieron al horario de verano de 1991-92, y el atlas que '
            + 'consultamos la da una hora atrás en diciembre de ese año. Pudo haber adherido y bajado a las '
            + 'pocas semanas, como hizo Catamarca. Dejamos la hora que calculamos, pero puede ser una hora más. '
            + 'Lo podés corregir a mano acá:'
    },
    {
        // Salta, arranque del verano 90-91: la ley 6607 le fija -3 "a
        // partir de la promulgacion", y la ley se sanciono el 30/10/1990 y
        // se publico el 15/11/1990. O sea que nuestra correccion, que la
        // pone en -3 desde el 21/10/1990, no puede ser correcta al menos
        // hasta fines de octubre. La fecha exacta la fija el decreto de
        // promulgacion, que no se encontro.
        zonas: ['America/Argentina/Salta'],
        provincia: 'Salta',
        desde: utc(1990, 10, 21, 3),
        hasta: utc(1990, 11, 15, 3),
        texto: 'Este dato está en disputa y preferimos decírtelo. Salta se bajó del horario de verano de 1990-91 '
            + 'por su ley provincial 6607, pero esa ley se sancionó el 30 de octubre de 1990 y se publicó el 15 '
            + 'de noviembre, así que en estas semanas todavía regía el horario del resto del país. Dejamos la '
            + 'hora que calculamos, pero puede ser una hora más. Lo podés corregir a mano acá:'
    },
    {
        // San Juan, verano 90-91: la ley 6108 (BO provincial 5/11/1990) le
        // fija -3 "entre el 15 de octubre de cada ano y el ultimo dia de
        // febrero del ano siguiente", o sea que no adhirio al -2 nacional.
        // Pero el atlas la da en -2 el 11/12/1990, un mes despues de la
        // publicacion. Hay norma, pero su fecha de vigencia es indefinida
        // y una lectura fechada la contradice adentro de la ventana: es un
        // empate, asi que se avisa y no se toca.
        zonas: ['America/Argentina/San_Juan'],
        provincia: 'San Juan',
        desde: utc(1990, 10, 21, 3),
        hasta: utc(1991, 3, 1, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La ley provincial 6108 de San Juan dejaba a la '
            + 'provincia una hora atrás del horario de verano de 1990-91, pero el atlas que consultamos la da en '
            + 'el horario del resto del país en diciembre de 1990. Dejamos la hora que calculamos, pero puede '
            + 'ser una hora menos. Lo podés corregir a mano acá:'
    },
    {
        // Verano 92-93. El Microsemanario del 12/10/1992, citando a
        // Pagina/12 del 17, pone a Jujuy, Tucuman, Catamarca y Entre Rios
        // entre las que adhirieron automaticamente al -2, y nuestra
        // correccion las deja en -3 por las lecturas del 11/12/1992 (la de
        // Jujuy, releida dos veces). La misma nota confirma en -3 a Salta,
        // La Rioja, Formosa, Chaco, Corrientes, Misiones, Santa Fe,
        // Cordoba y San Juan, que es lo que calculamos: para esas no se
        // avisa.
        zonas: ['America/Argentina/Jujuy', 'America/Jujuy'],
        provincia: 'Jujuy',
        desde: utc(1992, 10, 18, 3),
        hasta: utc(1993, 3, 7, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso a Jujuy '
            + 'entre las provincias que sí adhirieron al horario de verano de 1992-93, y el atlas que '
            + 'consultamos la da una hora atrás. Dejamos la hora que calculamos, pero puede ser una hora más. '
            + 'Lo podés corregir a mano acá:'
    },
    {
        zonas: ['America/Argentina/Tucuman'],
        provincia: 'Tucumán',
        desde: utc(1992, 10, 18, 3),
        hasta: utc(1993, 3, 7, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso a Tucumán '
            + 'entre las provincias que sí adhirieron al horario de verano de 1992-93, y el atlas que '
            + 'consultamos la da una hora atrás. Dejamos la hora que calculamos, pero puede ser una hora más. '
            + 'Lo podés corregir a mano acá:'
    },
    {
        zonas: ['America/Argentina/Catamarca', 'America/Catamarca', 'America/Argentina/ComodRivadavia'],
        provincia: 'Catamarca',
        desde: utc(1992, 10, 18, 3),
        hasta: utc(1993, 3, 7, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso a Catamarca '
            + 'entre las provincias que sí adhirieron al horario de verano de 1992-93, y el atlas que '
            + 'consultamos la da una hora atrás. Dejamos la hora que calculamos, pero puede ser una hora más. '
            + 'Lo podés corregir a mano acá:'
    },
    {
        zonas: ['America/Argentina/Cordoba', 'America/Cordoba', 'America/Rosario'],
        provincia: 'Entre Ríos',
        desde: utc(1992, 10, 18, 3),
        hasta: utc(1993, 3, 7, 2),
        texto: 'Este dato está en disputa y preferimos decírtelo. La prensa de esa misma semana puso a Entre Ríos '
            + 'entre las provincias que sí adhirieron al horario de verano de 1992-93, y el atlas que '
            + 'consultamos la da una hora atrás. Dejamos la hora que calculamos, pero puede ser una hora más. '
            + 'Lo podés corregir a mano acá:'
    }
];

// El aviso que corresponde a esa zona y esa provincia en ese instante, o
// null. Sin provincia (coordenadas cargadas a mano) no se avisa: no hay
// con que saber si el lugar es de la provincia afectada, y el aviso
// nombraria una provincia que puede no ser la suya.
export const avisoDeZona = (zona, utcSeg, provincia) => (provincia
    ? AVISOS_DE_ZONA.find((a) => a.zonas.includes(zona)
        && llano(a.provincia) === llano(provincia)
        && utcSeg >= a.desde && utcSeg < a.hasta) || null
    : null);
