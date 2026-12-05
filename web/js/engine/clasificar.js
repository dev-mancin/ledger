// Clasificación automática de rentas (1ª a 5ª categoría) a partir de lo que el usuario declara por cada fuente de ingreso.
// Función pura. No puede verificar hechos (subordinación real, habitualidad): cuando el caso es ambiguo lo dice y pide revisión.
// Normas (TUO de la Ley del Impuesto a la Renta): art. 22 (categorías), 23 (1ª), 24 (2ª), 28 (3ª), 33 (4ª), 34 (5ª).

export const ORIGENES = {
  planilla: 'Trabajo en planilla, CAS o con contrato laboral',
  pension: 'Pensión de jubilación o cesantía',
  servicios: 'Servicios que presto por mi cuenta (independiente)',
  negocio: 'Vendo bienes o servicios con mi negocio',
  alquiler_inmueble: 'Alquilo un inmueble (casa, departamento, local, terreno)',
  alquiler_mueble: 'Alquilo un bien mueble (vehículo, maquinaria, equipos)',
  capital: 'Intereses, regalías o dividendos',
  venta_activos: 'Vendo inmuebles o acciones/valores',
};

export const DOCUMENTOS = {
  boleta_pago: 'Boleta de pago / planilla',
  rxh: 'Recibo por honorarios',
  factura: 'Factura o boleta de venta',
  contrato: 'Contrato de alquiler u otro contrato',
  ninguno: 'Ninguno',
};

export const NORMA = {
  1: 'Art. 23 TUO LIR (arrendamiento de predios)',
  2: 'Art. 24 TUO LIR (renta de capital)',
  3: 'Art. 28 TUO LIR (rentas empresariales)',
  4: 'Art. 33 TUO LIR (trabajo independiente)',
  5: 'Art. 34 TUO LIR (trabajo en relación de dependencia)',
};

export const NOMBRE_CATEGORIA = {
  1: '1ª categoría – Alquiler de predios',
  2: '2ª categoría – Capital',
  3: '3ª categoría – Negocio',
  4: '4ª categoría – Trabajo independiente',
  5: '5ª categoría – Trabajo en planilla',
};

/** Preguntas adicionales por origen (solo se muestran las que aplican). Clave = campo de la fuente. */
export const PREGUNTAS = {
  tiene_negocio_propio: '¿Tienes local, empleados a cargo o capital propio invertido en esta actividad, o emites facturas con regularidad?',
  subordinacion: '¿Trabajas con horario fijo, bajo la dirección de un solo cliente y con sus herramientas?',
  es_giro_negocio: '¿Alquilar es parte de la actividad de tu empresa o negocio?',
  habitual: '¿Realizas estas ventas de forma habitual (como actividad frecuente)?',
  retiene_inquilino: '¿Quien te alquila es una empresa que te retiene el impuesto?',
};

export const PREGUNTAS_POR_ORIGEN = {
  servicios: ['tiene_negocio_propio', 'subordinacion'],
  alquiler_inmueble: ['es_giro_negocio', 'retiene_inquilino'],
  alquiler_mueble: ['es_giro_negocio'],
  venta_activos: ['habitual'],
};

const resultado = (categoria, confianza, motivos, extra = {}) => ({
  categoria,
  confianza, // 'alta' | 'media' | 'baja'
  motivos,
  norma: NORMA[categoria],
  revisar_contador: confianza !== 'alta',
  faltan: [],
  ...extra,
});

/**
 * Clasifica una fuente de ingreso.
 * fuente: { origen, documento, tiene_negocio_propio, subordinacion, es_giro_negocio, habitual, retiene_inquilino }  (booleanos null = sin responder)
 * perfil: { tipo_persona }
 */
