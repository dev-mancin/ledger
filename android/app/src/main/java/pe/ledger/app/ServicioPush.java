package pe.ledger.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

import androidx.core.app.NotificationCompat;

import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * Anuncios del administrador como notificación push (Firebase Cloud Messaging).
 * Todos los dispositivos se suscriben al tema "anuncios"; el servidor envía mensajes solo con datos
 * (titulo, mensaje) y esta clase los muestra, con la app abierta o cerrada.
 */
public class ServicioPush extends FirebaseMessagingService {
    static final String CANAL = "anuncios";
    static final String TEMA = "anuncios";

    /** Suscribe este dispositivo a los anuncios. Si Firebase no está configurado en la compilación, no hace nada. */
    static void suscribir(Context c) {
        try {
            crearCanal(c);
            FirebaseMessaging.getInstance().subscribeToTopic(TEMA);
        } catch (RuntimeException sinFirebase) { /* falta google-services.json: sin push */ }
    }

    static void crearCanal(Context c) {
        NotificationChannel canal = new NotificationChannel(CANAL, "Anuncios de Ledger", NotificationManager.IMPORTANCE_DEFAULT);
        canal.setDescription("Avisos que publica el equipo de Ledger");
        c.getSystemService(NotificationManager.class).createNotificationChannel(canal);
    }

    @Override
    public void onMessageReceived(RemoteMessage mensaje) {
        Map<String, String> d = mensaje.getData();
        String titulo = d.get("titulo");
        String texto = d.get("mensaje");
        if (titulo == null && mensaje.getNotification() != null) {
            titulo = mensaje.getNotification().getTitle();
            texto = mensaje.getNotification().getBody();
        }
        if (titulo == null) return;
        crearCanal(this);
        Intent abrir = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 1, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CANAL)
                .setSmallIcon(R.drawable.ic_marca_mono)
                .setContentTitle(titulo)
                .setContentText(texto)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
                .setAutoCancel(true)
                .setContentIntent(pi);
        try {
            getSystemService(NotificationManager.class).notify((int) (System.currentTimeMillis() & 0x7fffffff), b.build());
        } catch (SecurityException sinPermiso) { /* el usuario no concedió el permiso */ }
    }
}
