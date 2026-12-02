// Correcciones a la base IANA, declaradas una por una y con su fuente.
//
// La regla de la casa es seguir tzdata y no tocar nada: es la mejor base
// que hay y se revisa sola. Se corrige solo donde la propia tzdata avisa
// que su dato no esta verificado Y hay fuentes mejores que la contradicen.
// Cada correccion dice que reemplaza, por que, y con que se comprobo.
//
// El criterio no es ser fiel a una fuente sino llegar a lo que marcaban
// los relojes de quienes anotaron esos nacimientos. Ni tzdata ni el atlas
// de ACS son registros: son compilaciones. Lo que le da peso al atlas en
// la Argentina de estos anos es que tzdata lo cita como su fuente para
// todo lo anterior a 1992 y despues lo simplifico, metiendo provincias
// enteras en una zona sola. Donde difieren, el atlas es la version sin
// simplificar de la misma fuente.
//
// Formato de cada periodo, igual que en ui/public/husos/: [desde (UTC en
// segundos), offset total, cuanto de eso es horario de verano]. Los
// periodos que pone una correccion llevan un cuarto campo con el codigo
// de la correccion, que es lo que la carta usa para avisar en pantalla:
//
//   0 = sin aviso propio (el de horario provincial ya salta solo).
//   1 = usamos la hora oficial argentina donde IANA estima otro huso.
//   2 = esa provincia no adhirio al horario de verano nacional.
//
// El 1 y el 2 son casos opuestos y conviene no confundirlos: en el 1 IANA
// se aparta de la hora legal nacional, y en el 2 la que se aparta es la
// provincia.

const utc = (a, m, d, h) => Date.UTC(a, m - 1, d, h) / 1000;
const H = 3600;

// La hora oficial nacional de estos veranos, segun el Servicio de
// Hidrografia Naval: -2 del 21/10/1990 al 2/3/1991, -3 hasta el 19/10/1991,
// -2 hasta el 29/2/1992, -3 hasta el 17/10/1992 y -2 hasta el 6/3/1993.
// Las correcciones de abajo calzan con esos instantes.

const FUENTE_SHN = 'Servicio de Hidrografia Naval, tabla de la hora oficial argentina: https://www.hidro.gov.ar/observatorio/LaHora.asp?op=3';
const FUENTE_WIKI = 'https://es.wikipedia.org/wiki/Hora_oficial_argentina';

// Las normas que aparecieron el 1/12/2026 en SAIJ y en el Boletin Oficial.
// El detalle de cada una, con su articulado transcripto y las vias que
// quedaron cerradas, esta en notas/husos-fuentes-primarias.md.
const FUENTE_1074 = 'Decreto nacional 1074/89 del 13/10/1989, BO 19/10/1989 n.o 26742 p. 8: -2 del tercer domingo de octubre al primer domingo de marzo, sin excepciones provinciales';
const FUENTE_CBA = 'Ley 7992 de Cordoba, 22/11/1990, BO provincial 28/11/1990: fija -3 como hora oficial de la provincia, y no hay norma cordobesa posterior hasta 2007';
const FUENTE_SALTA = 'Ley 6607 de Salta, 30/10/1990, BO provincial 15/11/1990: fija -3 desde la promulgacion';
const FUENTE_PRENSA91 = 'Microsemanario de Exactas (UBA) n.o 37, semana del 15/10/1991: lista provincia por provincia quienes adhirieron al cambio del 20/10: http://www.fcen.uba.ar/prensa/micro/1991/ms37.htm';
const FUENTE_PRENSA92 = 'Microsemanario de Exactas (UBA) n.o 83, semana del 12/10/1992, citando Pagina/12 del 17: http://www.fcen.uba.ar/prensa/micro/1992/ms83.htm';

