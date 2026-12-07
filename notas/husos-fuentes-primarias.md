# Husos de Argentina 1990-1993: estado de las fuentes primarias

Barrido del 01/12/2026, a partir de la respuesta de Alois Treindl
(Astrodienst) al mail del 10/11/2026 a la lista tz. Su consejo: no citar
Solar Fire, sino textos de leyes y decretos argentinos y recortes de
diarios de la epoca.

## Lo que quedo confirmado

- **El primer mail entro a la lista y nadie contesto.** Esta archivado con
  0 respuestas y 1 participante:
  https://lists.iana.org/hyperkitty/list/tz@iana.org/message/E5D6TWUWZFHG763UWE5EY7RFTX334QR6/
  Figura con el nombre "Sebastian Bruzzese" en el encabezado. Del segundo
  mail (el de las lecturas por provincia) no se pudo verificar si entro: el
  buscador del archivo carga con JavaScript. Mirar a mano el indice de
  noviembre de 2026: https://lists.iana.org/hyperkitty/list/tz@iana.org/2026/11/

- **La tabla del Servicio de Hidrografia Naval aclara por provincia una
  sola vez, y es en 2009** (la nota (1), que nombra las trece que se
  quedaron en -3). Para 1991-1993 no hay ninguna salvedad provincial. Es el
  mejor argumento de fuente oficial que tenemos: el organismo que determina
  y conserva la Hora Oficial registra el apartamiento cuando ocurrio y no
  registra ninguno en esos anios. Prueba que -04 no fue hora legal en 1991;
  no prueba que ninguna provincia se haya apartado de hecho.
  https://www.hidro.gov.ar/observatorio/LaHora.asp?op=3

- **Mendoza, ley 5566: promulgada por el decreto provincial 2093 del
  24/09/1990**, fijaba -04 entre el 1 de marzo y el 14 de octubre. Sale de
  un proyecto de ley de la Camara de Diputados de Mendoza del 19/05/2004,
  que dice que la 5566 "tuvo vigencia durante los anios 1991 y 1992, siendo
  derogada en el anio 1993".
  https://www.hcdmza.gob.ar/eweb/E-36000/E-36089/E-36089.html
  **Contradice a Wikipedia**, que dice que la derogo la ley 5841 en abril de
  1992. Si vale la version del proyecto, los datos de Mendoza en tzdata para
  el verano 92-93 tambien habria que revisarlos. No se vio el texto de
  ninguna de las dos leyes.

## Lo que esta cerrado desde aca

- **Los decretos nacionales de 1988-1993 no se pueden sacar en linea.**
  InfoLEG, SAIJ y el buscador de argentina.gob.ar/normativa devuelven los
  resultados por JavaScript: a una lectura plana le contestan el formulario
  vacio. Ninguna de las tres dio un numero de decreto de esos anios.
  Queda probar las mismas busquedas en un navegador de verdad.
