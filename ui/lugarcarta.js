// El lugar de la revolucion solar y de la carta relocalizada, pegado a
// cada carta. Aca esta la parte sin DOM ni localStorage, que es la que se
// puede probar: app.js pone y saca el objeto del dispositivo.
//
// Antes era una variable sola, asi que elegir Barcelona para la
// revolucion de una persona y abrir despues la carta de otra calculaba la
// revolucion de esa otra en Barcelona. No se guarda con la carta ni va a
// la nube: no es un dato del nacimiento sino como se la esta mirando.

// La identidad de una carta: la misma que mira mismaCarta() en
// miscartas.js (nombre, momento y coordenadas). Sin fecha o sin lugar no
// hay carta todavia, y entonces no hay nada a lo que pegar un lugar.
export const claveDeCarta = (d) => (d?.fecha && d.lugar
    && Number.isFinite(d.lugar.lat) && Number.isFinite(d.lugar.lon)
    ? [d.nombre || '', d.fecha, d.hora, d.lugar.lat.toFixed(4), d.lugar.lon.toFixed(4)].join('|')
    : null);

// `cual`: 'rs' el lugar donde pasa el cumpleanios, 'rl' el de la carta
// relocalizada. Son dos cosas distintas y se guardan por separado.
export const lugarDe = (todos, clave, cual) => (clave && todos?.[clave]?.[cual]) || null;

// Devuelve el mapa nuevo, sin tocar el que recibe. La carta que se acaba
// de tocar queda ULTIMA: asi el recorte por `tope` se lleva las cartas
// que nadie mira desde hace mas tiempo, y no la de ahora.
export function conLugar(todos, clave, cual, lugar, tope = 80) {
    if (!clave) return todos || {};
    const previo = { ...(todos || {}) };
    const dela = { ...previo[clave], [cual]: lugar || null };
    delete previo[clave];
    const salida = { ...previo };
    if (dela.rs || dela.rl) salida[clave] = dela;
    return Object.fromEntries(Object.entries(salida).slice(-tope));
}
