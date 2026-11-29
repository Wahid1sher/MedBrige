package app.medbrige

import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.ai
import com.google.firebase.ai.ondevice.DownloadStatus
import com.google.firebase.ai.ondevice.FirebaseAIOnDevice
import com.google.firebase.ai.ondevice.OnDeviceModelStatus
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.generationConfig
import org.json.JSONObject

/** Same default cloud model as the web app. */
private const val CLOUD_MODEL = "gemini-3.5-flash-lite"

/**
 * Firebase AI Logic hybrid inference for the web app's prompts: Gemini Nano on the phone
 * through AICore, cloud Gemini as the fallback the person approved in the web UI.
 */
@OptIn(PublicPreviewAPI::class)
object NativeAi {
    private val models = mutableMapOf<InferenceMode, GenerativeModel>()

    private fun model(mode: InferenceMode) = models.getOrPut(mode) {
        Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel(
            modelName = CLOUD_MODEL,
            generationConfig = generationConfig {
                temperature = 0f
                responseMimeType = "application/json"
            },
            // The web app splits long documents and falls back to one medicine at a time.
            onDeviceConfig = OnDeviceConfig(mode = mode, maxOutputTokens = 1024),
        )
    }

    /** Makes Gemini Nano ready, downloading it if needed. Throws when this phone can't run it. */
    suspend fun prepare(progress: (Double) -> Unit) {
        when (FirebaseAIOnDevice.checkStatus()) {
            OnDeviceModelStatus.AVAILABLE -> return
            OnDeviceModelStatus.UNAVAILABLE -> error("Gemini Nano is not available on this phone.")
            else -> FirebaseAIOnDevice.download().collect { s ->
                when (s) {
                    is DownloadStatus.DownloadStarted -> progress(0.0)
                    is DownloadStatus.DownloadInProgress ->
                        progress(if (s.totalBytesDownloaded > 0) 0.5 else 0.0) // total size is not always known
                    is DownloadStatus.DownloadCompleted -> progress(1.0)
                    else -> error("Gemini Nano download failed. Try again on Wi-Fi.")
                }
            }
        }
    }

    /** Returns the web app's ModelReply JSON: {"text": ..., "source": "on-device" | "cloud"}. */
    suspend fun generate(prompt: String, mode: String): String {
        val sdkMode = when (mode) {
            "ONLY_ON_DEVICE" -> InferenceMode.ONLY_ON_DEVICE
            "PREFER_IN_CLOUD" -> InferenceMode.PREFER_IN_CLOUD
            else -> InferenceMode.PREFER_ON_DEVICE
        }
        val response = model(sdkMode).generateContent(prompt)
        val source = if (response.inferenceSource == InferenceSource.IN_CLOUD) "cloud" else "on-device"
        // Never let the SDK hand back a cloud answer when the person chose on-device only.
        check(!(source == "cloud" && sdkMode == InferenceMode.ONLY_ON_DEVICE)) { "Unexpected cloud result." }
        return JSONObject().put("text", response.text ?: "").put("source", source).toString()
    }
}