- **Ninguna fuente secundaria cita un numero de norma** para esos veranos.
  Ni Wikipedia ni el documento del Instituto Orion que alguien reenvio a la
  propia lista tz en 2002 (https://mm.icann.org/pipermail/tz/2002-May/011953.html),
  que atribuye su tabla al "Observatorio Naval" sin un solo numero. Ese
  documento si dice que en el verano 90-91 Mendoza, Catamarca y La Rioja se
  quedaron en +3, lo que coincide en parte con lo que leimos en ACS.
- **Los archivos digitales de La Nacion, Clarin y Pagina/12 arrancan a
  mediados de los 90**, asi que los recortes de 1991 estan en papel:
  hemeroteca de la Biblioteca Nacional, en Buenos Aires.

## Por donde seguir

1. Esperar la respuesta de Alois sobre la metodologia que pide la lista
   (numero de decreto + fecha de Boletin Oficial + articulo transcripto, o
   scans; si una ley provincial alcanza para partir una Zone).
2. Rehacer las busquedas de InfoLEG / SAIJ / argentina.gob.ar en un
   navegador con JavaScript.
3. Boletin Oficial de Mendoza o digesto provincial: texto de la 5566 y de
   la supuesta 5841.
4. Boletines oficiales de Cordoba, Salta, Tucuman, Catamarca, Chubut,
   La Rioja, San Juan y Santiago del Estero, 1990-1993.
5. Hemeroteca: el anuncio de cada cambio de hora, que es la forma de fuente
   que la comunidad tzdata acepta.

Nada de esto cambia `time/correcciones.js`: el criterio es la hora que
marcaban los relojes, no la fidelidad a IANA.

---

# Barrido con navegador del 01/12/2026

Hecho operando los buscadores de verdad (JavaScript), no leyendo HTML plano.
Lo que sigue cambia el panorama: **los decretos nacionales aparecieron
completos**, y con ellos la explicacion de por que nunca encontramos "un
decreto por verano".

## 1. Los decretos nacionales: son DOS, no cinco

El horario de verano de 1988-1993 no se dicto temporada por temporada. Se
dictaron dos decretos de vigencia permanente, mas uno de ajuste. Eso explica
el hueco de la busqueda anterior.

### Decreto 1749/88 — el que abre el ciclo

**Fuente primaria.** Firmado en Buenos Aires el **29/11/1988**, publicado en el
**Boletin Oficial del 06/12/1988**. Expediente 43.844/88 de la Secretaria de
Energia (Ministerio de Obras y Servicios Publicos). Firmantes: ALFONSIN,
NOSIGLIA, TERRAGNO, JAUNARENA, ECHARTE. Id SAIJ `DN19880001749`.

- Texto completo (SAIJ): https://www.saij.gob.ar/1749-nacional-registro-hora-oficial-dn19880001749-1988-11-29/123456789-0abc-947-1000-8891soterced
- Ficha y PDF escaneado del BO: https://www.boletinoficial.gob.ar/detalleAviso/primera/7108102/19881206

Transcripcion de la parte dispositiva:

> ARTICULO 1.- A partir de las CERO (0) horas del UNO (1) de diciembre de cada
> año se ubicara el registro de la hora oficial que rige para todo el
> territorio de nuestro pais, en concordancia con el que corresponde a la hora
> solar vigente en el huso horario DOS (2) al oeste del meridiano de Greenwich,
> manteniendose esa situacion hasta las CERO (0) horas del DIECISEIS (16) de
> marzo del año siguiente.
>
> ARTICULO 2.- A partir de las CERO (0) horas del DIECISEIS (16) de marzo de
> cada año se ubicara el registro de la hora oficial, en concordancia con el
> que corresponde a la hora solar vigente en el huso horario TRES (3) al oeste
> del meridiano de Greenwich, manteniendose esa situacion hasta las CERO (0)
> horas del UNO (1) de diciembre del mismo año.

Del considerando:

> Que por estar en situacion deficitaria en materia de energia el Sistema
> Interconectado Nacional, se hace necesario acudir a todos los recursos
> disponibles a fin de mitigar las consecuencias derivadas de esa
> circunstancia.

**No nombra ninguna provincia, ni adherida ni exceptuada.** Dice "para todo el
territorio de nuestro pais".

### Decreto 295/89 — adelanta el fin del verano 88-89

**Fuente primaria.** Firmado el **01/03/1989**, publicado en el **BO del
07/03/1989**. Epigrafe oficial: "Reubicase el registro de la hora oficial, a
partir del 5/3/89". Expediente 43.844/88, citando expresamente el decreto
1749/88.

- Ficha y PDF escaneado: https://www.boletinoficial.gob.ar/detalleAviso/primera/7109368/19890307
- PDF guardado en `C:\dev\scratch\husos\decreto-295-1989-BO-19890307.pdf`

Del considerando (transcripto del escaneo):

> Que mediante el citado Decreto se ha establecido como fecha para el
> restablecimiento del registro de la hora oficial en concordancia con el que
> corresponde a la hora solar vigente en el huso horario TRES (3) al oeste del
> meridiano de Greenwich, las CERO (0) horas del dia DIECISEIS (16) de marzo de
> cada año.
>
> Que es conveniente que la adecuacion del horario se efectue con anterioridad
> al inicio de las clases, a efectos de lograr un mejor aprovechamiento de la
> luz solar en los establecimientos educacionales, con el consiguiente ahorro
> de energia electrica, fin esencial en esta situacion de emergencia.

**Hueco declarado:** el recorte del BO que sirve `detalleAviso` termina en el
ultimo considerando; los articulos quedan fuera del recorte (siguen en la
columna/pagina siguiente del Boletin). El epigrafe oficial y la fecha estan
confirmados; **el texto del articulo 1 todavia no se vio**.

Esto cierra el primer tramo del SHN: -2 del 01/12/1988 al 04/03/1989 (el cambio
a las 0 h del 5/3/89).

### Decreto 1074/89 — el que rige 1989-90 a 1992-93

**Fuente primaria.** Firmado en Buenos Aires el **13/10/1989**, publicado en el
**BO del 19/10/1989, numero 26742, pagina 8**. Expediente 43.844/88 de la
Secretaria de Energia. Firmantes: MENEM, Jose R. Dromi, Italo A. Luder, Eduardo
Bauza.

- Texto completo (InfoLEG): https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/1859/norma.htm
- Ficha InfoLEG: https://servicios.infoleg.gob.ar/infolegInternet/verNorma.do?id=1859
- Ficha y PDF escaneado del BO: https://www.boletinoficial.gob.ar/detalleAviso/primera/7113646/19891019

Transcripcion:

> Articulo 1º — A partir de las CERO (0) horas del TERCER (3er.) domingo de
> octubre de cada año se ubicara el registro de la hora oficial que rige para
> todo el territorio de nuestro pais, en concordancia con el que corresponde a
> la hora solar vigente en el huso horario DOS (2) al oeste del meridiano de
> Greenwich, manteniendose esa situacion hasta las CERO (0) horas del PRIMER
> (1er.) domingo de marzo del año subsiguiente.
>
> Art. 2º — A partir de las CERO (0) horas del PRIMER (1er.) domingo de marzo
> de cada año se ubicara el registro de la hora oficial, en concordancia con el
> que corresponde a la hora solar vigente en el huso horario TRES (3) al oeste
> del meridiano de Greenwich, manteniendose esa situacion hasta las CERO (0)
> horas del TERCER (3er.) domingo de octubre del mismo año.

**Tampoco nombra ninguna provincia.**

La regla "tercer domingo de octubre / primer domingo de marzo" reproduce
exactamente las cuatro temporadas que publica el SHN:

| Temporada | 3er domingo de octubre | 1er domingo de marzo | SHN |
|---|---|---|---|
| 1989-90 | 15/10/1989 | 04/03/1990 | -2 del 15/10/1989 al 03/03/1990 |
| 1990-91 | 21/10/1990 | 03/03/1991 | -2 del 21/10/1990 al 02/03/1991 |
| 1991-92 | 20/10/1991 | 01/03/1992 | -2 del 20/10/1991 al 29/02/1992 |
| 1992-93 | 18/10/1992 | 07/03/1993 | -2 del 18/10/1992 al 06/03/1993 |

Coinciden al dia, las cuatro. **Las cinco temporadas de la tabla del SHN quedan
explicadas por dos decretos nacionales y un ajuste, y ninguno de los tres
menciona una sola provincia.**

### Decreto 2097/93 — el que cierra el ciclo

**Fuente primaria.** Firmado el **15/10/1993**, publicado en el **BO del
18/10/1993, numero 27745, pagina 16**. Expediente 752.519/93 de la Secretaria
de Energia. Firmantes: MENEM, Domingo F. Cavallo.

- Texto completo (InfoLEG): https://servicios.infoleg.gob.ar/infolegInternet/anexos/15000-19999/17736/norma.htm
- Ficha y PDF escaneado del BO: https://www.boletinoficial.gob.ar/detalleAviso/primera/7138235/19931018

> Que la crisis energetica que se instauro a mediados del año 1988 puede
> considerarse definitivamente superada.
>
> Que los beneficios del ahorro de energia originados en el cambio de horario
> resultan en la actualidad inferiores en comparacion con los inconvenientes
> que se producen en la organizacion socioeconomica del pais.
>
> Articulo 1º — Derogase el Decreto N° 1074 del 13 de octubre de 1989.

### Lo que esto significa para el planteo a la lista tz

El -04 de 1991 **no sale de ninguna norma nacional**: la nacion estuvo en -03
de marzo a octubre de 1991 por el articulo 2 del decreto 1074/89. Cualquier -04
en ese periodo es un apartamiento provincial y tiene que probarse provincia por
provincia. Abajo esta lo que se probo y lo que no.

## 2. Las normas provinciales que SI aparecieron

Todas salen de SAIJ (www.saij.gob.ar), que indexa legislacion provincial y que
el barrido anterior no habia podido operar. Son **fuentes primarias**: SAIJ
publica el articulado y la fecha de Boletin Oficial provincial.

### Catamarca — la cadena completa, y es la mas util

1. **Ley 4579**, sancionada 07/11/1990, promulgada por decreto 2021/90, **BO
   provincial 11/12/1990**.
   https://www.saij.gob.ar/4579-local-catamarca-establece-hora-oficial-para-territorio-provincial-lpk0004579-1990-11-07/123456789-0abc-defg-975-4000kvorpyel

   > ARTICULO 1.- Disponese que la hora oficial en todo el territorio de la
   > Provincia de Catamarca, entre el primer Domingo de Marzo y el tercer
   > Domingo de Octubre de cada año, sera la que corresponda al uso horario
   > numero mas cuatro (mas 4) al Oeste del Meridiano de GreenWich, y entre el
   > tercer Domingo de Octubre de cada año y el primer Domingo de Marzo del año
   > siguiente sera correspondiente al numero mas tres (mas 3) al Oeste del
   > citado Meridiano Internacional.
   >
   > ARTICULO 2.-Disponese que el cambio de horario se hara a las cero (0)
   > horas del dia 11 de Noviembre de 1990.

   Es decir: Catamarca una hora atras de la Nacion todo el año, desde el
   11/11/1990. **-04 en el invierno de 1991.**

2. **Decreto-Ley 4592**, 03/05/1991, **BO provincial 07/05/1991**.
   https://www.saij.gob.ar/4592-local-catamarca-deroga-ley-4579-dispone-nuevo-huso-horario-provincia-lpk0004592-1991-05-03/123456789-0abc-defg-295-4000kvorpyel

   > ARTICULO 1.- Derogase la Ley 4579, promulgada por Decreto 2021/90.
   > ARTICULO 2.- Disponese que a partir de la cero (O) del dia domingo 05 de
   > Mayo de 1991, la hora oficial en todo el territorio de la Provincia de
   > Catamarca se regira por el "Huso Horario XXI (3 hs. al oeste del Meridiano
   > de Greenwich).

   **CORREGIDO el 01/12/2026:** el `1991 May 7` de tzdata es de **La Rioja y
   San Juan**, NO de Catamarca (verificado contra `time/build/raw/southamerica`).
   La zona `America/Argentina/Catamarca` va a -04 el **1991 Mar 3** y se queda
   ahi hasta el **1991 Oct 20**. O sea:
   - El **comienzo** del -04 que tiene tzdata es correcto y ahora tiene norma:
     el primer domingo de marzo de 1991 es el 3 de marzo, que es lo que dice la
     ley 4579 y es la fecha que tiene el archivo.
   - El **final** esta mal por cinco meses y medio: la norma devuelve Catamarca
     a -03 el domingo 5 de mayo de 1991 y tzdata la deja en -04 hasta octubre.
   - Y falta una ventana entera (ver los puntos 3 y 4 de abajo): las tres
     semanas en -02 del 20/10/1991 al 10/11/1991.

