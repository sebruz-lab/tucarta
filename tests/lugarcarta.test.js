import { describe, it, expect } from 'vitest';
import { claveDeCarta, lugarDe, conLugar } from '../ui/lugarcarta.js';

const CBA = { nombre: 'Córdoba', lat: -31.4135, lon: -64.18105, zona: 'America/Argentina/Cordoba' };
const BCN = { nombre: 'Barcelona', lat: 41.3888, lon: 2.159, zona: 'Europe/Madrid' };
const ana = { nombre: 'Ana', fecha: '1984-03-01', hora: '13:15', lugar: { lat: -34.65, lon: -58.62 } };
const beto = { nombre: 'Beto', fecha: '1990-07-09', hora: '06:00', lugar: { lat: -31.41, lon: -64.18 } };

describe('el lugar pegado a cada carta', () => {
    it('la clave distingue personas y momentos, y no existe sin lugar', () => {
        expect(claveDeCarta(ana)).not.toBe(claveDeCarta(beto));
        expect(claveDeCarta({ ...ana, hora: '13:16' })).not.toBe(claveDeCarta(ana));
        // El mismo nacimiento da la misma clave aunque cambie el huso
        // corregido o el tipo: eso no mueve de quién es la carta.
        expect(claveDeCarta({ ...ana, correccion: { base: -10800, verano: 0 } })).toBe(claveDeCarta(ana));
        expect(claveDeCarta({ fecha: '1984-03-01', hora: '13:15' })).toBe(null);
        expect(claveDeCarta(null)).toBe(null);
    });

    // Es lo que se vino a arreglar: el lugar de una carta no se le aplica
    // a la que se abra después.
    it('el lugar de una carta no se lo lleva otra', () => {
        const todos = conLugar({}, claveDeCarta(ana), 'rs', BCN);
        expect(lugarDe(todos, claveDeCarta(ana), 'rs')).toEqual(BCN);
        expect(lugarDe(todos, claveDeCarta(beto), 'rs')).toBe(null);
    });

    it('la revolución y la relocalizada son dos lugares distintos', () => {
        let todos = conLugar({}, claveDeCarta(ana), 'rs', BCN);
        todos = conLugar(todos, claveDeCarta(ana), 'rl', CBA);
        expect(lugarDe(todos, claveDeCarta(ana), 'rs')).toEqual(BCN);
        expect(lugarDe(todos, claveDeCarta(ana), 'rl')).toEqual(CBA);
    });

    it('cambiarlo lo reemplaza, y soltarlo borra la entrada', () => {
        let todos = conLugar({}, claveDeCarta(ana), 'rs', BCN);
        todos = conLugar(todos, claveDeCarta(ana), 'rs', CBA);
        expect(lugarDe(todos, claveDeCarta(ana), 'rs')).toEqual(CBA);
        todos = conLugar(todos, claveDeCarta(ana), 'rs', null);
        expect(Object.keys(todos)).toEqual([]);
    });

    it('no toca el mapa que recibe', () => {
        const antes = conLugar({}, claveDeCarta(ana), 'rs', BCN);
        const copia = JSON.parse(JSON.stringify(antes));
        conLugar(antes, claveDeCarta(beto), 'rs', CBA);
        expect(antes).toEqual(copia);
    });

    // El recorte se lleva las cartas que nadie mira, nunca la de ahora.
    it('con el tope lleno, la carta que se acaba de tocar queda', () => {
        let todos = {};
        for (let k = 0; k < 5; k++) {
            todos = conLugar(todos, claveDeCarta({ ...ana, nombre: 'P' + k }), 'rs', BCN, 3);
        }
        expect(Object.keys(todos)).toHaveLength(3);
        expect(lugarDe(todos, claveDeCarta({ ...ana, nombre: 'P4' }), 'rs')).toEqual(BCN);
        expect(lugarDe(todos, claveDeCarta({ ...ana, nombre: 'P0' }), 'rs')).toBe(null);
        // Volver a tocar una vieja la rescata del recorte.
        todos = conLugar(todos, claveDeCarta({ ...ana, nombre: 'P2' }), 'rs', CBA, 3);
        todos = conLugar(todos, claveDeCarta({ ...ana, nombre: 'P9' }), 'rs', BCN, 3);
        expect(lugarDe(todos, claveDeCarta({ ...ana, nombre: 'P2' }), 'rs')).toEqual(CBA);
    });

    it('sin clave no se guarda nada, y no tira', () => {
        expect(conLugar({}, null, 'rs', BCN)).toEqual({});
        expect(lugarDe(undefined, null, 'rs')).toBe(null);
    });
});
