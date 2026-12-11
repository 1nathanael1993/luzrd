// lib/h3-safe.ts
// 1. Engañamos a la versión browser de H3 para que no explote al buscar el DOM en React Native
if (typeof global.document === 'undefined') {
  (global as any).document = { createElement: () => ({}), currentScript: null, getElementsByTagName: () => [] };
}
if (typeof global.window === 'undefined') {
  (global as any).window = global;
}

// 2. Ocultamos temporalmente TextDecoder. ¡ESTO NO CORROMPE MEMORIA!
// Emscripten verificará si existe TextDecoder('utf-16le'). Si lo encuentra (como pasa
// en Hermes), lanza un RangeError porque Expo solo soporta utf-8, matando la app entera.
// Al esconderlo, obligamos a Emscripten a usar su propio decodificador JS nativo seguro.
const _originalTextDecoder = global.TextDecoder;
(global as any).TextDecoder = undefined;

// Ahora sí, importa la librería (usaremos require para que no haga hoist sobre los mocks)
const h3 = require('h3-js/dist/browser/h3-js.js');

// 3. Restauramos TextDecoder
if (_originalTextDecoder) {
  (global as any).TextDecoder = _originalTextDecoder;
}

export default h3;
