package exact.local.lottie

import android.content.Context
import android.widget.ImageView
import com.airbnb.lottie.LottieCompositionFactory
import com.airbnb.lottie.LottieDrawable
import exact.android.ExactModule
import exact.android.ExactModuleContext
import exact.android.ExactNativeEvents
import exact.android.ExactNativeFactory
import exact.android.ExactNativeInstance
import exact.android.ExactTicket
import java.io.FileNotFoundException

fun exactModule(context: ExactModuleContext): ExactModule = object : ExactModule(context) {
    override val views = mapOf(
        "lottie-view" to ExactNativeFactory { module, props, events -> LottieView(module, props, events) },
    )
}

/** An image that says when it can be seen, so that a covered animation costs nothing. */
private class Picture(context: Context, private val seen: (Boolean) -> Unit) : ImageView(context) {
    override fun onVisibilityAggregated(isVisible: Boolean) {
        super.onVisibilityAggregated(isVisible)
        seen(isVisible)
    }
}

/**
 * The `lottie-view` tag. It asks Exact's clock for frames, and only while the animation moves.
 * Lottie's own playAnimation() follows its own clock, so it is never used.
 */
private class LottieView(private val module: ExactModule, props: Map<String, String>, events: ExactNativeEvents) :
    ExactNativeInstance(events) {
    private val drawable = LottieDrawable()
    private var source: String? = null
    private var paused = true
    private var loop = true
    private var speed = 1.0
    private var time = 0.0
    private var visible = false
    private var destroyed = false
    private var ticket: ExactTicket? = null

    override val view = Picture(module.androidContext) { isVisible ->
        visible = isVisible
        follow()
    }.apply {
        scaleType = ImageView.ScaleType.FIT_CENTER
    }

    init {
        setProps(props)
    }

    /** Milliseconds, and 0 until a file has loaded. */
    private val duration get() = drawable.composition?.duration?.toDouble() ?: 0.0
    private val atEnd get() = duration > 0 && time >= duration

    override fun setProps(props: Map<String, String>) {
        loop = props.getValue("loop").toBooleanStrict()
        speed = props.getValue("speed").toDouble()
        val next = props.getValue("source")
        if (next != source) {
            source = next
            load(next)
        }
        val wasPaused = paused
        paused = props.getValue("paused").toBooleanStrict()
        // Play after the end starts again, as on a video.
        if (wasPaused && !paused && atEnd) show(0.0)
        follow()
    }

    override fun destroy() {
        destroyed = true
        ticket?.stop()
        ticket = null
        view.setImageDrawable(null)
        drawable.clearComposition()
    }

    private fun load(source: String) {
        // The image view reads the drawable's size only when it is set.
        view.setImageDrawable(null)
        drawable.clearComposition()
        time = 0.0
        try {
            // The app's `assets` folder is named `app_assets` in the APK.
            val file = module.androidContext.assets.open("app_assets/" + source.removePrefix("assets/"))
            val composition = LottieCompositionFactory.fromJsonInputStreamSync(file, null).value
            if (composition == null || composition.duration <= 0) {
                return report("$source is not a Lottie file that this player can read.")
            }
            drawable.composition = composition
        } catch (_: FileNotFoundException) {
            return report("No file $source. List its folder under assets in app.json.")
        }
        view.setImageDrawable(drawable)
        show(0.0)
    }

    /** Runs after the update that found the problem, so the page is ready to hear it. */
    private fun report(message: String) {
        module.context.after(0.0) { if (!destroyed) events.event("failed", message) }
    }

    private fun follow() {
        if (destroyed || !visible || paused || duration <= 0 || (atEnd && !loop)) {
            ticket?.stop()
            ticket = null
        } else if (ticket == null) {
            ticket = module.context.frames { advance(it.dt) }
        }
    }

    private fun advance(milliseconds: Double) {
        if (speed <= 0 || milliseconds <= 0) return
        val next = time + milliseconds * speed
        if (next < duration) return show(next)
        if (loop) return show(next % duration)
        show(duration)
        follow()
        events.event("finished")
    }

    private fun show(milliseconds: Double) {
        time = milliseconds
        drawable.progress = (milliseconds / duration).toFloat()
    }
}
