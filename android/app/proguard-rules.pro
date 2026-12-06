# El puente con la web se invoca por reflexión desde JavaScript.
-keepclassmembers class pe.ledger.app.MainActivity$Puente {
    @android.webkit.JavascriptInterface <methods>;
}
