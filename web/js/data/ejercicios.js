// Reglas y cronogramas por ejercicio (año). Si el año pedido aún no tiene archivos oficiales cargados,
// se usan los del último año anterior MARCADOS como provisionales: la interfaz lo avisa y no deben usarse para declarar.

/** Año base a usar para un ejercicio: el mayor disponible que no supere el pedido; si no hay, el menor. */
export function anioBase(disponibles, anio) {
  const lista = [...disponibles].sort((a, b) => a - b);
  if (!lista.length) throw new Error('No hay ejercicios con reglas cargadas');
  const previos = lista.filter((x) => x <= anio);
  return previos.length ? previos[previos.length - 1] : lista[0];
}

/** Marca un objeto de reglas o cronograma como provisional (sin mutar el original). */
export function marcarProvisional(obj, anioPedido, anioBaseUsado) {
  return { ...obj, provisional: true, anio_solicitado: anioPedido, anio_base: anioBaseUsado };
}

/** Años que ofrece el selector: del primer ejercicio cargado hasta el año siguiente al actual. */
export function aniosSelector(disponibles, hoy = new Date()) {
  const min = Math.min(...disponibles);
  const max = Math.max(hoy.getFullYear() + 1, ...disponibles);
  const out = [];
  for (let a = min; a <= max; a++) out.push(a);
  return out;
}

export const MENSAJE_PROVISIONAL = (r) =>
  `Las reglas oficiales de ${r.anio_solicitado} aún no están cargadas: se muestran las de ${r.anio_base} solo como referencia. No las uses para declarar.`;

/**
 * Crea el cargador con caché. `leerJson(ruta)` devuelve el JSON o null si no existe.
 * Devuelve { reglas(anio), cronograma(anio) }.
 */
export function crearCargador(leerJson, disponibles) {
  const cache = new Map();
  const cargar = async (tipo, anio) => {
    const clave = `${tipo}-${anio}`;
    if (cache.has(clave)) return cache.get(clave);
    const ruta = (a) => `js/data/${tipo}-${a}.json`;
    let r = disponibles.includes(anio) ? await leerJson(ruta(anio)) : null;
    if (!r) {
      // Busca hacia atrás el último año que sí tenga este archivo (puede haber reglas del año pero aún no su cronograma).
      const previos = [...disponibles].filter((a) => a < anio).sort((a, b) => b - a);
      const posteriores = [...disponibles].filter((a) => a > anio).sort((a, b) => a - b);
      const candidatos = [...previos, ...posteriores];
      for (const base of candidatos) {
        const b = await leerJson(ruta(base));
        if (b) { r = marcarProvisional(b, anio, base); break; }
      }
      if (!r) throw new Error(`No hay ${tipo} cargados`);
    }
    cache.set(clave, r);
    return r;
  };
  // El cronograma de registros no se inventa: si no hay archivo del año, devuelve null.
  const registros = async (a) => (disponibles.includes(a) ? leerJson(`js/data/cronograma-registros-${a}.json`) : null);
  return { reglas: (a) => cargar('reglas', a), cronograma: (a) => cargar('cronograma', a), cronogramaRegistros: registros };
}