3. **Decreto-Ley 4638**, 15/10/1991, **BO provincial 22/10/1991**.
   https://www.saij.gob.ar/4638-local-catamarca-adhesion-provincial-intervencion-federal-al-decreto-nacional-1074-89-huso-horario-lpk0004638-1991-10-15/123456789-0abc-defg-836-4000kvorpyel

   > ARTICULO 1.- Adhierese la Intervencion Federal de la Provincia de Catamarca
   > a los alcances del Decreto del Poder Ejecutivo Nacional Nº 1074 de fecha 13
   > de Octubre de 1989.
   > ARTICULO 2.- Derogase la Ley Provincial 4592, de fecha 3 de Mayo de 1991.

   O sea: Catamarca adhiere al verano nacional y pasa a -02 el 20/10/1991.

4. **Decreto-Ley 4650**, 07/11/1991, **BO provincial 22/11/1991** (la
   observacion del propio registro dice 12/11/1991; hay que resolverlo si se
   cita).
   https://www.saij.gob.ar/4650-local-catamarca-deroga-ley-4638-dispone-nuevo-huso-horario-lpk0004650-1991-11-07/123456789-0abc-defg-056-4000kvorpyel

   > ARTICULO 1.- Derogase la Ley Nº 4638 que dispuso el huso horario de la
   > Provincia.
   > ARTICULO 2.- Disponese que a partir de la cero (0) hora del dia domingo 10
   > de noviembre de 1.991, la hora oficial en todo el territorio de la
   > Provincia de Catamarca, se regira por el "Huso Horario-XXI (tres (3) horas
   > al Oeste del Meridiano de Greenwich)".

   Catamarca estuvo en -02 **tres semanas**, del 20/10/1991 al 10/11/1991, y
   volvio a -03.

