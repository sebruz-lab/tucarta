// Lo importa el service worker (workbox.importScripts en vite.config.js).
//
// Por que existe: hasta la auditoria del 28/11/2026 la regla de
// runtimeCaching cacheaba TODO firestore.googleapis.com, y por ahi pasan las
// cartas guardadas de cada persona. O sea que los datos de nacimiento que la
// app se cuida de no mandar al servidor quedaban 30 dias en el Cache Storage
// del navegador, afuera del localStorage que limpia el boton "borrar" y sin
// vaciarse al cerrar sesion.
//
// La regla ya quedo acotada a tucarta_config, pero eso no borra lo que ya
// esta guardado: un caché con nombre propio sobrevive a que su regla cambie.
// Esto lo borra una vez, cuando el service worker nuevo se activa. El caché
// se vuelve a crear vacio y solo con la config.
//
// Se puede sacar cuando haya pasado bastante tiempo como para dar por
// vencido cualquier caché viejo; mientras tanto borrar un caché que ya no
// existe no cuesta nada.
self.addEventListener('activate', (evento) => {
    evento.waitUntil(
        (async () => {
            try {
                const nombres = await caches.keys();
                // 'firestore' es el nombre que tenia la regla vieja. Workbox
                // le pone el prefijo del scope, asi que se busca por
                // coincidencia y no por igualdad.
                await Promise.all(
                    nombres
                        .filter((n) => n.includes('firestore'))
                        .map((n) => caches.delete(n))
                );
            } catch (_) {
                // Si el navegador no deja tocar el Cache Storage, no hay nada
                // que hacer y no vale romper la activacion por esto.
            }
        })()
    );
});
