package app.medbrige

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.print.PrintManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.appcheck.appCheck
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory
import kotlinx.coroutines.Job
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap

private const val ORIGIN = "https://appassets.androidplatform.net"

/** The MedBrige web app, unchanged, in a native shell with native Firebase AI Logic. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private val scope = MainScope()
    private val jobs = ConcurrentHashMap<String, Job>()
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingPermission: PermissionRequest? = null
    private var pendingSave: Pair<String, String>? = null // bridge call id, file text

    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        fileCallback = null
    }
    private val cameraPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        pendingPermission?.let { if (ok) it.grant(it.resources) else it.deny() }
        pendingPermission = null
    }
    private val saveDocument = registerForActivityResult(ActivityResultContracts.CreateDocument("*/*")) { uri ->
        val (id, text) = pendingSave ?: return@registerForActivityResult
        pendingSave = null
        if (uri == null) return@registerForActivityResult settle(id, false, "Not saved.")
        contentResolver.openOutputStream(uri)?.use { it.write(text.toByteArray()) }
        settle(id, true, "saved")
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        initFirebase()
        enableEdgeToEdge()
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/") { path -> asset(path) }
            .build()
        web = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#2459E0"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            addJavascriptInterface(Bridge(), "MedBrigeAndroid")
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(r.url)

                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                    if (r.url.toString().startsWith(ORIGIN)) return false
                    // Links such as the cited study open in the phone's browser, never inside the app.
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, r.url)) }
                    return true
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    v: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams,
                ): Boolean {
                    fileCallback?.onReceiveValue(null)
                    fileCallback = callback
                    return runCatching { pickFiles.launch(params.createIntent()) }.isSuccess.also {
                        if (!it) fileCallback = null
                    }
                }

                override fun onPermissionRequest(request: PermissionRequest) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE !in request.resources) return request.deny()
                    if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) ==
                        PackageManager.PERMISSION_GRANTED
                    ) return request.grant(request.resources)
                    pendingPermission = request
                    cameraPermission.launch(Manifest.permission.CAMERA)
                }
            }
        }
        val root = FrameLayout(this).apply {
            // Matches the web page: blue sky behind the status bar, pale sky behind the gesture bar.
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(Color.parseColor("#2459E0"), Color.parseColor("#DCE9FF")),
            )
            addView(web)
        }
        WindowCompat.getInsetsController(window, root).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = true
        }
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(root)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (web.canGoBack()) web.goBack() else finish()
            }
        })
        if (savedInstanceState == null) web.loadUrl("$ORIGIN/index.html") else web.restoreState(savedInstanceState)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }

    private fun initFirebase() {
        if (FirebaseApp.getApps(this).isEmpty()) {
            // Without google-services.json, use the project IDs plus FIREBASE_API_KEY from
            // local.properties (never committed). On-device AI needs no key; cloud fallback does.
            FirebaseApp.initializeApp(
                this,
                FirebaseOptions.Builder()
                    .setProjectId("fieldbrief-558d9")
                    .setApplicationId("1:84656432180:web:c1fa8bc1300bf254b09661")
                    .setApiKey(BuildConfig.FIREBASE_API_KEY.ifEmpty { "not-set" })
                    .build(),
            )
        }
        // shortcut: debug App Check provider (accepted for the hackathon); use Play Integrity for a store release.
        // One fixed token (APPCHECK_DEBUG_TOKEN in local.properties) means every install works once that
        // token is registered in the console, instead of a random token per phone. Pre-seed the store
        // the debug provider reads; it only generates a random token when this entry is empty.
        if (BuildConfig.APPCHECK_DEBUG_TOKEN.isNotEmpty()) {
            getSharedPreferences(
                "com.google.firebase.appcheck.debug.store.${FirebaseApp.getInstance().persistenceKey}",
                MODE_PRIVATE,
            ).edit().putString("com.google.firebase.appcheck.debug.DEBUG_SECRET", BuildConfig.APPCHECK_DEBUG_TOKEN).commit()
        }
        Firebase.appCheck.installAppCheckProviderFactory(DebugAppCheckProviderFactory.getInstance())
    }

    /** Serves the bundled web build (assets/www) at https://appassets.androidplatform.net/. */
    private fun asset(path: String): WebResourceResponse? {
        val file = path.ifEmpty { "index.html" }
        val mime = when (file.substringAfterLast('.', "")) {
            "html" -> "text/html"
            "js", "mjs" -> "text/javascript"
            "css" -> "text/css"
            "json", "webmanifest" -> "application/json"
            "wasm" -> "application/wasm"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            else -> "application/octet-stream"
        }
        // The Android build unpacks *.gz assets and drops the extension (eng.traineddata.gz ->
        // eng.traineddata). Tesseract accepts both, so serve the unpacked file.
        val stream = runCatching { assets.open("www/$file") }.getOrNull()
            ?: runCatching { assets.open("www/${file.removeSuffix(".gz")}") }.getOrNull()
            ?: return null
        return WebResourceResponse(mime, null, stream)
    }

    private fun settle(id: String, ok: Boolean, payload: String) = runOnUiThread {
        web.evaluateJavascript(
            "window.__medbrigeNative&&window.__medbrigeNative.settle(${JSONObject.quote(id)},$ok,${JSONObject.quote(payload)})",
            null,
        )
    }

    private fun progress(id: String, fraction: Double) = runOnUiThread {
        web.evaluateJavascript("window.__medbrigeNative&&window.__medbrigeNative.progress(${JSONObject.quote(id)},$fraction)", null)
    }

    /** Called by src/services/nativeBridge.ts. Runs on a WebView thread, so work hops to the main scope. */
    inner class Bridge {
        @JavascriptInterface
        fun call(id: String, method: String, argsJson: String) {
            val args = runCatching { JSONObject(argsJson) }.getOrDefault(JSONObject())
            jobs[id] = scope.launch {
                try {
                    when (method) {
                        "prepare" -> { NativeAi.prepare { progress(id, it) }; settle(id, true, "ready") }
                        "generate" -> settle(id, true, NativeAi.generate(args.getString("prompt"), args.optString("mode")))
                        "saveFile" -> {
                            pendingSave = id to args.getString("text")
                            saveDocument.launch(args.optString("name", "medbrige.txt"))
                        }
                        "print" -> {
                            val pm = getSystemService(PRINT_SERVICE) as PrintManager
                            pm.print("MedBrige GP summary", web.createPrintDocumentAdapter("MedBrige GP summary"), null)
                            settle(id, true, "printing")
                        }
                        else -> settle(id, false, "Unknown method $method")
                    }
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    settle(id, false, e.message ?: e.javaClass.simpleName)
                } finally {
                    jobs.remove(id)
                }
            }
        }

        @JavascriptInterface
        fun cancel(id: String) {
            jobs.remove(id)?.cancel()
        }
    }
}