### San Juan

1. **Ley 6108**, 04/10/1990, **BO provincial 05/11/1990**. SAIJ tiene la ficha
   con sumario, no el articulado.
   https://www.saij.gob.ar/6108-local-san-juan-hora-oficial-provincia-san-juan-lpj0006108-1990-10-04/123456789-0abc-defg-801-6000jvorpyel

   Sumario oficial de SAIJ:

   > ESTABLECE COMO HORA OFICIAL NORMAL EN LA PROVINCIA DE SAN JUAN, ENTRE EL 1
   > DE MARZO Y EL 14 DE OCTUBRE DE CADA AÑO LA QUE CORRESPONDE AL USO HORARIO
   > N. 20 DE 4 HORAS AL OESTE DEL MERIDIANO DE GREENWICH, ENTRE EL 15 DE
   > OCTUBRE DE CADA AÑO Y EL ULTIMO DIA DE FEBRERO DEL AÑO SIGUIENTE, SERA LA
   > CORRESPONDIENTE AL USO HORARIO DE 3 HORAS AL OESTE DE DICHO MERIDIANO - LOS
   > RELOJES QUE REGULEN SERVICIOS PUBLICOS SE AJUSTARAN A LAS 24 HORAS DEL
   > ULTIMO DIA DE FEBRERO Y DE CADA 14 DE OCTUBRE - INVITA A OTRAS PROVINCIAS A
   > DICTAR NORMAS SIMILARES - DEROGADA POR LEY N. 6147 (B.O. 14-05-91).

   **San Juan en -04 desde el 01/03/1991**, con el mismo esquema que Mendoza.

2. **Ley 6147**, 02/05/1991, **BO provincial 14/05/1991**.
   https://www.saij.gob.ar/6147-local-san-juan-hora-oficial-lpj0006147-1991-05-02/123456789-0abc-defg-741-6000jvorpyel

   > ESTABLECE COMO HORA OFICIAL LA CORRESPONDIENTE AL USO HORARIO DE 3 HORAS AL
   > OESTE DEL MERIDIANO DE GREENWICH - FACULTA AL PODER EJECUTIVO A ESTABLECER
   > UN USO HORARIO DIFERENTE CUANDO CIRCUNSTANCIAS EXCEPCIONALES ASI LO
   > REQUIERAN - DEROGA LEY Nº 6108 (BO. 5/11/90).

### Salta

**Ley 6607**, 30/10/1990, **BO provincial 15/11/1990**. Articulado completo en
SAIJ.
https://www.saij.gob.ar/6607-local-salta-hora-oficial-provincia-salta-lpa0006607-1990-10-30/123456789-0abc-defg-706-6000avorpyel

> Articulo 1.- La hora oficial en toda la Provincia de Salta a partir de la
> promulgacion de la presente ley, sera la que corresponde al uso horario de
> tres horas al oeste del Meridiano de Grenwich.
> Art. 2.- Facultase al Poder Ejecutivo Provincial por medio de sus organismos
> tecnicos competentes, a proceder a comunicar el contenido de la presente ley
> al Poder Ejecutivo Nacional, sus organismos tecnicos y a los Poderes
> Ejecutivos de las demas Provincias Argentinas, dandole la difusion que sea
> necesaria a tal fin.

Salta fija -03 fijo en plena temporada de verano 1990-91: se baja del -02
nacional. (Y sin embargo en octubre de 1991 la prensa la ubica entre las que
adhirieron; ver la seccion 4.)

### Cordoba

**Ley 7992**, 22/11/1990, **BO provincial 28/11/1990**. SAIJ tiene ficha y
sumario, no articulado.
https://www.saij.gob.ar/7992-local-cordoba-lpo0007992-1990-11-22/123456789-0abc-defg-299-7000ovorpyel

Sumario oficial:

> ESTABLECE COMO HORA OFICIAL DE LA PROVINCIA DE CORDOBA LA REGIDA POR EL HUSO
> HORARIO XXI (MAS DE 3,45 DE LONGITUD OESTE DE GRENDWICH), DESDE LAS CERO HORA
> DEL DOMINGO SIGUIENTE A LA PROMULGACION DE LA PRESENTE LEY (26/11/90) - HORA
> OFICIAL - EMERGENCIA ENERGETICA - HUSO HORARIO

**Esto es directamente relevante para el reclamo.** Cordoba fija -03 a fines de
noviembre de 1990, o sea que se baja del -02 nacional del verano 90-91, y no
hay ninguna norma cordobesa posterior que la lleve a -04. La ley sigue vigente
y recien se modifica en 2007 (ley 9458, BO 04/01/2008). **Si Cordoba estuvo en
-03 por ley propia desde el 26/11/1990, el `-4:00` que tzdata le asigna del
03/03/1991 al 20/10/1991 no tiene norma que lo sostenga.**

