package pe.ledger.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Avisos de vencimiento en el teléfono. La web calcula las fechas (según el RUC y el cronograma) y las entrega
 * como una lista; aquí se programan como alarmas y se muestran como notificaciones, incluso con la app cerrada.
 * No usa servidores ni cuentas externas, y reemplaza siempre la lista anterior.
 */
public final class Avisos {
    static final String CANAL = "vencimientos";
    private static final String PREFS = "avisos";
    private static final String CLAVE = "lista";
    private static final int MAX = 60;

    private Avisos() { }

    static void crearCanal(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel canal = new NotificationChannel(CANAL, "Vencimientos", NotificationManager.IMPORTANCE_HIGH);
        canal.setDescription("Avisos cuando se acerca una declaración o un pago");
        nm.createNotificationChannel(canal);
    }

    /** Guarda la lista y programa las alarmas futuras. json: [{id, t (milisegundos), titulo, texto}]. */
    static void programar(Context c, String json) {
        cancelar(c);
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray lista = new JSONArray(json);
            JSONArray guardada = new JSONArray();
            long ahora = System.currentTimeMillis();
            for (int i = 0; i < lista.length() && guardada.length() < MAX; i++) {
                JSONObject o = lista.getJSONObject(i);
                long t = o.getLong("t");
                if (t <= ahora) continue;
                guardada.put(o);
                poner(c, o.getString("id").hashCode(), t, o.optString("titulo", "Ledger"), o.optString("texto", ""));
            }
            sp.edit().putString(CLAVE, guardada.toString()).apply();
        } catch (Exception e) {
            sp.edit().remove(CLAVE).apply();
        }
    }

    /** Vuelve a programar lo guardado (tras reiniciar el teléfono). */
    static void reprogramar(Context c) {
        String json = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(CLAVE, null);
        if (json != null) programar(c, json);
    }

    static void cancelar(Context c) {
        String json = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(CLAVE, null);
        if (json == null) return;
        try {
            JSONArray lista = new JSONArray(json);
            AlarmManager am = c.getSystemService(AlarmManager.class);
            for (int i = 0; i < lista.length(); i++) am.cancel(intencion(c, lista.getJSONObject(i).getString("id").hashCode(), "", ""));
        } catch (Exception ignorada) { /* lista dañada: se reemplaza */ }
    }

    private static PendingIntent intencion(Context c, int codigo, String titulo, String texto) {
        Intent i = new Intent(c, Receptor.class).putExtra("titulo", titulo).putExtra("texto", texto).putExtra("codigo", codigo);
        return PendingIntent.getBroadcast(c, codigo, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void poner(Context c, int codigo, long t, String titulo, String texto) {
        // Alarma "inexacta": sin permiso especial y con margen de unos minutos, suficiente para un aviso diario.
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, intencion(c, codigo, titulo, texto));
    }

    /** Muestra la notificación cuando llega la hora. */
    public static final class Receptor extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            crearCanal(c);
            Intent abrir = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(c, 0, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            String texto = i.getStringExtra("texto");
            NotificationCompat.Builder b = new NotificationCompat.Builder(c, CANAL)
                    .setSmallIcon(R.drawable.ic_marca_mono)
                    .setContentTitle(i.getStringExtra("titulo"))
                    .setContentText(texto)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setAutoCancel(true)
                    .setContentIntent(pi);
            try {
                c.getSystemService(NotificationManager.class).notify(i.getIntExtra("codigo", 0), b.build());
            } catch (SecurityException sinPermiso) { /* el usuario no concedió el permiso */ }
        }
    }

    /** Reprograma las alarmas al encender el teléfono. */
    public static final class Arranque extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())) reprogramar(c);
        }
    }
}
