package pe.ledger.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.RenderEffect;
import android.graphics.Shader;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Ledger para Android: lleva la web completa dentro de la app (archivos empaquetados en assets, funcionan sin conexión
 * en modo local) y añade lo nativo: pantalla de carga con desenfoque, barras del sistema que siguen el tema,
 * descarga de archivos a «Descargas», selector de archivos para importar Excel/CSV y botón atrás.
 */
public class MainActivity extends AppCompatActivity {
    // Origen virtual (https) desde el que se sirven los archivos empaquetados: así la web corre igual que en el servidor.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String INICIO = "https://" + HOST + "/assets/web/index.html";
    private static final String CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; "
            + "connect-src 'self' blob: https://*.supabase.co; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "text/javascript"); MIME.put("mjs", "text/javascript"); MIME.put("css", "text/css");
        MIME.put("json", "application/json"); MIME.put("svg", "image/svg+xml"); MIME.put("png", "image/png"); MIME.put("ico", "image/x-icon");
        MIME.put("woff2", "font/woff2"); MIME.put("woff", "font/woff"); MIME.put("txt", "text/plain"); MIME.put("xml", "application/xml");
        MIME.put("webmanifest", "application/manifest+json");
    }

    private WebView web;
    private FrameLayout raiz;
    private FrameLayout contenido;
    private View carga;
    private ValueCallback<Uri[]> selectorArchivos;
    private WindowInsetsControllerCompat controlBarras;
    private boolean cargaVisible = true;

    private final androidx.activity.result.ActivityResultLauncher<Intent> selector = registerForActivityResult(
            new androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult(), r -> {
                if (selectorArchivos == null) return;
                selectorArchivos.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.getResultCode(), r.getData()));
                selectorArchivos = null;
            });

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        controlBarras = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());

        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(getColor(R.color.marca));
        // La web va en un contenedor con margen igual a las barras del sistema: así su cabecera nunca queda bajo la barra de estado.
        contenido = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        contenido.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        raiz.addView(contenido, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // Pantalla de carga con la marca; al terminar se desvanece con un desenfoque (Android 12+).
        FrameLayout velo = new FrameLayout(this);
        velo.setBackgroundColor(getColor(R.color.marca));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.ic_marca);
        int lado = (int) (getResources().getDisplayMetrics().density * 160);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(lado, lado, Gravity.CENTER);
        velo.addView(logo, lp);
        raiz.addView(velo, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        carga = velo;
        setContentView(raiz);

        ViewCompat.setOnApplyWindowInsetsListener(raiz, (v, insets) -> {
            Insets b = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets t = insets.getInsets(WindowInsetsCompat.Type.ime());
            contenido.setPadding(b.left, b.top, b.right, Math.max(b.bottom, t.bottom));
            return WindowInsetsCompat.CONSUMED;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " LedgerAndroid/" + BuildVersion.NOMBRE);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        boolean depurable = (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(depurable);
        web.addJavascriptInterface(new Puente(), "LedgerNativo");
        ServicioPush.suscribir(this);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { android.Manifest.permission.POST_NOTIFICATIONS }, 7);
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                return servirAsset(u.getPath());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                String esq = u.getScheme();
                if ("https".equals(esq) || "mailto".equals(esq)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignorada) { /* sin app que lo abra */ }
                }
                return true; // nunca se navega fuera de la app dentro del WebView
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                v.evaluateJavascript(SCRIPT_PUENTE, null);
                ocultarCarga();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (selectorArchivos != null) selectorArchivos.onReceiveValue(null);
                selectorArchivos = cb;
                try { selector.launch(p.createIntent()); }
                catch (Exception e) { selectorArchivos = null; return false; }
                return true;
            }
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (web.canGoBack()) web.goBack();
                else { setEnabled(false); getOnBackPressedDispatcher().onBackPressed(); }
            }
        });

        if (estado == null) web.loadUrl(INICIO); else web.restoreState(estado);
        // Si la página tarda, la pantalla de carga no se queda para siempre.
        raiz.postDelayed(this::ocultarCarga, 6000);
    }

    @Override
    protected void onSaveInstanceState(Bundle salida) {
        super.onSaveInstanceState(salida);
        web.saveState(salida);
    }

    @Override
    protected void onDestroy() {
        if (web != null) { contenido.removeView(web); web.destroy(); }
        super.onDestroy();
    }

    private void ocultarCarga() {
        if (!cargaVisible) return;
        cargaVisible = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            android.animation.ValueAnimator a = android.animation.ValueAnimator.ofFloat(0f, 24f);
            a.setDuration(380);
            a.addUpdateListener(an -> {
                float r = (float) an.getAnimatedValue();
                if (r > 0.5f) carga.setRenderEffect(RenderEffect.createBlurEffect(r, r, Shader.TileMode.CLAMP));
                carga.setAlpha(1f - an.getAnimatedFraction());
            });
            a.addListener(new android.animation.AnimatorListenerAdapter() {
                @Override public void onAnimationEnd(android.animation.Animator an) { raiz.removeView(carga); }
            });
            a.start();
        } else {
            carga.animate().alpha(0f).setDuration(300).withEndAction(() -> raiz.removeView(carga)).start();
        }
    }

    private WebResourceResponse servirAsset(String ruta) {
        if (ruta == null || !ruta.startsWith("/assets/") || ruta.contains("..")) return respuesta404();
        String rel = ruta.substring("/assets/".length());
        if (rel.endsWith("/")) rel += "index.html";
        try {
            InputStream in = getAssets().open(rel);
            String ext = rel.contains(".") ? rel.substring(rel.lastIndexOf('.') + 1).toLowerCase() : "";
            String tipo = MIME.getOrDefault(ext, "application/octet-stream");
            WebResourceResponse r = new WebResourceResponse(tipo, "utf-8", in);
            Map<String, String> cab = new HashMap<>();
            cab.put("Content-Security-Policy", CSP);
            cab.put("X-Content-Type-Options", "nosniff");
            cab.put("Referrer-Policy", "no-referrer");
            r.setResponseHeaders(cab);
            return r;
        } catch (IOException e) {
            return respuesta404();
        }
    }

    /** Convierte «#rgb», «#rrggbb» o «rgb(r, g, b)» (lo que entrega la web) en un color; si no se entiende, usa el de reserva. */
    private static int leerColor(String texto, int reserva) {
        if (texto == null) return reserva;
        String t = texto.trim();
        try {
            if (t.matches("#[0-9a-fA-F]{3}")) t = "#" + t.charAt(1) + t.charAt(1) + t.charAt(2) + t.charAt(2) + t.charAt(3) + t.charAt(3);
            if (t.matches("#[0-9a-fA-F]{6}")) return Color.parseColor(t);
            Matcher m = Pattern.compile("rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?").matcher(t);
            if (m.find() && (m.group(4) == null || Float.parseFloat(m.group(4)) > 0.5f)) return Color.rgb(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(3)));
        } catch (RuntimeException ignorada) { /* color no válido */ }
        return reserva;
    }

    private WebResourceResponse respuesta404() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "No encontrado", new HashMap<>(), new java.io.ByteArrayInputStream(new byte[0]));
    }

    /**
     * Se inyecta en cada página: (1) avisa a la app del tema para colorear las barras del sistema y
     * (2) redirige las descargas de archivos generados en la web (blob:) al puente nativo.
     */
    private static final String SCRIPT_PUENTE = "(function(){if(window.__ledgerPuente)return;window.__ledgerPuente=1;"
            + "function t(){try{LedgerNativo.tema(document.documentElement.dataset.tema==='oscuro',getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())}catch(e){}}"
            + "t();new MutationObserver(t).observe(document.documentElement,{attributes:true,attributeFilter:['data-tema','class']});"
            + "var o=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){var a=this;"
            + "if(a.download&&a.href.indexOf('blob:')===0){fetch(a.href).then(function(r){return r.blob()}).then(function(b){var f=new FileReader();"
            + "f.onloadend=function(){LedgerNativo.guardar(a.download,b.type||'application/octet-stream',String(f.result).split(',')[1]||'')};f.readAsDataURL(b)});return}"
            + "o.call(a)}})();";

    /** Funciones nativas que la web puede pedir. Solo se carga contenido propio empaquetado, así que el puente no queda expuesto a terceros. */
    public class Puente {
        @JavascriptInterface
        public void tema(boolean oscuro, String fondo) {
            runOnUiThread(() -> {
                int c = oscuro ? getColor(R.color.fondo_oscuro) : getColor(R.color.fondo_claro);
                c = leerColor(fondo, c);
                raiz.setBackgroundColor(c);
                controlBarras.setAppearanceLightStatusBars(!oscuro);
                controlBarras.setAppearanceLightNavigationBars(!oscuro);
            });
        }

        /** La web entrega la lista de avisos [{id, t, titulo, texto}]; se piden los permisos si faltan y se programan. */
        @JavascriptInterface
        public void programarAvisos(String json) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[] { android.Manifest.permission.POST_NOTIFICATIONS }, 7);
                }
                Avisos.crearCanal(MainActivity.this);
                Avisos.programar(MainActivity.this, json);
            });
        }

        @JavascriptInterface
        public void guardar(String nombre, String tipo, String base64) {
            String limpio = nombre == null ? "ledger" : nombre.replaceAll("[\\\\/:*?\"<>|]", "_");
            if (limpio.length() > 100) limpio = limpio.substring(limpio.length() - 100);
            final String archivo = limpio;
            try {
                byte[] datos = Base64.decode(base64, Base64.DEFAULT);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, archivo);
                v.put(MediaStore.Downloads.MIME_TYPE, tipo == null || tipo.isEmpty() ? "application/octet-stream" : tipo);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri destino = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (destino == null) throw new IOException("sin destino");
                try (OutputStream out = getContentResolver().openOutputStream(destino)) { out.write(datos); }
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Guardado en Descargas: " + archivo, Toast.LENGTH_LONG).show());
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "No se pudo guardar el archivo", Toast.LENGTH_LONG).show());
            }
        }
    }

    /** Versión mostrada al sitio (se ve en el agente de usuario). */
    static final class BuildVersion { static final String NOMBRE = "3.3"; private BuildVersion() { } }
}
