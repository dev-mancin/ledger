# El puente con la web se invoca por reflexión desde JavaScript.
-keepclassmembers class pe.ledger.app.MainActivity$Puente {
    @android.webkit.JavascriptInterface <methods>;
}

# Firebase Messaging se ubica por el manifiesto.
-keep class pe.ledger.app.ServicioPush { *; }