### Mendoza — se resuelve la contradiccion

- **Ley 5566**, sancionada **12/09/1990**, **BO provincial 05/11/1990**, estado
  "Derogada".
  https://www.saij.gob.ar/5566-local-mendoza-lpm0005566-1990-09-12/123456789-0abc-defg-665-5000mvorpyel
  SAIJ tiene la ficha pero **no el articulado ni el titulo**. Lo unico que dice
  el sumario es: "NORMA DEROGADA POR ART. 3 LEY 5841 - HORA OFICIAL DE LA
  PROVINCIA DE MENDOZA."
  La fecha de sancion (12/09/1990) es compatible con la promulgacion por
  decreto 2093 del 24/09/1990 que afirmaba el proyecto de 2004.

- **Ley 5841**, sancionada **22/04/1992**, **BO provincial 11/05/1992**.
  Articulado completo en SAIJ.
  https://www.saij.gob.ar/5841-local-mendoza-estableciendo-hora-oficial-provincia-mendoza-lpm0005841-1992-04-22/123456789-0abc-defg-148-5000mvorpyel

  > Art. 1. La hora oficial normal de toda la Provincia de Mendoza, para el año
  > calendario completo sera la que corresponde al huso horario de tres (3)
  > horas al oeste del meridiano internacional de Greenwich.
  > Art. 2. A los efectos de lo dispuesto por la presente ley a las veinticuatro
  > (24) horas del dia que fije el decreto de promulgacion del Poder Ejecutivo,
  > las indicaciones de todos los relojes que regulen servicios publicos seran
  > ajustados en la forma correspondiente al huso horario establecido en el
  > articulo anterior, adelantandose a sesenta (60) minutos con respecto al
  > horario vigente.
  > Art. 3. Derogase la ley 5566.

  **Gana Wikipedia, no el proyecto de la Camara de Diputados de Mendoza de
  2004:** la 5566 se derogo en **abril de 1992**, no en 1993.

  **Pero queda un cabo suelto, y es importante.** El articulo 2 no fija la
  fecha del cambio: la delega al decreto de promulgacion. Y la prensa de
  octubre de 1992 (ver seccion 4) dice que Mendoza **todavia estaba en -04 y
  recien entonces paso a -03**, citando la ley 5566. O sea: la ley se sanciono
  en abril de 1992 y el cambio de relojes parece haberse hecho en octubre de
  1992. **Falta el decreto de promulgacion de la ley 5841**, que es el que fija
  la fecha real. No se encontro.

### San Luis (no estaba en la lista, pero corresponde anotarlo)

**Ley 4891**, 19/11/1990, BO provincial 03/12/1991 (la fecha de BO que da SAIJ
es un año posterior a la sancion; verificar antes de citarla).
https://www.saij.gob.ar/4891-local-san-luis-fija-huso-horario-20-como-hora-oficial-provincial-lpd0004891-1990-11-19/123456789-0abc-defg-198-4000dvorpyel

> ARTICULO 1.- La Provincia de San Luis adopta, para regir en forma permanente
> en todo su territorio, el Huso Horario N. 21 (Veintiuno) de 3 (tres) horas al
> Oeste del Meridiano Internacional de Greenwich.
> ARTICULO 2.- Esta Ley comenzara a regir a partir de la hora Cero (0) del dia
> Primero (1) de Junio de mil novecientos noventa y Uno (1991) en que las
> agujas y numeros electronicos indicadores del horario de todos los relojes
> deberan adelantarse en SESENTA (60) minutos con respecto a la hora vigente
> del dia anterior.

