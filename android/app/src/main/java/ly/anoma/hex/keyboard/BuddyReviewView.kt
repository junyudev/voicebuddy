package ly.anoma.hex.keyboard

import android.content.Context
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import ly.anoma.hex.R
import ly.anoma.hex.useInter
import ly.anoma.hex.voicebuddy.BuddyChange
import kotlin.math.roundToInt

/** A rule Buddy proposes, in the keys' place: what it says now, what it would say, and the person's answer. */
internal class BuddyReviewView(context: Context) : LinearLayout(context) {
    private fun dp(n: Int) = (resources.displayMetrics.density * n).roundToInt()
    private val title = line(16f, 600, R.color.ink)
    private val before = line(14f, 450, R.color.quiet)
    private val after = line(16f, 500, R.color.ink)
    private val save = button(R.color.ink, R.color.page)
    private val dismiss = button(R.color.modifier, R.color.ink).apply { setText(R.string.vb_not_now) }

    init {
        orientation = VERTICAL
        setPadding(dp(16), dp(8), dp(16), dp(12))
        val body = LinearLayout(context).apply {
            orientation = VERTICAL
            listOf(title, before, after).forEach { addView(it, LayoutParams(-1, -2).apply { bottomMargin = dp(8) }) }
        }
        addView(ScrollView(context).apply { addView(body) }, LayoutParams(-1, 0, 1f))
        addView(LinearLayout(context).apply {
            addView(dismiss, LayoutParams(0, dp(48), 1f).apply { marginEnd = dp(8) })
            addView(save, LayoutParams(0, dp(48), 1f))
        }, LayoutParams(-1, -2))
        accessibilityPaneTitle = context.getString(R.string.vb_buddy_rules)
    }

    fun show(change: BuddyChange, saved: () -> Unit, dismissed: () -> Unit) {
        val old = change.previous
        title.setText(when {
            change.replacement == null -> R.string.vb_review_forget
            old != null -> R.string.vb_review_change
            else -> R.string.vb_review_new
        })
        // Beside its replacement the old rule is struck through; a rule to forget is the subject itself.
        before.text = if (change.replacement != null) old else null
        before.visibility = if (before.text.isNullOrEmpty()) View.GONE else View.VISIBLE
        before.paint.isStrikeThruText = true
        after.text = change.replacement ?: old
        save.setText(if (change.replacement == null) R.string.vb_forget else R.string.vb_save_rule)
        save.setOnClickListener { saved() }
        dismiss.setOnClickListener { dismissed() }
    }

    private fun line(size: Float, weight: Int, color: Int) = TextView(context).apply {
        useInter(weight); setTextSize(TypedValue.COMPLEX_UNIT_DIP, size); setTextColor(context.getColor(color))
    }
    private fun button(fill: Int, ink: Int) = line(15f, 600, ink).apply {
        gravity = Gravity.CENTER; isFocusable = true
        background = GradientDrawable().apply { setColor(context.getColor(fill)); cornerRadius = dp(12).toFloat() }
    }
}
