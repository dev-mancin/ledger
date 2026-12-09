// Foto de perfil: se reduce en el navegador a una miniatura cuadrada y se guarda como data URL.
// No se sube el archivo original: solo ~3 KB de miniatura, así la foto nunca expone EXIF ni ubicación.

export const LADO_FOTO = 96;
export const MAX_ENTRADA = 8 * 1024 * 1024;
export const MAX_SALIDA = 4500; // caracteres del data URL (viaja dentro de los datos de la cuenta)
const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

/** ¿Es un data URL de imagen que podemos mostrar con seguridad? */
export function fotoValida(v) {
  return typeof v === 'string' && v.length <= MAX_SALIDA + 100 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
}

// Se lee como data URL (la política de seguridad solo permite img-src data:, no blob:).
function cargarImagen(archivo) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(new Error('No se pudo leer la imagen. Prueba con otra foto.'));
    lector.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo leer la imagen. Prueba con otra foto.'));
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}

/** Recorta al centro, reduce a 96×96 y comprime hasta que quepa. Devuelve un data URL JPEG. */
export async function reducirFoto(archivo) {
  if (!archivo || !TIPOS.includes(archivo.type)) throw new Error('Usa una imagen JPG, PNG o WebP.');
  if (archivo.size > MAX_ENTRADA) throw new Error('La imagen pesa más de 8 MB. Elige una más liviana.');
  const img = await cargarImagen(archivo);
  const lado = Math.min(img.naturalWidth, img.naturalHeight);
  if (!lado) throw new Error('La imagen está vacía.');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LADO_FOTO;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, LADO_FOTO, LADO_FOTO);
  c.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, LADO_FOTO, LADO_FOTO);
  for (const q of [0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) {
    const d = canvas.toDataURL('image/jpeg', q);
    if (d.length <= MAX_SALIDA) return d;
  }
  throw new Error('No se pudo reducir la foto lo suficiente. Prueba con otra.');
}
