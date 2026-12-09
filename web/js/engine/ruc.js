// Asistente de RUC: valida el número con el algoritmo oficial (módulo 11) y deduce lo que el propio número dice.
// No consulta a SUNAT: solo comprueba la estructura del RUC. Función pura, sin red.

const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/** Tipo de contribuyente según los dos primeros dígitos del RUC. */
const TIPOS = {
  10: { id: 'natural', texto: 'Persona natural con negocio' },
  15: { id: 'otro', texto: 'Persona natural no domiciliada u otro sujeto' },
  16: { id: 'otro', texto: 'Persona natural no domiciliada u otro sujeto' },
  17: { id: 'otro', texto: 'Persona natural no domiciliada u otro sujeto' },
  20: { id: 'juridica', texto: 'Persona jurídica (empresa)' },
};

/** Dígito verificador esperado para los 10 primeros dígitos. */
function digitoVerificador(base10) {
  let suma = 0;
  for (let i = 0; i < 10; i++) suma += Number(base10[i]) * PESOS[i];
  const resto = 11 - (suma % 11);
  return resto === 10 ? 0 : resto === 11 ? 1 : resto;
}

/**
 * Valida un RUC y devuelve { ok, motivo, tipo, tipoTexto, ultimoDigito }.
 * `motivo` explica por qué no es válido; si ok es true, trae el resumen.
 */
export function validarRuc(entrada) {
  const ruc = String(entrada ?? '').trim();
  if (!ruc) return { ok: false, vacio: true, motivo: 'Escribe el RUC de 11 dígitos.' };
  if (!/^[0-9]+$/.test(ruc)) return { ok: false, motivo: 'El RUC solo lleva números.' };
  if (ruc.length < 11) return { ok: false, motivo: `Faltan ${11 - ruc.length} dígito(s): el RUC tiene 11.` };
  if (ruc.length > 11) return { ok: false, motivo: 'El RUC tiene exactamente 11 dígitos.' };
  const tipo = TIPOS[Number(ruc.slice(0, 2))];
  if (!tipo) return { ok: false, motivo: 'Los dos primeros dígitos no corresponden a un RUC (deben ser 10, 15, 16, 17 o 20).' };
  if (digitoVerificador(ruc.slice(0, 10)) !== Number(ruc[10])) return { ok: false, motivo: 'El dígito verificador no coincide: revisa que no haya un número equivocado.' };
  return { ok: true, tipo: tipo.id, tipoTexto: tipo.texto, ultimoDigito: Number(ruc[10]) };
}