Que los relojes se adelanten 60 minutos al pasar a -03 implica que **San Luis
estuvo en -04 hasta el 01/06/1991**. (El titulo del registro dice "Huso Horario
N. 20" y el articulo dice "N. 21": el articulo manda.)

### Santa Cruz

**Ley 2213**, 22/12/1990, BO provincial 14/03/1991. Solo ficha, sin articulado.
https://www.saij.gob.ar/2213-local-santa-cruz-hora-oficial-provincia-santa-cruz-lpz0002213-1990-12-22/123456789-0abc-defg-312-2000zvorpyel

## 3. Las provincias que NO aparecieron

Busqueda agotada en SAIJ por descriptor (`tema: "hora oficial"`,
`tema: "huso horario"`) y por texto (`"huso horario"`, `"uso horario"`,
`"meridiano de Greenwich"`, `"hora oficial"`), en todas las jurisdicciones y
sin filtro de fecha, revisando despues a mano todo lo que cae entre 1988 y
1994. El conjunto completo de normas de hora oficial de ese periodo en SAIJ es
el de la seccion 2 y nada mas.

**No existe en SAIJ ninguna norma de 1988-1993 sobre hora oficial de:
Santiago del Estero, La Rioja, Tucuman, Chubut, Entre Rios, Santa Fe, Misiones,
Chaco, Formosa, Corrientes, La Pampa, Rio Negro, Neuquen ni Jujuy.**

Eso no prueba que no hayan existido (SAIJ no es exhaustivo con boletines
provinciales viejos), pero si significa que **la hipotesis de tzdata sobre
Santiago del Estero** — que paso a -04 el 01/04/1991 y volvio a -03 el
26/04/1991 — **no tiene por ahora ninguna norma que la respalde**, y que la
fecha de La Rioja (18/05/1991 vs 07/05/1991) tampoco se puede dirimir con una
norma.

## 4. Fuentes de epoca: el Microsemanario de Exactas (UBA)

Esto es lo mas cerca que se llego de un recorte de diario, y es contemporaneo.
El **Microsemanario** era el boletin semanal de la Facultad de Ciencias Exactas
y Naturales de la UBA; los numeros de 1991 y 1992 siguen en linea en el sitio
de la facultad, y en los casos relevantes citan a Pagina/12 como fuente.
Es **fuente secundaria contemporanea** (prensa de la semana del hecho), no la
norma.

### Octubre de 1991 — Microsemanario N.º 37, semana del 15 al 21/10/1991

http://www.fcen.uba.ar/prensa/micro/1991/ms37.htm

> HORA OFICIAL EN LA ARGENTINA. Desde el domingo 20 Argentina tiene nueva hora
> oficial, aunque no todas las provincias adhieren al cambio. Capital Federal,
> Salta, Formosa, Chaco, Corrientes, Santiago del Estero, Catamarca, San Juan,
> Buenos Aires, Neuquen, Chubut, Santa Cruz, Tierra del Fuego y Jujuy pasaron a
> pertenecer al uso horario -2, es decir dos horas menos que Greenwich. Las
> provincias reacias son Misiones, Entre Rios, Santa Fe, Cordoba, La Pampa, San
> Luis, La Rioja, Tucuman y Rio Negro. El motivo del corrimiento de agujas es
> el maximo aprovechamiento de la luz solar. Quienes no adhieren lo hacen
> porque estando tan al Este el dia se corre demasiado, amanece tarde y
> anochece tarde con todos los problemas que eso involucra. De todos modos es
> evidente que hay una situacion caotica porque, por ejemplo, Buenos Aires
> tiene una hora y sus vecinas Santa Fe y Entre Rios otra. Lo mismo ocurre con
> Rio Negro, Chubut y Neuquen.

**Este parrafo solo rompe el agrupamiento de `America/Argentina/Cordoba`.** De
las ocho provincias que tzdata mete en esa Zone, cuatro adhirieron al -02 el
20/10/1991 (Santiago del Estero, Chaco, Formosa, Corrientes) y cuatro no
(Cordoba, Santa Fe, Entre Rios, Misiones). No se puede expresar con una sola
Zone.

### Marzo de 1992 — Microsemanario N.º 52, 03/03/1992

http://www.fcen.uba.ar/prensa/micro/1992/ms52.htm

> Desde el 1 de marzo todas las provincias del Pais, exceptuando Mendoza, han
> entrado en la hora de invierno, es decir el Huso -3 (respecto de GMT). La
> Pcia de Mendoza se encuentra en el Huso -4. La medida apunta a racionalizar
> la energia electrica y ahora se halla reglamentada: el tercer domingo de
> noviembre se pasa al huso -2 y el primer domingo de marzo al -3. Casi ninguna
> provincia, salvo Buenos Aires y las patagonicas, aceptan el Huso -2 por los
> trastornos que les ocasiona.

(El "tercer domingo de noviembre" es un error del redactor: el decreto 1074/89
dice octubre.) Lo que importa: **en el invierno de 1992 la unica provincia en
-04 fue Mendoza.**

### Octubre de 1992 — Microsemanario N.º 83, semana del 12 al 18/10/1992

http://www.fcen.uba.ar/prensa/micro/1992/ms83.htm — cita Pagina/12 del 17/10.

> NUEVA HORA OFICIAL ARGENTINA. Nuestro pais ha adelantado oficialmente la hora
> pasando a pertenecer al Huso -2. Sin embargo no todas las provincias han
> aceptado este regimen.
>
> Buenos Aires, Jujuy, Tucuman, Catamarca, Entre Rios, Santa Cruz y Tierra del
> Fuego adhieren automaticamente a esta hora. Salta, La Rioja, Formosa, Chaco,
> Corrientes, Misiones, Santa Fe, Cordoba, La Pampa, San Luis, San Juan,
> Neuquen y Rio Negro no alteraran su horario actual (huso -3). Mendoza
> adelanto su hora pasando al huso -3 (estaba en el -4).
>
> Hasta la fecha todo el pais estaba en el huso -3 excepto Mendoza que por la
> ley provincial 5566/90 se ubica de marzo a octubre en el -4 y de octubre a
> marzo en el -3. Como se puede comprobar ahora el mapa horario del pais es un
> caos, con provincias limitrofes con horas distintas.

Tres cosas de aca:

1. **"Hasta la fecha todo el pais estaba en el huso -3 excepto Mendoza"**: en
   el invierno de 1992 nadie mas estuvo en -04. Segunda confirmacion
   independiente de lo del N.º 52.
2. Las listas de adhesion de 1991 y de 1992 **no coinciden**. Salta adhiere en
   1991 y no en 1992; Tucuman al reves; Entre Rios al reves. Esto refuerza que
   el comportamiento fue provincia por provincia y año por año, que es
   justamente lo que una sola Zone no puede representar.
3. Confirma el contenido de la ley 5566 de Mendoza — "-4 de marzo a octubre,
   -3 de octubre a marzo" — aunque el texto de la ley no se haya conseguido.

## 5. El mensaje a la lista tz

**Verificado el 01/12/2026.** En el indice de noviembre de 2026 de la lista
(https://lists.iana.org/hyperkitty/list/tz@iana.org/2026/11/?count=200) hay
39 hilos y **uno solo es tuyo**: "Argentina 1991-1993: America/Argentina/Cordoba
groups provinces that kept different time", del 10/11/2026, firmado Sebastian
Bruzzese, sin respuestas.

El indice de diciembre de 2026
(https://lists.iana.org/hyperkitty/list/tz@iana.org/2026/12/) tiene un unico
hilo, ajeno.

**El segundo mensaje — el de las lecturas por provincia y el pedido de separar
Santiago del Estero — no entro a la lista.** No esta archivado en noviembre ni
en diciembre. Si se mando, se perdio en el camino (moderacion, suscripcion, o
nunca salio).

## 6. Vias que se probaron y quedaron cerradas

- **argentina.gob.ar/normativa**: el buscador esta caido. Toda consulta, con
  texto o sin el, con año o sin el, devuelve el cartel "Servicio
  momentaneamente no disponible" y debajo el listado por omision de las normas
  mas recientes. No es un problema de JavaScript: es el backend de busqueda.
  Probado el 01/12/2026 con varias combinaciones.
- **InfoLEG, busqueda por texto**: anda, pero **hay que entrecomillar la
  frase**. Sin comillas hace OR de las palabras y "horario de verano" devuelve
  los 72.055 decretos. Con comillas: `"hora oficial"` da 13 decretos,
  `"huso horario"` 6, `"horario de verano"` 2. El formulario es POST a
  `buscarNormas.do`; por GET el parametro `texto` se ignora en silencio, que es
  probablemente lo que paso en el barrido anterior.
- **InfoLEG, cobertura de 1988**: casi nula. El rango de publicacion del
  15/11/1988 al 10/12/1988 devuelve **6 decretos en total**. Por eso el 1749/88
  no esta en InfoLEG; esta en SAIJ y en el BO.
- **Boletin Oficial de Mendoza** (boletinoficial.mendoza.gov.ar): el navegador
  no pudo acceder al dominio.
- **Legislatura de Mendoza**: el sitio esta "en construccion". `/leyes/` y
  `/consulta-de-leyes-provinciales/` dan 404, y la copia de Wayback de esa
  pagina esta vacia. El enlace a la ley 5566 que cita Wikipedia apunta a un PDF
  temporal (`_lib/tmp/sc_pdf_2020...`) que ya no existe ni en Wayback. **El
  texto de la ley 5566 no se consiguio.**
- **www4.hcdn.gob.ar**: el host no resuelve por DNS (ENOTFOUND). Quedo sin leer
  el documento 116-2317 de la Camara de Diputados, que segun los buscadores
  describe que provincias estuvieron en -04 en 1991 y 1992. Vale la pena
  reintentarlo: seria una fuente oficial, aunque secundaria.
- **Boletin Oficial nacional, descarga masiva**: `detalleAviso` trae el PDF
  escaneado embebido en base64 dentro del HTML, asi que se puede bajar con
  `curl` y extraer con `grep -o 'JVBERi0[A-Za-z0-9+/=]*' | base64 -d`. **Pero
  corta a los pocos pedidos**: despues del cuarto devuelve 429 con
  `Retry-After: 600`. Se alcanzo a guardar el del decreto 295/89 en
  `C:\dev\scratch\husos\`. Los otros tres hay que bajarlos de a uno, espaciados.
- **Hemerotecas de diarios provinciales** (Los Andes, La Voz del Interior, El
  Litoral, La Capital, Rio Negro, La Gaceta): no se llegó a probarlas en este
  barrido. Sigue pendiente.

## 7. Lo que falta, ordenado por lo que mas aportaria

1. **Los articulos del decreto 295/89.** El recorte del BO que sirve el sitio
   se corta antes. Hay que ver la pagina siguiente de la edicion del
   07/03/1989, o pedirla.
2. **El decreto de promulgacion de la ley 5841 de Mendoza**, que es el que fija
   cuando Mendoza dejo el -04. Sin el, el final del -04 mendocino queda entre
   abril y octubre de 1992.
3. **El texto de la ley 5566 de Mendoza.** Hoy solo tenemos la ficha de SAIJ y
   la descripcion del Microsemanario.
4. **Boletines oficiales de Santiago del Estero (abril de 1991) y La Rioja
   (mayo de 1991).** Son los dos datos que tzdata afirma y que ninguna fuente
   encontrada sostiene. Si no aparece nada, el planteo a la lista deberia
   decirlo asi: que el comentario del archivo cita a Shanks y que no hay norma.
5. **Los diarios de la semana del 03/03/1991 y del 21/10/1990.** El
   Microsemanario de Exactas no cubre el verano 90-91 (el archivo en linea
   arranca en el N.º 10, del 11/03/1991), que es justo el tramo del -04 de 1991.

## 8. Cotejo contra el southamerica que tenemos (01/12/2026)

Verificado contra `time/build/raw/southamerica`, linea por linea. Resumen de
donde las normas confirman al archivo y donde lo contradicen.

**Confirma, y le da fuente a un dato que hoy no la tiene:**

- `Rule Arg 1989 1993 - Mar Sun>=1` y `Rule Arg 1989 1992 - Oct Sun>=15` son
  textualmente los dos articulos del decreto 1074/89. Y `Sun>=15` da el tercer
  domingo en los cuatro anios: 15/10/1989, 21/10/1990, 20/10/1991 y 18/10/1992.
- **San Luis**: el archivo lo saca del -04 el `1991 Jun 1`. La ley 4891 dice
  "a partir de la hora Cero (0) del dia Primero (1) de Junio de mil novecientos
  noventa y Uno". Clava.
- **Mendoza**: los cuatro instantes del archivo (`1990 Oct 15`, `1991 Mar 1`,
  `1991 Oct 15`, `1992 Mar 1`) son las fechas de la ley 5566 (-04 del 1 de
  marzo al 14 de octubre, -03 del 15 de octubre). El `1992 Oct 18` final es
  compatible con la prensa, pero falta el decreto de promulgacion de la 5841.
- **San Juan**: el `1991 Mar 1` es la fecha de la ley 6108.
- **Catamarca**: el `1991 Mar 3` es el primer domingo de marzo de 1991, que es
  lo que manda la ley 4579.

**Contradice, con norma en la mano:**

- **Catamarca** (`1991 Mar 3` a `1991 Oct 20` en -04): el decreto-ley 4592 la
  devuelve a -03 el domingo 5 de mayo de 1991. Y faltan las tres semanas en -02
  del 20/10/1991 al 10/11/1991 (decretos-leyes 4638 y 4650).
- **Cordoba** (-04 del `1991 Mar 3` al `1991 Oct 20`): la ley 7992 le fija -03
  desde fines de noviembre de 1990 y no hay norma cordobesa posterior.
- **Salta** (igual tramo): la ley 6607 le fija -03 desde noviembre de 1990.
- **Cordoba, verano 91-92**: el archivo la pone en -02 por la regla Arg; el
  Microsemanario del 15/10/1991 la lista entre las que no adhirieron.

**Sin norma que lo sostenga, en ninguna de las dos direcciones:**

- **Santiago del Estero** en abril de 1991, **La Rioja** saliendo del -04
  (tzdata: 07/05/1991; ACS: 18/05/1991) y **Tucuman** en -04 todo 1991.
- **Chubut**, que comparte zona con Catamarca y al que ninguna ley catamarquena
  puede alcanzar.

Dato de forma, por si se cita: el archivo agrupa **Salta con La Pampa, Neuquen
y Rio Negro**, y el Microsemanario de octubre de 1991 pone a Salta entre las
que adhirieron y a La Pampa y Rio Negro entre las que no. Es el mismo problema
de `Cordoba` en otra zona.

Nada de esto cambia `time/correcciones.js`.


## 9. Cotejo contra el atlas de Astrodienst (06/12/2026)

Alois Treindl nos senalo donde publica Astrodienst sus agregados a tzdata:

    https://github.com/JuDescartes/tzhist/blob/main/tzhist_world.txt

La seccion Argentina del archivo (lineas 3915 y siguientes) tiene **todo
comentado menos una zona**: para el resto de Argentina adoptan tzdata tal cual.
Lo unico que agregan de verdad es `Zone America/Argentina/Catamarca2`, con el
encabezado "need extra zones based on research by Alejandra Eusebi (email
11-nov-23)" y, sobre la zona, "from Eusebi Catamarca".

Es decir: **la unica provincia argentina donde Astrodienst se aparta de tzdata
es exactamente la que nos dio los tres errores de una hora.** Y es una fuente
independiente: su camino es el relevamiento de Eusebi, el nuestro son las leyes
provinciales.

La zona, como esta publicada:

    Zone America/Argentina/Catamarca2 -4:23:08 - LMT  1894 Oct 31
                -4:16:48 -    CMT     1920 May
                -4:00    -    -04     1930 Dec
                -4:00    Arg  -04/-03 1969 Oct  5
                -3:00    Arg  -03/-02 1990 Nov  11
                -3:00    -    -03     1991 Mar  3
                -4:00    -    -04     1991 May  5
                -4:00    -    -03     1991 Oct 20
                -3:00    Arg  -03/-02 1999 Oct  3
                ...

### Lo que confirma

- **El corte del 11/11/1990.** Las reglas `Arg` corren hasta esa fecha y recien
  ahi la zona pasa a -03 fijo. O sea: del 21/10 al 11/11/1990 Catamarca estuvo
  en **-02**, no en -03. Es la fecha de vigencia de la ley 4579, que es el
  documento que encontramos nosotros. Dos caminos distintos, la misma fecha.
- **El tramo a -04 del 3/3 al 5/5/1991.** Es el hallazgo que mas importa,
  porque es donde **tzdata tiene razon y nuestra correccion empeora la hora**.
  Que dos lecturas independientes caigan en el mismo 5 de mayo le da peso.
  Confirma ademas, de paso, que el 1991-05-07 del archivo es de La Rioja y San
  Juan y no de Catamarca -- el error que ya habiamos corregido en la seccion 8.

Vale anotarlo sin adornos: Alois describe el material de Eusebi como "full of
faults". Puede ser cierto en general; nosotros no tenemos como juzgar el
conjunto. Pero **en los dos tramos de Catamarca que pudimos documentar con un
texto legal, la lectura de ella es la que coincide con la ley**.

### Lo que NO confirma, y parece un error de ellos

- El renglon `-4:00 - -03 1991 Oct 20` lleva **desfase -4:00 con etiqueta
  `-03`**: del 5/5 al 20/10/1991 el huso y la abreviatura se contradicen entre
  si. Uno de los dos esta mal tipeado.
- Desde el 20/10/1991 la zona vuelve a las reglas `Arg`, asi que **queda en -02
  todo el verano 91-92**. Eso contradice a los decretos-leyes catamarquenos
  4638 y 4650 y a la prensa de la epoca, que ponen la salida del horario de
  verano el 10/11/1991. Es nuestro tercer hallazgo, y en este no nos acompanan.

### Lo que no cambia

Nada de esto mueve una hora en la calculadora. La razon para no corregir
Catamarca sigue siendo la misma y es estructural: la zona tambien cubre Chubut,
al que ninguna ley catamarquena alcanza. Lo que el cotejo agrega es una
**segunda fuente independiente** para dos de los tres avisos que ya estan
puestos, y eso es exactamente lo que faltaba para poder defenderlos.