export function clasificarFuente(fuente, perfil = {}) {
  const f = fuente || {};
  const doc = f.documento || 'ninguno';
  const no = (v) => v === null || v === undefined;

  if (!ORIGENES[f.origen]) throw new Error(`Origen de ingreso desconocido: ${f.origen}`);

  if (perfil.tipo_persona === 'juridica') {
    return resultado(3, 'alta', ['Las personas jurídicas (empresas) tributan siempre rentas empresariales de 3ª categoría.']);
  }

  switch (f.origen) {
    case 'planilla':
    case 'pension': {
      const motivos = [f.origen === 'pension'
        ? 'Las pensiones de jubilación y cesantía se gravan como rentas de 5ª categoría.'
        : 'El trabajo con contrato laboral o CAS es trabajo en relación de dependencia.'];
      if (doc === 'rxh' || doc === 'factura') {
        motivos.push(`Declaras que te pagan con ${DOCUMENTOS[doc].toLowerCase()}, lo que no es propio de la planilla.`);
        return resultado(5, 'baja', motivos);
      }
      return resultado(5, 'alta', motivos);
    }

    case 'negocio': {
      const motivos = ['La venta habitual de bienes o servicios con comprobantes de pago es una actividad empresarial.'];
      if (doc === 'boleta_pago') {
        motivos.push('Un negocio no se documenta con boleta de pago; revisa el origen de este ingreso.');
        return resultado(3, 'baja', motivos);
      }
      return resultado(3, 'alta', motivos);
    }

    case 'servicios': {
      const faltan = [];
      if (no(f.subordinacion)) faltan.push('subordinacion');
      if (no(f.tiene_negocio_propio)) faltan.push('tiene_negocio_propio');
      if (f.subordinacion === true) {
        return resultado(5, 'media', [
          'Describes subordinación (horario, dirección y herramientas del cliente). Con esas características SUNAT puede tratar la relación como laboral (5ª).',
          'Si hoy emites recibos por honorarios, hay riesgo de reclasificación: valida el caso con un contador.',
        ]);
      }
      if (f.tiene_negocio_propio === true || doc === 'factura') {
        return resultado(3, 'media', [
          doc === 'factura' && f.tiene_negocio_propio !== true
            ? 'Emites facturas por tus servicios: se considera actividad empresarial (3ª).'
            : 'Tienes local, empleados o capital invertido: la actividad se considera empresarial (3ª) y no solo trabajo independiente.',
          'Podrías acogerte a un régimen (NRUS, RER, RMT o RG): revisa la comparación de regímenes.',
        ], { faltan });
      }
      if (doc === 'rxh' || doc === 'ninguno') {
        const completo = faltan.length === 0;
        return resultado(4, completo && doc === 'rxh' ? 'alta' : 'media', [
          'Prestas servicios por tu cuenta, sin subordinación ni estructura empresarial: trabajo independiente (4ª).',
          ...(doc === 'ninguno' ? ['Sin recibo por honorarios no estás formalizando estos ingresos: emite recibos por honorarios (requiere RUC).'] : []),
        ], { faltan });
      }
      return resultado(4, 'baja', ['Servicios independientes con un documento poco usual; confirma con un contador.'], { faltan });
    }

    case 'alquiler_inmueble': {
      const faltan = no(f.es_giro_negocio) ? ['es_giro_negocio'] : [];
      if (f.es_giro_negocio === true) {
        return resultado(3, 'media', ['Alquilar es parte de tu actividad empresarial: la renta se declara como empresarial (3ª) y no como 1ª.']);
      }
      return resultado(1, faltan.length ? 'media' : 'alta', [
        'El alquiler o cesión de predios, cuando no es el giro de un negocio, es renta de 1ª categoría.',
        ...(f.retiene_inquilino === true ? ['Si quien te alquila es empresa y te retiene el impuesto, la retención cuenta como pago.'] : []),
      ], { faltan });
    }

    case 'alquiler_mueble': {
      const faltan = no(f.es_giro_negocio) ? ['es_giro_negocio'] : [];
      if (f.es_giro_negocio === true) {
        return resultado(3, 'media', ['El alquiler de bienes muebles es parte de tu actividad empresarial (3ª).']);
      }
      return resultado(2, faltan.length ? 'media' : 'alta', ['El alquiler de bienes muebles, fuera de un negocio, es renta de capital (2ª).'], { faltan });
    }

    case 'capital':
      return resultado(2, 'alta', ['Intereses, regalías y dividendos son rentas de capital (2ª).']);

    case 'venta_activos': {
      const faltan = no(f.habitual) ? ['habitual'] : [];
      if (f.habitual === true) {
        return resultado(3, 'media', ['La enajenación habitual de bienes se considera actividad empresarial (3ª).']);
      }
      return resultado(2, faltan.length ? 'media' : 'alta', ['La venta ocasional de inmuebles o valores genera ganancia de capital (2ª).'], { faltan });
    }

    default:
      throw new Error('Origen no soportado');
  }
}

/** Clasifica todas las fuentes y devuelve las categorías presentes ('1'..'5', ordenadas, sin repetir). */
export function derivarRentas(fuentes, perfil = {}) {
  const clasificadas = (fuentes || []).map((f) => ({ fuente: f, clase: clasificarFuente(f, perfil) }));
  const rentas = [...new Set(clasificadas.map((x) => String(x.clase.categoria)))].sort();
  return { rentas, clasificadas, hayRevision: clasificadas.some((x) => x.clase.revisar_contador) };
}

/** Preguntas del origen que aún no se respondieron. */
export function preguntasPendientes(fuente) {
  return (PREGUNTAS_POR_ORIGEN[fuente.origen] || []).filter((k) => fuente[k] === null || fuente[k] === undefined);
}