export const CORRECCIONES = [
    {
        // tzdata mete ocho provincias en America/Argentina/Cordoba y les
        // da UTC-4 del 3/3/1991 al 20/10/1991. Ninguna de las fuentes que
        // pudimos consultar sostiene ese -4 para esas provincias:
        //
        // - La hora oficial argentina fue -3 todo ese periodo, sin
        //   distincion por provincia (Servicio de Hidrografia Naval, que
        //   es quien lleva y difunde la hora legal).
        // - El propio southamerica de tzdata dice que sus datos hasta 1992
        //   salen de Shanks & Pottenger, y anota, "which we haven't
        //   verified", que Formosa, Misiones y Chaco pasaron a -3 entre
        //   diciembre de 1990 y enero de 1991, y que Santiago del Estero
        //   estuvo en -4 solo del 1 al 26 de abril de 1991. Es decir: la
        //   misma fuente dice que al menos cuatro de las ocho no
        //   compartieron ese -4.
        // - El atlas de ACS (el mismo Shanks), consultado con Solar Fire,
        //   da -3 para Parana (Entre Rios), Cordoba, Santa Fe, Misiones,
        //   Corrientes, Chaco, Formosa y Santiago del Estero el 1/6/1991,
        //   mientras da -4 para Jujuy el 30/6/1991. O sea que distingue
        //   entre esas provincias y las que si estuvieron en -4.
        //
        // Y el mismo -4 esta en las lineas de Salta, Tucuman y Catamarca,
        // identicas a las de Cordoba para este tramo: es un solo dato de
        // Shanks aplicado en paralelo a cuatro zonas. El atlas de ACS da
        // -3 el 11/6/1991 en Salta, Tucuman, Catamarca y Chubut.
        //
        // Ojo con el alcance: la zona Salta tambien cubre La Pampa,
        // Neuquen y Rio Negro, y la zona Catamarca cubre Chubut.
        //
        // Lo que si esta documentado (Mendoza por su ley 5566, las
        // provincias del oeste en 2004, San Luis en 2008-09, y las once
        // exceptuadas por el decreto 1705/2008) se deja como esta tzdata.
        zonas: [
            'America/Argentina/Cordoba',
            'America/Argentina/Salta',
            'America/Argentina/Tucuman',
            'America/Argentina/Catamarca'
        ],
        codigo: 1,
        desde: utc(1991, 3, 3, 2),
        hasta: utc(1991, 10, 20, 4),
        periodos: [[utc(1991, 3, 3, 2), -3 * H, 0]],
        //
        // OJO, desde el 1/12/2026. De las cuatro zonas, dos quedaron
        // probadas con ley provincial (Cordoba por la 7992 y Salta por la
        // 6607, las dos de noviembre de 1990, que les fijan -3 y no tienen
        // norma posterior que las mueva) y una quedo DESMENTIDA: la ley
        // 4579 de Catamarca pone a esa provincia en -4 justamente entre el
        // primer domingo de marzo y el tercer domingo de octubre, o sea
        // que del 3/3 al 5/5/1991 tzdata tenia razon y esta correccion la
        // empeora. No se cambia el huso porque la zona cubre tambien
        // Chubut, al que ninguna ley catamarquena alcanza: va por aviso
        // (decision de Seba del 1/12/2026, ver time/avisos.js). Tucuman
        // sigue sin norma, en ninguna de las dos direcciones.
        motivo: 'La hora oficial argentina entre el 3/3/1991 y el 19/10/1991 fue UTC-3.',
        fuentes: [
            FUENTE_SHN,
            FUENTE_1074,
            FUENTE_CBA,
            FUENTE_SALTA,
            FUENTE_WIKI,
            'Atlas de ACS via Solar Fire: Parana 31/3/1991 y 1/6/1991 en UTC-3',
            'Atlas de ACS via Solar Fire: Salta, Tucuman, Catamarca y Chubut el 11/6/1991 en UTC-3',
            'tzdata southamerica: las lineas de Cordoba, Salta, Tucuman y Catamarca son identicas para este tramo'
        ]
    },
    {
        // Cordoba tampoco adhirio al horario de verano. La zona cubre ocho
        // provincias (Cordoba, Santa Fe, Entre Rios, Corrientes, Misiones,
        // Chaco, Formosa y Santiago del Estero), asi que hubo que mirar si
        // iban todas juntas. El atlas de ACS da, el 11 de diciembre:
        //
        //           88   89   90   91   92
        //   Cordoba           -3   -3   -3
        //   Parana    -2   -2   -2   -3   -3
        //
        // En el verano 91-92 y en el 92-93 las dos coinciden en -3, asi que
        // la zona va corregida: es lo que se corrige aca. En el 90-91 se
        // separaron (Cordoba no adhirio y Entre Rios si), y ahi la zona
        // queda como esta tzdata, en el -2 nacional, que es lo que dice la
        // lectura de Parana y lo que vale para las seis provincias que no
        // pudimos consultar. Para Cordoba, en ese verano, queda un aviso
        // en pantalla (ver time/avisos.js).
        //
        // La lectura de Parana del 92-93 contradice a Wikipedia, que pone a
        // Entre Rios entre las siete provincias que adhirieron ese verano.
        // Pesa mas la lectura, que es por provincia y por fecha.
        // Las cuatro zonas van juntas: tzdata hacia empezar el verano en
        // todas a las 0 h del 20/10 con el -4 que suponia, o sea 4 h UTC.
        zonas: [
            'America/Argentina/Cordoba',
            'America/Argentina/Salta',
            'America/Argentina/Tucuman',
            'America/Argentina/Catamarca'
        ],
        codigo: 2,
        desde: utc(1991, 10, 20, 4),
        hasta: utc(1992, 3, 1, 2),
        periodos: [[utc(1991, 10, 20, 4), -3 * H, 0]],
        //
        // OJO, desde el 1/12/2026. La prensa de la semana del cambio pone
        // a cuatro de las ocho provincias de la zona Cordoba (Santiago del
        // Estero, Chaco, Formosa y Corrientes) entre las que SI adhirieron,
        // y a Salta tambien. Las lecturas que sostienen esta correccion son
        // de Cordoba y Parana, o sea dos puntas de ocho. No se cambia el
        // huso -- es un empate entre prensa contemporanea y atlas, sin
        // norma que lo dirima -- y las cinco provincias quedan avisadas.
        // Catamarca es aparte: ahi si hay norma, y dice que adhirio del
        // 20/10 al 10/11/1991 (decretos-leyes 4638 y 4650).
        motivo: 'Estas zonas no adhirieron al horario de verano 1991-92.',
        fuentes: [
            FUENTE_SHN, FUENTE_1074, FUENTE_WIKI,
            'Atlas de ACS via Solar Fire: Cordoba, Parana, Salta, Tucuman, Catamarca y Chubut, 11/12/1991 en UTC-3',
            FUENTE_PRENSA91
        ]
    },
    {
        // La Rioja volvio a la hora oficial el 18/5/1991 y no el 7/5, que
        // es lo que tiene tzdata (y lo que efectivamente hizo San Juan, ya
        // comprobado). Once dias mas de -4.
        //
        // Va sin codigo: no hace falta un aviso propio, porque ese -4 es
        // distinto de la hora oficial argentina y el aviso de horario
        // provincial ya salta solo (ver esProvincial en time/tz.js).
        zonas: ['America/Argentina/La_Rioja'],
        codigo: 0,
        desde: utc(1991, 5, 7, 4),
        hasta: utc(1991, 5, 18, 4),
        periodos: [
            [utc(1991, 5, 7, 4), -4 * H, 0],
            // El 18/5 a las 0 h segun el reloj que regia (-4).
            [utc(1991, 5, 18, 4), -3 * H, 0]
        ],
        //
        // Barrido del 1/12/2026: en SAIJ no existe NINGUNA norma de
        // 1988-1993 sobre hora oficial de La Rioja, asi que esta fecha
        // sigue apoyada solo en la lectura del atlas. Tampoco la hay para
        // el 7/5 de tzdata: ninguna de las dos fechas tiene decreto.
        motivo: 'La Rioja estuvo en UTC-4 hasta el 18/5/1991, no hasta el 7/5.',
        fuentes: [
            FUENTE_SHN,
            'Atlas de ACS via Solar Fire: La Rioja vuelve a -3 el 18/5/1991; San Juan, el 7/5'
        ]
    },
    {
        // Los veranos. Aca pasa lo contrario que arriba: la hora oficial
        // nacional adelantaba a -2 y estas provincias se quedaban en -3.
        // tzdata les aplica el horario de verano nacional a todas; el
        // atlas de ACS, consultado con Solar Fire, las da en -3 el
        // 11/12/1990, el 11/12/1991 y el 11/12/1992.
        //
        // Wikipedia respalda el cuadro general (para el verano 91-92
        // nombra reacias a Tucuman, La Rioja, La Pampa y Rio Negro, entre
        // otras, y dice que en el 92-93 la mayoria no adhirio), aunque se
        // contradice al listar a Tucuman y Catamarca entre las adherentes
        // del 92-93. Pesa mas la lectura por provincia y por fecha, que es
        // coherente en los tres veranos, y el precedente de las mismas
        // provincias en 2004 y en el decreto 1705/2008.
        zonas: [
            'America/Argentina/Salta',
            'America/Argentina/Tucuman',
            'America/Argentina/Catamarca'
        ],
        codigo: 2,
        desde: utc(1990, 10, 21, 3),
        hasta: utc(1991, 3, 3, 2),
        periodos: [[utc(1990, 10, 21, 3), -3 * H, 0]],
        //
        // OJO, desde el 1/12/2026. Las dos normas que aparecieron fijan el
        // comienzo mas tarde que esta correccion: la ley 4579 de Catamarca
        // rige desde el 11/11/1990 y la ley 6607 de Salta se sanciono el
        // 30/10/1990 (BO 15/11), asi que las primeras semanas del verano
        // las dos provincias siguieron en el -2 nacional. Van por aviso,
        // no por huso, porque las zonas arrastran Chubut, La Pampa,
        // Neuquen y Rio Negro, que no tienen norma.
        motivo: 'Salta, Tucuman, Catamarca y Chubut no adhirieron al horario de verano 1990-91.',
        fuentes: [
            FUENTE_SHN, FUENTE_1074, FUENTE_WIKI,
            'Atlas de ACS via Solar Fire: 11/12/1990 en UTC-3',
            'Ley 4579 de Catamarca, 7/11/1990, BO provincial 11/12/1990: -3 entre el tercer domingo de octubre y el primer domingo de marzo, desde el 11/11/1990',
            FUENTE_SALTA
        ]
    },
    {
        // La Rioja se queda en -3 los tres veranos, pero conserva el -4
        // del 1/3 al 7/5/1991: esa ventana es corta y con fechas propias
        // (igual que Santiago del Estero, -4 solo del 1 al 26 de abril),
        // tiene pinta de decreto provincial real y no hay ninguna lectura
        // adentro que la contradiga. Por eso el verano 90-91 se corta el
        // 1/3 y no el 3/3.
        zonas: ['America/Argentina/La_Rioja'],
        codigo: 2,
        desde: utc(1990, 10, 21, 3),
        hasta: utc(1991, 3, 1, 2),
        periodos: [[utc(1990, 10, 21, 3), -3 * H, 0]],
        motivo: 'La Rioja no adhirio al horario de verano 1990-91.',
        fuentes: [FUENTE_SHN, FUENTE_WIKI, 'Atlas de ACS via Solar Fire: 11/12/1990 en UTC-3']
    },
    {
        // San Juan si adhirio en el 90-91 (el atlas la da en -2 el
        // 11/12/1990), asi que entra recien desde el verano siguiente.
        //
        // OJO, desde el 1/12/2026: su ley 6108 (4/10/1990, BO provincial
        // 5/11/1990) dice lo contrario -- le fija -3 del 15 de octubre al
        // ultimo dia de febrero --, pero no fija fecha de vigencia y la
        // lectura del atlas es de un mes despues de la publicacion. Empate:
        // no se toca el huso y la provincia queda avisada.
        zonas: ['America/Argentina/La_Rioja', 'America/Argentina/San_Juan'],
        codigo: 2,
        desde: utc(1991, 10, 20, 3),
        hasta: utc(1992, 3, 1, 2),
        periodos: [[utc(1991, 10, 20, 3), -3 * H, 0]],
        motivo: 'La Rioja y San Juan no adhirieron al horario de verano 1991-92.',
        fuentes: [FUENTE_SHN, FUENTE_WIKI, 'Atlas de ACS via Solar Fire: 11/12/1991 en UTC-3']
    },
    {
        // El ultimo verano con horario de verano hasta 2007. Wikipedia
        // dice que la mayoria de las provincias no adhirio.
        //
        // Jujuy entra: la primera lectura del 11/12/1992 se contradecia a
        // si misma (la sigla decia BZ2D, que es la del horario de verano,
        // y el offset decia -3), asi que no la usamos. Releida, da BZT2
        // -3: la sigla de invierno y el offset coinciden. Contradice la
        // lista de adherentes de Wikipedia, que incluye a Jujuy, pero esa
        // lista no esta citada y la provincia ya se habia autoexcluido del
        // horario de verano en 2008 para seguir a Salta.
        // Cordoba entra con las demas: el atlas da -3 el 11/12/1992 tanto
        // en Cordoba como en Parana, las dos puntas de la zona que pudimos
        // consultar. Contradice la lista de adherentes de Wikipedia, que
        // incluye a Entre Rios, pero esa lista no esta citada por
        // provincia y las lecturas si son por provincia y por fecha.
        zonas: [
            'America/Argentina/Salta',
            'America/Argentina/Tucuman',
            'America/Argentina/Catamarca',
            'America/Argentina/La_Rioja',
            'America/Argentina/San_Juan',
            'America/Argentina/Jujuy',
            'America/Argentina/Cordoba'
        ],
        codigo: 2,
        desde: utc(1992, 10, 18, 3),
        hasta: utc(1993, 3, 7, 2),
        periodos: [[utc(1992, 10, 18, 3), -3 * H, 0]],
        //
        // OJO, desde el 1/12/2026. El Microsemanario del 12/10/1992,
        // citando Pagina/12, pone a Jujuy, Tucuman, Catamarca y Entre Rios
        // entre las que adhirieron, y confirma en -3 a Salta, La Rioja,
        // Formosa, Chaco, Corrientes, Misiones, Santa Fe, Cordoba y San
        // Juan, que es lo que calculamos. Las cuatro en disputa quedan
        // avisadas y el huso no se toca.
        motivo: 'Estas provincias no adhirieron al horario de verano 1992-93.',
        fuentes: [
            FUENTE_SHN, FUENTE_WIKI,
            'Atlas de ACS via Solar Fire: 11/12/1992 en UTC-3 (Jujuy releida, BZT2 -3)',
            'Atlas de ACS via Solar Fire: Buenos Aires, Santa Cruz y Tierra del Fuego si adhirieron (BZ2D -2 el 11/12 de 1990, 1991 y 1992)',
            FUENTE_PRENSA92
        ]
    }
];

// Las correcciones que le tocan a una zona. Hay que mirar tambien la zona
// real: el generador emite un archivo por alias (America/Rosario sale de
// America/Argentina/Cordoba), y si solo buscaramos por el nombre pedido
// los alias saldrian sin corregir.
const mias = (zona, real) =>
    CORRECCIONES.filter((c) => c.zonas.includes(zona) || (real && c.zonas.includes(real)));

// Los periodos de una zona con las correcciones aplicadas. Sin
// correcciones para esa zona, devuelve los mismos periodos.
export function corregir(zona, periodos, real) {
    const cs = mias(zona, real);
    if (!cs.length) return periodos;
    let out = periodos;
    for (const c of cs) {
        out = [
            ...out.filter((p) => p[0] < c.desde || p[0] >= c.hasta),
            // Cada periodo lleva el codigo de su correccion, y con codigo 0
            // no lleva nada: ese tramo no necesita un aviso propio.
            ...c.periodos.map((p) => (c.codigo ? [...p, c.codigo] : [...p]))
        ].sort((a, b) => a[0] - b[0]);
    }
    // Une periodos consecutivos con el mismo huso, como hace el generador.
    // La marca cuenta como parte del periodo: dos tramos con el mismo huso
    // pero distinta marca no se unen, porque si no el aviso de la carta se
    // perderia o se derramaria a fechas que no corregimos.
    return out.filter((p, i) => i === 0
        || p[1] !== out[i - 1][1] || p[2] !== out[i - 1][2] || (p[3] || 0) !== (out[i - 1][3] || 0));
}

// Los tramos corregidos de una zona, donde no tiene sentido comparar con
// Intl (que usa tzdata tal cual).
export const tramosCorregidos = (zona, real) =>
    mias(zona, real).map((c) => [c.desde, c.hasta]);

export const estaCorregido = (zona, seg, real) =>
    tramosCorregidos(zona, real).some(([a, b]) => seg >= a && seg < b);
