package com.pitchcontrol.app

import android.app.Activity
import android.app.Dialog
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.Path
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.InsetDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.wear.input.WearableButtons
import java.time.Instant
import java.util.Locale

private const val BG = 0xFF111B15.toInt()
private const val CARD = 0xFF1B2A20.toInt()
private const val BUTTON = 0xFF26372B.toInt()
private const val GREEN = 0xFF81C997.toInt()
private const val TEXT = 0xFFF0F4ED.toInt()
private const val MUTED = 0xFFA2B1A5.toInt()
private const val WARNING = 0xFF49371F.toInt()

class WatchActivity : Activity() {
  private val queue by lazy { WatchEventQueue(this) }
  private val contextPreferences by lazy {
    getSharedPreferences(WatchEventQueue.storeName, MODE_PRIVATE)
  }
  private val handler = Handler(Looper.getMainLooper())
  private val contextPreferenceListener =
    android.content.SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
      if (key == WatchEventQueue.contextPreferenceKey) {
        handler.post { refreshContext() }
      }
    }
  private val mappedButtonActions = listOf(
    "none" to "No action",
    "match-picker" to "Choose match",
    "clock" to "Start / stop clock",
    "event:goal" to "Start goal",
    "event:shot" to "Start shot",
    "event:save" to "Start save",
    "event:tackle" to "Start tackle",
    "foul" to "Start foul / violation",
    "interception" to "Start interception",
    "key-pass" to "Start key pass",
    "substitution" to "Substitute players",
  )
  private lateinit var scroll: ScrollView
  private lateinit var root: LinearLayout
  private lateinit var teamNameView: TextView
  private lateinit var opponentNameView: TextView
  private lateinit var scoreView: TextView
  private lateinit var clockView: TextView
  private lateinit var periodView: TextView
  private lateinit var clockStateView: TextView
  private lateinit var matchPickerButton: TextView
  private lateinit var pendingView: TextView
  private lateinit var buttonMappingsButton: TextView
  private lateinit var clockButton: TextView
  private lateinit var substitutionButton: TextView
  private lateinit var roundUsScoreView: TextView
  private lateinit var roundThemScoreView: TextView
  private lateinit var roundUsScoreLabelView: TextView
  private lateinit var roundThemScoreLabelView: TextView
  private lateinit var roundFaceFrame: FrameLayout
  private lateinit var roundScoreboardRow: LinearLayout
  private lateinit var roundScoreSeparatorView: TextView
  private lateinit var roundCenterScoreColumn: LinearLayout
  private lateinit var roundClockControl: LinearLayout
  private lateinit var roundClockIconView: TextView
  private lateinit var roundActionColumnsRow: FrameLayout
  private lateinit var roundUsActionColumn: LinearLayout
  private lateinit var roundThemActionColumn: LinearLayout
  private lateinit var roundUsActionLabelView: TextView
  private lateinit var roundThemActionLabelView: TextView
  private var roundFaceActive = false
  private var roundUsOnLeft: Boolean? = null
  private val eventButtons = mutableListOf<TextView>()
  private var matchContext: WatchContext? = null
  private var renderedLayout: WatchLayout = DEFAULT_WATCH_LAYOUT
  private var roundScreenInsets = false
  private var practiceScreenActive = false
  private val availableStemCodes: List<Int> by lazy {
    listOf(KeyEvent.KEYCODE_STEM_1, KeyEvent.KEYCODE_STEM_2).filter { keyCode ->
      runCatching { WearableButtons.getButtonInfo(this, keyCode) != null }.getOrDefault(false)
    }
  }

  private val refreshRunnable = object : Runnable {
    override fun run() {
      refreshCachedClock()
      handler.postDelayed(this, nextClockRefreshDelayMillis())
    }
  }
  private val retryPendingRunnable = object : Runnable {
    override fun run() {
      queue.retryPendingEvents()
      handler.postDelayed(this, 15_000L)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    buildUi()
    refreshContext()
  }

  override fun onResume() {
    super.onResume()
    contextPreferences.registerOnSharedPreferenceChangeListener(contextPreferenceListener)
    handler.removeCallbacks(refreshRunnable)
    handler.removeCallbacks(retryPendingRunnable)
    refreshContext()
    handler.post(refreshRunnable)
    handler.post(retryPendingRunnable)
  }

  override fun onPause() {
    handler.removeCallbacks(refreshRunnable)
    handler.removeCallbacks(retryPendingRunnable)
    contextPreferences.unregisterOnSharedPreferenceChangeListener(contextPreferenceListener)
    super.onPause()
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (event?.repeatCount == 0 && keyCode in availableStemCodes) {
      val action = queue.getButtonAction(keyCode)
      if (!action.isNullOrBlank()) {
        performMappedAction(action)
        return true
      }
    }
    return super.onKeyDown(keyCode, event)
  }

  private fun buildUi() {
    scroll = ScrollView(this).apply {
      isFillViewport = true
      clipToPadding = false
      clipChildren = false
      setPadding(dp(4), dp(6), dp(4), dp(12))
      setBackgroundColor(BG)
    }
    root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      clipChildren = false
      setPadding(dp(34), dp(10), dp(34), dp(16))
      setBackgroundColor(BG)
    }
    scroll.setOnApplyWindowInsetsListener { _, insets ->
      roundScreenInsets = insets.isRound
      applyContentInsets()
      insets
    }
    scroll.addView(root)
    setContentView(scroll)

    renderLayout(DEFAULT_WATCH_LAYOUT)
  }

  private fun renderLayout(layout: WatchLayout) {
    renderedLayout = layout
    eventButtons.clear()
    root.removeAllViews()
    roundFaceActive = layout.screenMode == "round"
    applyContentInsets()
    if (roundFaceActive) {
      renderRoundFace(layout)
      return
    }

    val sections = mapOf(
      "match" to matchSection(),
      "scoreboard" to scoreboardSection(),
      "clock" to clockSection(),
      "match-controls" to matchControlsSection(layout),
      "us-actions" to eventSection("US", "us", includeHeading = true),
      "them-actions" to eventSection("THEM", "them"),
      "quick-actions" to quickActionsSection(),
      "sync-status" to syncStatusSection(),
      "button-mapping" to buttonMappingSection(),
    )

    var visibleSections = 0
    layout.sectionOrder.forEach { sectionId ->
      if (sectionId in layout.hiddenSections) return@forEach
      val section = sections[sectionId] ?: return@forEach
      if (visibleSections > 0) root.addView(space(5))
      root.addView(section, matchParentWrap())
      visibleSections += 1
    }
  }

  private fun applyContentInsets() {
    val sideInset = when {
      roundFaceActive -> 0
      roundScreenInsets -> dp(34)
      else -> dp(18)
    }
    val topInset = if (roundFaceActive) 2 else 10
    val bottomInset = if (roundFaceActive) 4 else 16
    val horizontalScrollInset = if (roundFaceActive) 0 else dp(4)
    scroll.setPadding(
      horizontalScrollInset,
      dp(if (roundFaceActive) 0 else 6),
      horizontalScrollInset,
      dp(if (roundFaceActive) 0 else 12),
    )
    root.setPadding(sideInset, dp(topInset), sideInset, dp(bottomInset))
  }

  private fun renderRoundFace(layout: WatchLayout) {
    root.clipChildren = false
    root.clipToPadding = false
    scroll.clipChildren = false
    scroll.clipToPadding = false
    roundFaceFrame = FrameLayout(this)
    roundFaceFrame.clipChildren = false
    roundFaceFrame.clipToPadding = false
    root.addView(
      roundFaceFrame,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(roundFaceDiameterDp()),
      ),
    )

    substitutionButton = roundActionButton("Sub", WatchButtonStyle("rounded", "compact")) {
      beginSubstitution()
    }.apply {
      textSize = 14f
      contentDescription = "Substitute players"
    }
    roundFaceFrame.addView(
      substitutionButton,
      roundFrameParams(
        38,
        31,
        roundFaceDiameterDp() * -2 / 100,
        dp(roundFaceDiameterDp() * 15 / 100),
      ),
    )

    roundScoreboardRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
    }
    roundUsScoreView = label("—", 18, TEXT, true, Gravity.CENTER)
    roundThemScoreView = label("—", 18, TEXT, true, Gravity.CENTER)
    roundScoreSeparatorView = label(":", 14, MUTED, true, Gravity.CENTER)
    roundCenterScoreColumn = sectionColumn().apply {
      setPadding(dp(4), dp(4), dp(4), dp(4))
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(CARD)
        setStroke(dp(1), 0x5581C997)
      }
      elevation = dp(3).toFloat()
      roundClockControl = LinearLayout(this@WatchActivity).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        isClickable = true
        isFocusable = true
        contentDescription = "Start match clock"
        setOnClickListener {
          if (isEnabled) toggleClock()
        }
      }
      roundClockIconView = label("■", 8, TEXT, true, Gravity.CENTER).apply {
        alpha = 0.38f
      }
      roundClockControl.addView(
        roundClockIconView,
        LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(8)),
      )
      clockView = label("00:00", 24, GREEN, true, Gravity.CENTER)
      roundClockControl.addView(clockView, matchParentWrap())
      addView(roundClockControl, matchParentWrap())
      periodView = label("SELECT MATCH", 7, MUTED, true, Gravity.CENTER).apply {
        setSingleLine(true)
        ellipsize = android.text.TextUtils.TruncateAt.END
      }
      addView(periodView)
      addView(roundScoreboardRow, LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(24),
      ))
    }
    roundUsScoreLabelView = label("US", 8, MUTED, true, Gravity.CENTER)
    roundThemScoreLabelView = label("THEM", 8, MUTED, true, Gravity.CENTER)

    roundUsActionColumn = sectionColumn().apply {
    roundUsActionLabelView = label("US ▾", 9, GREEN, true, Gravity.CENTER).apply {
      textSize = 11f
      setSingleLine(true)
      ellipsize = android.text.TextUtils.TruncateAt.END
      isClickable = true
      isFocusable = true
      contentDescription = "Choose match"
      setOnClickListener { showMatchPicker() }
    }
      addView(
        roundUsActionLabelView,
        LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          dp(roundFaceDiameterDp() * 8 / 100),
        ),
      )
      val kinds = layout.actionOrder["us"].orEmpty()
      kinds.forEachIndexed { index, kind ->
        addView(eventButton(
          kind.replaceFirstChar { it.uppercase(Locale.ROOT) },
          "us",
          kind,
          compactFace = true,
        ) { beginEvent("us", kind) }.apply {
          minHeight = 0
          gravity = Gravity.CENTER
        }, LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          dp(roundFaceDiameterDp() * 14 / 100),
        ))
        if (index < kinds.lastIndex) addView(View(this@WatchActivity), LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          dp(roundFaceDiameterDp() * 1 / 100),
        ))
      }
    }
    roundThemActionColumn = sectionColumn().apply {
    roundThemActionLabelView = label("THEM ▾", 9, GREEN, true, Gravity.CENTER).apply {
      textSize = 11f
      setSingleLine(true)
      ellipsize = android.text.TextUtils.TruncateAt.END
      isClickable = true
      isFocusable = true
      contentDescription = "Choose match"
      setOnClickListener { showMatchPicker() }
    }
      addView(
        roundThemActionLabelView,
        LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          dp(roundFaceDiameterDp() * 8 / 100),
        ),
      )
      val kinds = layout.actionOrder["them"].orEmpty()
      kinds.forEachIndexed { index, kind ->
        addView(eventButton(
          kind.replaceFirstChar { it.uppercase(Locale.ROOT) },
          "them",
          kind,
          compactFace = true,
        ) { beginEvent("them", kind) }.apply {
          minHeight = 0
          gravity = Gravity.CENTER
        }, LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          dp(roundFaceDiameterDp() * 14 / 100),
        ))
        if (index < kinds.lastIndex) addView(View(this@WatchActivity), LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          dp(roundFaceDiameterDp() * 1 / 100),
        ))
      }
    }

    roundActionColumnsRow = FrameLayout(this).apply {
      clipChildren = false
      clipToPadding = false
    }
    roundFaceFrame.addView(
      roundActionColumnsRow,
      FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT),
    )
    roundFaceFrame.addView(
      roundQuickActionsSection(),
      FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        dp(roundFaceDiameterDp()),
      ),
    )

    pendingView = label("", 6, MUTED, false, Gravity.CENTER)
    if ("sync-status" !in layout.hiddenSections) {
      roundCenterScoreColumn.addView(pendingView)
    }
    updateRoundSideOrder(matchContext, matchContext?.match)
  }

  private fun updateRoundSideOrder(context: WatchContext?, match: WatchMatch?) {
    val usOnLeft = context?.ourScoreSide == "left"
    if (roundUsOnLeft == usOnLeft &&
      roundScoreboardRow.childCount == 3 &&
      roundActionColumnsRow.childCount == 3
    ) return

    roundUsOnLeft = usOnLeft
    roundActionColumnsRow.removeAllViews()
    roundScoreboardRow.removeAllViews()
    val leftActionColumn = if (usOnLeft) roundUsActionColumn else roundThemActionColumn
    val rightActionColumn = if (usOnLeft) roundThemActionColumn else roundUsActionColumn
    val leftScoreView = if (usOnLeft) roundUsScoreView else roundThemScoreView
    val rightScoreView = if (usOnLeft) roundThemScoreView else roundUsScoreView
    alignRoundActionColumn(leftActionColumn, alignToStart = false)
    alignRoundActionColumn(rightActionColumn, alignToStart = true)
    roundScoreboardRow.addView(leftScoreView, LinearLayout.LayoutParams(0, dp(24), 1f))
    roundScoreboardRow.addView(roundScoreSeparatorView, LinearLayout.LayoutParams(dp(16), dp(24)))
    roundScoreboardRow.addView(rightScoreView, LinearLayout.LayoutParams(0, dp(24), 1f))

    val contentWidth = roundContentWidthPx()
    val sideColumnWidth = (contentWidth * 0.55f).toInt()
    roundActionColumnsRow.addView(
      leftActionColumn,
      FrameLayout.LayoutParams(sideColumnWidth, FrameLayout.LayoutParams.WRAP_CONTENT).apply {
        leftMargin = contentWidth * -7 / 100
        topMargin = dp(roundFaceDiameterDp() * 14 / 100)
      },
    )
    roundActionColumnsRow.addView(
      rightActionColumn,
      FrameLayout.LayoutParams(sideColumnWidth, FrameLayout.LayoutParams.WRAP_CONTENT).apply {
        leftMargin = contentWidth * 52 / 100
        topMargin = dp(roundFaceDiameterDp() * 14 / 100)
      },
    )
    roundActionColumnsRow.addView(
      roundCenterScoreColumn,
      roundFrameParams(
        52,
        24,
        roundFaceDiameterDp() * 24 / 100,
        dp(roundFaceDiameterDp() * 52 / 100),
      ),
    )
  }

  private fun alignRoundActionColumn(column: LinearLayout, alignToStart: Boolean) {
    for (index in 1 until column.childCount) {
      val child = column.getChildAt(index)
      if (child is TextView && child.tag is String) {
        // Keep labels inside the exposed crescent; the center scoreboard covers
        // the inner half of each action button on a round screen.
        child.gravity = if (alignToStart) {
          Gravity.CENTER_VERTICAL or Gravity.LEFT
        } else {
          Gravity.CENTER_VERTICAL or Gravity.RIGHT
        }
        val actionId = child.tag as? String
        val isShotOrSave = actionId?.endsWith("_shot") == true ||
          actionId?.endsWith("_save") == true
        val actionStyle = actionId?.let(renderedLayout::styleFor) ?: WatchButtonStyle()
        // The clock circle covers the inner part of these buttons. Shift Shot
        // and Save labels outward so they center in the exposed button area.
        val innerEdgeInset = (
          roundContentWidthPx() * if (isShotOrSave) 0.30f else 0.24f
        ).toInt()
        if (alignToStart) {
          child.setPadding(innerEdgeInset, 0, dp(2), 0)
        } else {
          child.setPadding(dp(2), 0, innerEdgeInset, 0)
        }
        child.textSize = roundActionTextSize(actionStyle)
      }
    }
  }

  private fun roundActionTextSize(style: WatchButtonStyle): Float =
    when (style.size) {
      "compact" -> 9f
      "large" -> 11f
      else -> 10f
    }

  private fun roundFaceDiameterDp(): Int {
    val density = resources.displayMetrics.density
    val widthDp = resources.displayMetrics.widthPixels / density
    val heightDp = resources.displayMetrics.heightPixels / density
    return (minOf(widthDp, heightDp) - 16f).toInt().coerceAtLeast(160)
  }

  private fun roundContentWidthPx(): Int =
    resources.displayMetrics.widthPixels.coerceAtLeast(dp(160))

  private fun roundFrameParams(
    widthPercent: Int,
    leftPercent: Int,
    topDp: Int,
    heightPx: Int,
  ): FrameLayout.LayoutParams {
    val contentWidth = roundContentWidthPx()
    return FrameLayout.LayoutParams(
      (contentWidth * widthPercent / 100f).toInt(),
      heightPx,
    ).apply {
      leftMargin = (contentWidth * leftPercent / 100f).toInt()
      topMargin = dp(topDp)
    }
  }

  private fun labelForSide(side: String, context: WatchContext?, match: WatchMatch?): String {
    val mode = context?.scoreboardLabelMode ?: "home-away"
    val isUs = side == "us"
    return when (mode) {
      "us-them" -> if (isUs) "US" else "THEM"
      "abbreviation" -> {
        val abbreviation = if (isUs) context?.teamAbbreviation else match?.opponentAbbreviation
        abbreviation?.uppercase(Locale.ROOT)?.takeIf { Regex("^[A-Z0-9]{3,4}$").matches(it) }
          ?: if (isUs) "US" else "THEM"
      }
      else -> {
        val usIsHome = match?.teamSide != "away"
        val thisSideIsHome = if (isUs) usIsHome else !usIsHome
        if (thisSideIsHome) "HOME" else "AWAY"
      }
    }
  }

  private fun sectionColumn(): LinearLayout =
    LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
    }

  private fun matchSection(): LinearLayout = sectionColumn().apply {
    addView(label("PITCH CONTROL", 11, GREEN, true, Gravity.CENTER))
    addView(space(5))
    addView(label("MATCH", 17, TEXT, true, Gravity.CENTER))
    addView(space(4))
    matchPickerButton = actionButton(
      "Choose a match",
      renderedLayout.styleFor("match_picker"),
    ) { showMatchPicker() }
    addView(matchPickerButton, matchParentWrap())
  }

  private fun scoreboardSection(): LinearLayout = sectionColumn().apply {
    teamNameView = label("Our Team", 12, MUTED, true, Gravity.CENTER)
    addView(teamNameView)
    scoreView = label("— : —", 31, TEXT, true, Gravity.CENTER)
    addView(scoreView)
    opponentNameView = label("Opponent", 12, MUTED, true, Gravity.CENTER)
    addView(opponentNameView)
  }

  private fun clockSection(): LinearLayout = sectionColumn().apply {
    clockView = label("00:00", 25, GREEN, true, Gravity.CENTER)
    addView(clockView)
    periodView = label("Select a match on your phone", 11, MUTED, false, Gravity.CENTER)
    addView(periodView)
    addView(space(5))
    clockStateView = label("", 11, TEXT, true, Gravity.CENTER).apply {
      setPadding(dp(8), dp(6), dp(8), dp(6))
    }
    addView(clockStateView, matchParentWrap())
    addView(space(5))
  }

  private fun matchControlsSection(layout: WatchLayout): LinearLayout {
    val row = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
    }
    substitutionButton = actionButton("↔ Sub", WatchButtonStyle("pill", "compact")) {
      beginSubstitution()
    }
    clockButton = actionButton("■ Stop", layout.styleFor("clock_toggle")) { toggleClock() }
    row.addView(substitutionButton, LinearLayout.LayoutParams(0, dp(38), 1f).apply {
      marginEnd = dp(4)
    })
    row.addView(clockButton, LinearLayout.LayoutParams(0, dp(38), 1f).apply {
      marginStart = dp(4)
    })
    return row
  }

  private fun quickActionsSection(compactFace: Boolean = false): LinearLayout {
    val row = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
    }
    listOf(
      "KEY PASS" to "good-pass",
      "FOUL" to "foul",
      "INT." to "interception",
    ).forEachIndexed { index, (title, kind) ->
      val style = WatchButtonStyle("pill", "compact")
      val button = if (compactFace) {
        roundActionButton(title, style) { beginQuickAction(kind) }
      } else {
        actionButton(title, style) { beginQuickAction(kind) }
      }
      button.tag = "quick_$kind"
      eventButtons.add(button)
      row.addView(button, LinearLayout.LayoutParams(0, dp(if (compactFace) 28 else 34), 1f).apply {
        if (index > 0) marginStart = dp(3)
        if (index < 2) marginEnd = dp(3)
      })
    }
    return row
  }

  private fun roundQuickActionsSection(): FrameLayout {
    val footer = FrameLayout(this).apply {
      clipChildren = false
      clipToPadding = false
    }
    val quickButtonStyle = WatchButtonStyle("rounded", "compact")
    val contentWidth = roundContentWidthPx()
    val faceHeight = dp(roundFaceDiameterDp())

    fun addButton(
      title: String,
      kind: String,
      leftPercent: Int,
      widthPercent: Int,
      heightPercent: Int,
      labelGravity: Int,
      horizontalInset: Int,
      labelTopPercent: Int,
    ) {
      val buttonWidth = contentWidth * widthPercent / 100
      val buttonHeight = faceHeight * heightPercent / 100
      val button = roundActionButton(title, quickButtonStyle) {
        beginQuickAction(kind)
      }.apply {
        textSize = 10.5f
        minHeight = 0
        gravity = labelGravity
        val horizontalGravity = labelGravity and Gravity.HORIZONTAL_GRAVITY_MASK
        setPadding(
          if (horizontalGravity == Gravity.LEFT) horizontalInset else 0,
          faceHeight * labelTopPercent / 100,
          if (horizontalGravity == Gravity.RIGHT) horizontalInset else 0,
          0,
        )
        tag = "quick_$kind"
      }
      eventButtons.add(button)
      footer.addView(
        button,
        FrameLayout.LayoutParams(buttonWidth, buttonHeight).apply {
          leftMargin = contentWidth * leftPercent / 100
          topMargin = faceHeight * 82 / 100
        },
      )
    }

    addButton(
      "Pass", "good-pass", -9, 44, 31,
      Gravity.TOP or Gravity.RIGHT, contentWidth * 44 / 100 * 20 / 100, 3,
    )
    addButton(
      "Foul", "foul", 39, 22, 21,
      Gravity.TOP or Gravity.CENTER_HORIZONTAL, 0, 7,
    )
    addButton(
      "Int", "interception", 65, 44, 31,
      Gravity.TOP or Gravity.LEFT, contentWidth * 44 / 100 * 20 / 100, 3,
    )
    return footer
  }

  private fun eventSection(
    title: String,
    side: String,
    includeHeading: Boolean = false,
  ): LinearLayout = sectionColumn().apply {
    if (includeHeading) {
      addView(label("QUICK EVENTS", 12, GREEN, true, Gravity.START))
      addView(space(3))
    }
    addView(label(title, 11, MUTED, true, Gravity.START))
    addView(space(2))
    val kinds = renderedLayout.actionOrder[side].orEmpty()
    kinds.chunked(2).forEach { rowKinds ->
      val row = LinearLayout(this@WatchActivity).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER
      }
      rowKinds.forEachIndexed { index, kind ->
        val button = eventButton(kind.replaceFirstChar { it.uppercase(Locale.ROOT) }, side, kind) {
          if (kind == "card") beginCard(side) else beginEvent(side, kind)
        }
        val params = if (rowKinds.size == 1) {
          LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
          )
        } else {
          LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            if (index == 0) marginEnd = dp(3) else marginStart = dp(3)
          }
        }
        row.addView(button, params)
      }
      addView(row, matchParentWrap())
      addView(space(2))
    }
  }

  private fun syncStatusSection(): LinearLayout = sectionColumn().apply {
    pendingView = label("Watch events are saved locally", 10, MUTED, false, Gravity.CENTER)
    addView(pendingView, matchParentWrap())
  }

  private fun buttonMappingSection(): LinearLayout = sectionColumn().apply {
    buttonMappingsButton = actionButton(
      "Map watch buttons",
      renderedLayout.styleFor("button_mapping"),
    ) { showButtonMappings() }
    addView(buttonMappingsButton, matchParentWrap())
  }

  private fun refreshContext() {
    queue.retryPendingEvents()
    val nextContext = queue.readContext()
    matchContext = nextContext
    val selectedPractice = queue.getSelectedPracticeId()?.let { practiceId ->
      nextContext?.practice?.firstOrNull { it.id == practiceId }
    }
    if (selectedPractice != null) {
      practiceScreenActive = true
      renderPracticeScreen(selectedPractice)
      return
    }
    if (queue.getSelectedPracticeId() != null) queue.selectPractice(null)
    val wasPracticeScreen = practiceScreenActive
    practiceScreenActive = false
    val nextLayout = nextContext?.layout ?: DEFAULT_WATCH_LAYOUT
    if (wasPracticeScreen || nextLayout != renderedLayout) renderLayout(nextLayout)
    val context = matchContext
    val match = context?.match
    if (roundFaceActive) {
      refreshRoundFace(context, match)
      return
    }
    teamNameView.text = context?.teamName ?: "Pitch Control"
    opponentNameView.text = match?.opponentName ?: "No active match"
    val hasChoices = !context?.matches.isNullOrEmpty() || !context?.practice.isNullOrEmpty()
    matchPickerButton.text = match?.let {
      val game = if (it.gameNumber > 0) "Game ${it.gameNumber} · " else ""
      val date = it.date.takeIf(String::isNotBlank)?.let { value -> " · ${value.take(10)}" } ?: ""
      "$game${it.opponentName}$date"
    } ?: if (hasChoices) "Choose a match" else "No matches synced"
    matchPickerButton.isEnabled = hasChoices
    matchPickerButton.alpha = if (matchPickerButton.isEnabled) 1f else 0.6f
    scoreView.text = match?.let { "${it.ourScore}  :  ${it.theirScore}" } ?: "— : —"
    periodView.text = match?.let { statusText(it.status, it.periodFormat) }
      ?: "Choose a match from the list"
    clockView.text = match?.let { formatElapsed(it.elapsedSeconds, it.clockStartedAt) } ?: "00:00"
    val inProgress = match?.isInProgress == true
    val isRunning = !match?.clockStartedAt.isNullOrBlank()
    val canControlClock = inProgress
    clockButton.text = if (isRunning) "■ Stop" else "▶ Start"
    clockButton.visibility = if (canControlClock) View.VISIBLE else View.GONE
    clockStateView.visibility = if (match != null) View.VISIBLE else View.GONE
    clockStateView.text = when {
      match?.clockPauseReason == "goal" -> "CLOCK STOPPED · GOAL"
      match?.clockPauseReason != null -> "CLOCK STOPPED · ${match.clockPauseReason!!.uppercase(Locale.ROOT)}"
      match?.status == "halftime" -> "HALF TIME"
      match?.status == "quarter-break" || match?.status == "three-quarter-break" -> "QUARTER BREAK"
      match?.status == "ended" -> "MATCH ENDED"
      inProgress && isRunning -> "CLOCK RUNNING"
      inProgress -> "CLOCK STOPPED"
      else -> "START MATCH ON PHONE"
    }
    clockStateView.setBackgroundColor(
      if (match?.clockPauseReason == "goal") WARNING else CARD,
    )
    val pending = queue.pendingCount()
    pendingView.text = if (pending == 0) {
      if (context?.matches.isNullOrEmpty()) "Open Pitch Control on your phone to load matches"
      else "No events waiting to sync"
    } else {
      "$pending event${if (pending == 1) "" else "s"} waiting for phone sync"
    }
    val mappedButtonCount = availableStemCodes.count { !queue.getButtonAction(it).isNullOrBlank() }
    buttonMappingsButton.text = if (availableStemCodes.isEmpty()) {
      "Button mappings unavailable"
    } else {
      "Map buttons · $mappedButtonCount/${availableStemCodes.size}"
    }
    eventButtons.forEach { button ->
      button.isEnabled = inProgress
      button.alpha = if (inProgress) 1f else 0.45f
    }
    clockButton.isEnabled = canControlClock
    clockButton.alpha = if (canControlClock) 1f else 0.45f
    val canSubstitute = inProgress && match?.status != "ended"
    substitutionButton.isEnabled = canSubstitute
    substitutionButton.alpha = if (canSubstitute) 1f else 0.45f
  }

  private fun refreshCachedClock() {
    if (practiceScreenActive) return
    val context = matchContext
    val match = context?.match
    if (roundFaceActive) {
      refreshRoundFace(context, match)
    } else {
      clockView.text = match?.let { formatElapsed(it.elapsedSeconds, it.clockStartedAt) } ?: "00:00"
    }
  }

  private fun refreshRoundFace(context: WatchContext?, match: WatchMatch?) {
    roundUsScoreLabelView.text = labelForSide("us", context, match)
    roundThemScoreLabelView.text = labelForSide("them", context, match)
    roundUsActionLabelView.text = "${roundUsScoreLabelView.text} ▾"
    roundThemActionLabelView.text = "${roundThemScoreLabelView.text} ▾"
    val canChooseMatch = !context?.matches.isNullOrEmpty() || !context?.practice.isNullOrEmpty()
    listOf(roundUsActionLabelView, roundThemActionLabelView).forEach { selector ->
      selector.isEnabled = canChooseMatch
      selector.alpha = if (canChooseMatch) 1f else 0.55f
    }
    updateRoundSideOrder(context, match)
    roundUsScoreView.text = match?.ourScore?.toString() ?: "—"
    roundThemScoreView.text = match?.theirScore?.toString() ?: "—"
    clockView.text = match?.let { formatElapsed(it.elapsedSeconds, it.clockStartedAt) } ?: "00:00"
    val inProgress = match?.isInProgress == true
    val isRunning = !match?.clockStartedAt.isNullOrBlank()
    val pauseReason = match?.clockPauseReason
    val periodLabel = when (match?.status) {
      null -> "SELECT MATCH"
      "scheduled" -> "READY"
      "first-half" -> "H1"
      "halftime" -> "HALF BREAK"
      "second-half" -> "H2"
      "first-quarter" -> "Q1"
      "quarter-break" -> "Q BREAK"
      "second-quarter" -> "Q2"
      "third-quarter" -> "Q3"
      "three-quarter-break" -> "Q BREAK"
      "fourth-quarter" -> "Q4"
      "ended" -> "ENDED"
      else -> if (match?.periodFormat == "quarters") "QUARTER" else "HALF"
    }
    val clockState = when {
      match == null || match.status in setOf("scheduled", "halftime", "quarter-break", "three-quarter-break", "ended") -> ""
      pauseReason == "goal" -> "GOAL STOP"
      pauseReason != null -> "STOP"
      isRunning -> "LIVE"
      inProgress -> "STOP"
      else -> ""
    }
    periodView.text = listOf(periodLabel, clockState).filter(String::isNotBlank).joinToString(" · ")
    periodView.contentDescription = when {
      match == null -> "No match selected"
      pauseReason == "goal" -> "$periodLabel, clock stopped after a goal"
      clockState == "STOPPED" -> "$periodLabel, clock stopped"
      clockState == "LIVE" -> "$periodLabel, clock running"
      else -> periodLabel
    }
    periodView.setTextColor(if (isRunning) GREEN else MUTED)
    val canControlClock = inProgress
    roundClockIconView.text = if (isRunning) "■" else "▶"
    roundClockIconView.alpha = if (isRunning) 0.3f else 0.55f
    roundClockIconView.visibility = if (canControlClock) View.VISIBLE else View.INVISIBLE
    roundClockControl.contentDescription = when {
      pauseReason == "goal" -> "Start match clock; paused after goal"
      isRunning -> "Stop match clock"
      else -> "Start match clock"
    }
    roundClockControl.isEnabled = canControlClock
    roundClockControl.isClickable = canControlClock
    roundClockControl.isFocusable = canControlClock
    val pending = queue.pendingCount()
    pendingView.text = if (pending == 0) "" else "$pending TO SYNC"
    pendingView.visibility = if (pending == 0) View.GONE else View.VISIBLE
    eventButtons.forEach { button ->
      button.isEnabled = inProgress
      button.alpha = if (inProgress) 1f else 0.45f
    }
    val canSubstitute = inProgress && match?.status != "ended"
    substitutionButton.isEnabled = canSubstitute
    substitutionButton.alpha = if (canSubstitute) 1f else 0.45f
  }

  private fun liveMatchActive(context: WatchContext?): Boolean =
    context?.match?.isInProgress == true || context?.matches?.any { it.isInProgress } == true

  private fun practiceOptionLabel(practice: WatchPracticeSession): String {
    val details = listOfNotNull(
      practice.date.takeIf(String::isNotBlank)?.take(10),
      practice.time.takeIf(String::isNotBlank),
      "${practice.drills.size} drill${if (practice.drills.size == 1) "" else "s"}",
    ).joinToString(" · ")
    return "Practice · ${practice.title}\n$details"
  }

  private fun matchOptionLabel(match: WatchMatch): String {
    val number = if (match.gameNumber > 0) "Game ${match.gameNumber} · " else ""
    val status = when {
      match.isInProgress -> "In progress"
      match.status == "ended" -> "Ended"
      else -> "Scheduled"
    }
    val details = listOfNotNull(
      match.date.takeIf(String::isNotBlank)?.take(10),
      match.time.takeIf(String::isNotBlank),
      status,
    ).joinToString(" · ")
    return "$number${match.opponentName}\n$details"
  }

  private fun openPractice(practice: WatchPracticeSession) {
    if (liveMatchActive(matchContext)) {
      toast("Match in progress · Finish the match to open practice")
      return
    }
    queue.selectPractice(practice.id)
    refreshContext()
    toast("Practice selected")
  }

  private fun openMatch(selected: WatchMatch) {
    queue.selectMatch(selected.id)
    val eventId = queue.queueEvent(
      matchId = selected.id,
      kind = "match-selection",
      recordedAt = Instant.now().toString(),
    )
    if (eventId == null) {
      toast("Watch queue full · Open Pitch Control on your phone to sync")
      return
    }
    refreshContext()
    toast("Match selected")
  }

  private fun showMatchPicker() {
    val context = matchContext
    val practices = context?.practice.orEmpty()
    val matches = context?.matches.orEmpty()
    if (practices.isEmpty() && matches.isEmpty()) {
      toast("Open Pitch Control on your phone to load matches")
      return
    }
    val today = context?.today.orEmpty()
    val matchInProgress = liveMatchActive(context)
    // A live match owns the watch screen. Hide practice while a match runs so
    // a stray tap on the score label cannot replace the goal buttons.
    val todayPractices = if (matchInProgress) emptyList() else practices.filter { it.date == today }
    val todayMatches = matches.filter { it.isInProgress || it.date == today }
    val options = mutableListOf<String>()
    val actions = mutableListOf<() -> Unit>()
    todayPractices.forEach { practice ->
      options.add(practiceOptionLabel(practice))
      actions.add { openPractice(practice) }
    }
    todayMatches.forEach { match ->
      options.add(matchOptionLabel(match))
      actions.add { openMatch(match) }
    }
    if (options.isEmpty()) {
      showOtherDaysPicker()
      return
    }
    val otherCount = (if (matchInProgress) 0 else practices.count { it.date != today }) +
      matches.count { !it.isInProgress && it.date != today }
    if (otherCount > 0) options.add("Other days…")
    chooseItem(if (matchInProgress) "Today · Live match" else "Today", options) { index ->
      if (index < actions.size) actions[index]() else showOtherDaysPicker()
    }
  }

  private fun showOtherDaysPicker() {
    val context = matchContext
    val today = context?.today.orEmpty()
    val matchInProgress = liveMatchActive(context)
    val practices = if (matchInProgress) {
      emptyList()
    } else {
      context?.practice.orEmpty().filter { it.date != today }
    }
    val matches = context?.matches.orEmpty().filter { !it.isInProgress && it.date != today }
    if (practices.isEmpty() && matches.isEmpty()) {
      toast("No other days to choose")
      return
    }
    if (practices.isEmpty()) {
      showOtherMatchList(matches)
      return
    }
    if (matches.isEmpty()) {
      showOtherPracticeList(practices)
      return
    }
    chooseItem("Other days", listOf("Practices · ${practices.size}", "Matches · ${matches.size}")) { index ->
      if (index == 0) showOtherPracticeList(practices) else showOtherMatchList(matches)
    }
  }

  private fun showOtherPracticeList(practices: List<WatchPracticeSession>) {
    chooseItem("Other days · Practices", practices.map(::practiceOptionLabel)) { index ->
      practices.getOrNull(index)?.let(::openPractice)
    }
  }

  private fun showOtherMatchList(matches: List<WatchMatch>) {
    chooseItem("Other days · Matches", matches.map(::matchOptionLabel)) { index ->
      matches.getOrNull(index)?.let(::openMatch)
    }
  }

  private fun renderPracticeScreen(practice: WatchPracticeSession) {
    roundFaceActive = false
    eventButtons.clear()
    root.removeAllViews()
    applyContentInsets()
    root.addView(label("PRACTICE", 11, GREEN, true, Gravity.CENTER), matchParentWrap())
    root.addView(space(4))
    val titleView = label(practice.title.ifBlank { "Practice" }, 16, TEXT, true, Gravity.CENTER).apply {
      maxLines = 2
    }
    root.addView(titleView, matchParentWrap())
    val dateLine = listOfNotNull(
      practice.date.takeIf(String::isNotBlank),
      practice.time.takeIf(String::isNotBlank),
    ).joinToString(" · ")
    if (dateLine.isNotBlank()) {
      root.addView(label(dateLine, 11, MUTED, false, Gravity.CENTER), matchParentWrap())
    }
    root.addView(space(5))
    root.addView(label("DRILLS · ${practice.drills.size}", 11, GREEN, true, Gravity.START), matchParentWrap())
    root.addView(space(2))
    if (practice.drills.isEmpty()) {
      root.addView(label("No drills planned", 11, MUTED, false, Gravity.START), matchParentWrap())
    } else {
      practice.drills.forEachIndexed { index, drill ->
        val detail = drill.skillLabels.takeIf { it.isNotEmpty() }?.joinToString(" · ") ?: "No target skills"
        val drillButton = actionButton(
          "${index + 1}. ${drill.name}",
          WatchButtonStyle("rounded", "compact"),
        ) { showDrillDetails(drill) }
        drillButton.tag = "practice_drill_${drill.id}"
        root.addView(drillButton, matchParentWrap())
        root.addView(label(detail, 10, MUTED, false, Gravity.START), matchParentWrap())
        if (drill.notes.isNotBlank()) {
          val notesView = label(drill.notes, 10, MUTED, false, Gravity.START).apply {
            maxLines = 2
          }
          root.addView(notesView, matchParentWrap())
        }
        root.addView(space(3))
      }
    }
    root.addView(space(2))
    val marked = practice.attendance.count { it.status != null }
    root.addView(
      label("ATTENDANCE · $marked/${practice.attendance.size}", 11, GREEN, true, Gravity.START),
      matchParentWrap(),
    )
    root.addView(space(2))
    if (practice.attendance.isEmpty()) {
      root.addView(label("No players on this roster", 11, MUTED, false, Gravity.START), matchParentWrap())
    } else {
      practice.attendance.forEach { entry ->
        val statusLabel = when (entry.status) {
          "present" -> "Present"
          "absent" -> "Absent"
          "excused" -> "Excused"
          else -> "Not marked"
        }
        val name = if (entry.jerseyNumber.isNotBlank()) {
          "#${entry.jerseyNumber} ${entry.playerName}"
        } else {
          entry.playerName
        }
        val playerButton = actionButton(
          "$name · $statusLabel",
          WatchButtonStyle("rounded", "compact"),
        ) { choosePracticeAttendance(practice, entry) }
        playerButton.tag = "practice_player_${entry.playerId}"
        root.addView(playerButton, matchParentWrap())
        root.addView(space(2))
      }
    }
    root.addView(space(4))
    val pending = queue.pendingCount()
    root.addView(
      label(
        if (pending == 0) {
          "No events waiting to sync"
        } else {
          "$pending event${if (pending == 1) "" else "s"} waiting for phone sync"
        },
        10,
        MUTED,
        false,
        Gravity.CENTER,
      ),
      matchParentWrap(),
    )
    root.addView(space(4))
    val changeButton = actionButton("Change practice", WatchButtonStyle("pill", "compact")) {
      showMatchPicker()
    }
    changeButton.tag = "practice_change"
    root.addView(changeButton, matchParentWrap())
    root.addView(space(3))
    val backButton = actionButton("Back to match", WatchButtonStyle("pill", "compact")) {
      queue.selectPractice(null)
      refreshContext()
    }
    backButton.tag = "practice_back"
    root.addView(backButton, matchParentWrap())
  }

  private fun showDrillDetails(drill: WatchPracticeDrill) {
    val lines = mutableListOf(
      if (drill.skillLabels.isEmpty()) "No target skills" else "Skills: ${drill.skillLabels.joinToString(" · ")}",
      if (drill.notes.isBlank()) "No notes" else drill.notes,
    )
    chooseItem(drill.name, lines) {}
  }

  private fun choosePracticeAttendance(
    practice: WatchPracticeSession,
    entry: WatchPracticeAttendance,
  ) {
    val labels = listOf("Present", "Absent", "Excused")
    val values = listOf("present", "absent", "excused")
    chooseItem("Attendance · ${entry.playerName}", labels) { index ->
      val status = values[index]
      val eventId = queue.queueEvent(
        matchId = practice.id,
        kind = "practice-attendance",
        recordedAt = Instant.now().toString(),
        practiceId = practice.id,
        playerId = entry.playerId,
        attendanceStatus = status,
      )
      if (eventId == null) {
        toast("Watch queue full · Open Pitch Control on your phone to sync")
        return@chooseItem
      }
      queue.updateLocalPracticeAttendance(practice.id, entry.playerId, status)
      refreshContext()
      toast("Attendance saved on watch")
    }
  }

  private fun showButtonMappings() {
    if (availableStemCodes.isEmpty()) {
      toast("This watch does not expose a remappable button to apps")
      return
    }
    val labels = availableStemCodes.mapIndexed { index, keyCode ->
      wearableButtonLabel(keyCode, index)
    }
    chooseItem("Choose a watch button", labels) { index ->
      val keyCode = availableStemCodes[index]
      val currentAction = queue.getButtonAction(keyCode)
      val actionLabels = mappedButtonActions.map { (id, title) ->
        val selected = if (id.startsWith("event:")) {
          currentAction == "us:${id.substringAfter(':')}" ||
            currentAction == "them:${id.substringAfter(':')}"
        } else {
          id == currentAction
        }
        if (selected) "$title · Selected" else title
      }
      chooseItem("Assign ${labels[index]}", actionLabels) { actionIndex ->
        val action = mappedButtonActions[actionIndex].first
        when {
        action == "none" -> saveButtonMapping(keyCode, null)
          action.startsWith("event:") -> {
            val kind = action.substringAfter(':')
            val currentSide = currentAction?.substringBefore(':')
              ?.takeIf { it == "us" || it == "them" }
            chooseSide("Choose team", selectedSide = currentSide) { sideIndex ->
              val side = if (sideIndex == 0) "us" else "them"
              saveButtonMapping(keyCode, "$side:$kind")
            }
          }
          action == "key-pass" -> saveButtonMapping(keyCode, "key-pass")
          action == "substitution" -> saveButtonMapping(keyCode, "substitution")
          else -> saveButtonMapping(keyCode, action)
        }
      }
    }
  }

  private fun saveButtonMapping(keyCode: Int, action: String?) {
    queue.setButtonAction(keyCode, action)
    refreshContext()
    toast(if (action == null) "Button mapping cleared" else "Button action saved")
  }

  private fun wearableButtonLabel(keyCode: Int, index: Int): String =
    runCatching { WearableButtons.getButtonLabel(this, keyCode)?.toString() }
      .getOrNull()
      ?.takeIf(String::isNotBlank)
      ?: "Extra button ${index + 1}"

  private fun performMappedAction(action: String) {
    when (action) {
      "match-picker" -> showMatchPicker()
      "clock" -> toggleClock()
      "key-pass" -> beginQuickAction("good-pass")
      "foul" -> beginQuickAction("foul")
      "interception" -> beginQuickAction("interception")
      "substitution" -> beginSubstitution()
      else -> {
        val (side, kind) = action.split(":", limit = 2).let { parts ->
          if (parts.size == 2) parts[0] to parts[1] else return
        }
        if (side !in listOf("us", "them")) return
        if (matchContext?.match?.isInProgress != true) {
          toast("Start the match on your phone first")
          return
        }
        if (kind == "card") beginQuickAction("foul") else beginEvent(side, kind)
      }
    }
  }

  private fun toggleClock() {
    val match = matchContext?.match
    if (match == null || !match.isInProgress) {
      toast("Start the match on your phone first")
      return
    }
    val recordedAt = Instant.now().toString()
    val isRunning = !match.clockStartedAt.isNullOrBlank()
    val action = if (isRunning) "pause" else "resume"
    val eventId = queue.queueEvent(
      matchId = match.id,
      kind = "clock",
      recordedAt = recordedAt,
      clockAction = action,
      clockReason = if (action == "pause") "other" else null,
    )
    if (eventId == null) {
      toast("Watch queue full · Open Pitch Control on your phone to sync")
      return
    }
    queue.updateLocalClock(action == "resume", recordedAt, matchId = match.id)
    refreshContext()
    toast(if (action == "pause") "Clock stopped" else "Clock resumed")
  }

  private fun beginEvent(side: String, kind: String) {
    val match = matchContext?.match
    if (match == null || !match.isInProgress) {
      toast("Start the match on your phone first")
      return
    }
    val recordedAt = Instant.now().toString()
    if (kind == "goal") stopClockForGoal(match.id, recordedAt)
    when (kind) {
      "goal" -> beginGoal(side, recordedAt)
      "shot" -> beginShot(side, recordedAt)
      "save" -> beginSave(side, recordedAt)
      "tackle" -> beginTackle(side, recordedAt)
    }
  }

  private fun beginQuickAction(kind: String) {
    val match = matchContext?.match
    if (match == null || !match.isInProgress) {
      toast("Start the match on your phone first")
      return
    }
    val recordedAt = Instant.now().toString()
    when (kind) {
      "good-pass" -> beginKeyPass(recordedAt)
      "foul", "interception" -> chooseSide(
        if (kind == "foul") "Who committed the foul?" else "Who made the interception?",
      ) { sideIndex ->
        val side = if (sideIndex == 0) "us" else "them"
        if (kind == "foul") beginFoul(side, recordedAt)
        else beginInterception(side, recordedAt)
      }
    }
  }

  private fun beginKeyPass(recordedAt: String) {
    val players = matchContext?.players.orEmpty()
    if (players.size < 2) {
      toast("A key pass needs two available players")
      return
    }
    chooseOwnPlayer("Key pass · Passer") { passer ->
      val receivers = players.filter { it.id != passer.id }
      chooseItem("Key pass · Receiver", receivers.map { it.name }) { index ->
        enqueue(
          kind = "good-pass",
          side = null,
          recordedAt = recordedAt,
          fromPlayerId = passer.id,
          toPlayerId = receivers[index].id,
        )
      }
    }
  }

  private fun beginFoul(side: String, recordedAt: String) {
    chooseFoulInfraction { infraction ->
      if (side == "us") {
        chooseOwnPlayer("Player who committed it") { player ->
          chooseOptionalCard { card, recipientType ->
            enqueue(
              kind = "foul",
              side = side,
              recordedAt = recordedAt,
              actorPlayerId = player.id,
              infractionType = infraction,
              card = card,
              cardRecipientType = recipientType,
            )
          }
        }
      } else {
        chooseOptionalOpponent("Opponent who committed it") { playerName ->
          chooseOptionalCard { card, recipientType ->
            enqueue(
              kind = "foul",
              side = side,
              recordedAt = recordedAt,
              opponentPlayerName = playerName,
              infractionType = infraction,
              card = card,
              cardRecipientType = recipientType,
            )
          }
        }
      }
    }
  }

  private fun chooseFoulInfraction(callback: (String) -> Unit) {
    val labels = listOf(
      "Dangerous play",
      "Double touch",
      "Goalkeeper back-pass",
      "Goalkeeper 8-second violation",
      "Handball",
      "Illegal throw-in",
      "Kick / attempted kick",
      "Offside",
      "Other",
      "Push / charge",
      "Studs-up challenge",
      "Trip / attempted trip",
      "Hold / shirt pull",
    )
    val values = listOf(
      "dangerous-play-no-contact",
      "double-touch",
      "goalkeeper-back-pass",
      "goalkeeper-eight-seconds",
      "handball",
      "illegal-throw-in",
      "kick",
      "offside",
      "other",
      "push-charge",
      "studs-up-challenge",
      "trip",
      "hold",
    )
    chooseItem("Foul / violation", labels) { index -> callback(values[index]) }
  }

  private fun chooseOptionalCard(callback: (String?, String?) -> Unit) {
    chooseItem("Card", listOf("No card", "Yellow", "Red")) { index ->
      if (index == 0) {
        callback(null, null)
      } else {
        chooseItem("Card recipient", listOf("Player", "Coach", "Assistant coach")) { recipientIndex ->
          val recipientType = when (recipientIndex) {
            1 -> "coach"
            2 -> "assistant-coach"
            else -> "player"
          }
          callback(if (index == 1) "yellow" else "red", recipientType)
        }
      }
    }
  }

  private fun beginInterception(side: String, recordedAt: String) {
    if (side == "us") {
      chooseOwnPlayer("Interceptor") { player ->
        enqueue(
          kind = "interception",
          side = side,
          recordedAt = recordedAt,
          actorPlayerId = player.id,
        )
      }
      return
    }
    chooseOptionalOpponent("Opponent interceptor") { opponentName ->
      chooseOwnPlayer("Our player who lost possession") { turnoverPlayer ->
        enqueue(
          kind = "interception",
          side = side,
          recordedAt = recordedAt,
          opponentPlayerName = opponentName,
          turnoverLostPlayerId = turnoverPlayer.id,
        )
      }
    }
  }

  private fun beginSubstitution() {
    val match = matchContext?.match
    val players = matchContext?.players.orEmpty()
    if (match == null || !match.isInProgress) {
      toast("Start the match on your phone first")
      return
    }
    val onField = players.filter { it.isOnField }
    val available = players.filterNot { it.isOnField }
    if (onField.isEmpty() || available.isEmpty()) {
      toast("A substitution needs a player on the field and one available")
      return
    }
    val recordedAt = Instant.now().toString()
    chooseItem("Player leaving", onField.map { it.name }) { offIndex ->
      val off = onField[offIndex]
      chooseItem("Player entering", available.map { it.name }) { onIndex ->
        enqueue(
          kind = "substitution",
          side = "us",
          recordedAt = recordedAt,
          playerOffId = off.id,
          playerOnId = available[onIndex].id,
        )
      }
    }
  }

  private fun beginGoal(side: String, recordedAt: String) {
    if (side == "them") {
      chooseOptionalOpponent("Who scored?") { name ->
        chooseGoalType { goalType ->
          enqueue(
            kind = "goal",
            side = side,
            recordedAt = recordedAt,
            opponentPlayerName = name,
            goalType = goalType,
          )
        }
      }
      return
    }
    chooseOwnPlayer("Goal scorer") { scorer ->
      chooseGoalType { goalType ->
        chooseAssistDetails(scorer.id) { assister, assistType ->
          enqueue(
            kind = "goal",
            side = side,
            recordedAt = recordedAt,
            actorPlayerId = scorer.id,
            assisterPlayerId = assister?.id,
            assistType = assistType,
            goalType = goalType,
          )
        }
      }
    }
  }

  private fun beginShot(side: String, recordedAt: String) {
    if (side == "us") {
      chooseOwnPlayer("Shooter") { shooter ->
        chooseShotTarget(side, recordedAt, shooter.id, null)
      }
    } else {
      chooseOptionalOpponent("Shooter (optional)") { name ->
        chooseShotTarget(side, recordedAt, null, name)
      }
    }
  }

  private fun chooseShotTarget(
    side: String,
    recordedAt: String,
    actorId: String?,
    opponentName: String?,
  ) {
    chooseItem(
      "Shot result",
      listOf("Off target", "On target"),
    ) { targetIndex ->
      if (targetIndex == 0) {
        enqueue(
          kind = "shot",
          side = side,
          recordedAt = recordedAt,
          actorPlayerId = actorId,
          opponentPlayerName = opponentName,
          outcome = "off-target",
        )
      } else {
        chooseItem("On target", listOf("Goal", "Saved")) { resultIndex ->
          if (resultIndex == 0) {
            matchContext?.match?.id?.let { stopClockForGoal(it, recordedAt) }
            if (side == "us") {
              chooseGoalType { goalType ->
                chooseAssistDetails(actorId.orEmpty()) { assister, assistType ->
                  enqueue(
                    kind = "shot",
                    side = side,
                    recordedAt = recordedAt,
                    actorPlayerId = actorId,
                    assisterPlayerId = assister?.id,
                    assistType = assistType,
                    outcome = "goal",
                    goalType = goalType,
                  )
                }
              }
            } else {
              chooseGoalType { goalType ->
                enqueue(
                  kind = "shot",
                  side = side,
                  recordedAt = recordedAt,
                  opponentPlayerName = opponentName,
                  outcome = "goal",
                  goalType = goalType,
                )
              }
            }
          } else {
            chooseSaveDetails { saveType, stances ->
              if (side == "them") {
                chooseKeeper { keeperId ->
                  enqueue(
                    kind = "shot",
                    side = side,
                    recordedAt = recordedAt,
                    opponentPlayerName = opponentName,
                    keeperPlayerId = keeperId,
                    outcome = "saved",
                    saveType = saveType,
                    saveStances = stances,
                  )
                }
              } else {
                chooseOptionalOpponent("Goalkeeper (optional)") { keeperName ->
                  enqueue(
                    kind = "shot",
                    side = side,
                    recordedAt = recordedAt,
                    actorPlayerId = actorId,
                    opponentPlayerName = keeperName,
                    outcome = "saved",
                    saveType = saveType,
                    saveStances = stances,
                  )
                }
              }
            }
          }
        }
      }
    }
  }

  private fun beginSave(side: String, recordedAt: String) {
    if (side == "us") {
      chooseKeeper { keeperId ->
        chooseSaveDetails { saveType, stances ->
          chooseOptionalOpponent("Shooter (optional)") { shooter ->
            enqueue(
              kind = "save",
              side = side,
              recordedAt = recordedAt,
              keeperPlayerId = keeperId,
              opponentPlayerName = shooter,
              saveType = saveType,
              saveStances = stances,
            )
          }
        }
      }
    } else {
      chooseOwnPlayer("Shooter") { shooter ->
        chooseSaveDetails { saveType, stances ->
          chooseOptionalOpponent("Goalkeeper (optional)") { keeper ->
            enqueue(
              kind = "save",
              side = side,
              recordedAt = recordedAt,
              actorPlayerId = shooter.id,
              opponentPlayerName = keeper,
              saveType = saveType,
              saveStances = stances,
            )
          }
        }
      }
    }
  }

  private fun beginTackle(side: String, recordedAt: String) {
    chooseTackleType { tackleType ->
      if (side == "us") {
        chooseOwnPlayer("Tackler") { player ->
          enqueue(
            kind = "tackle",
            side = side,
            recordedAt = recordedAt,
            actorPlayerId = player.id,
            tackleType = tackleType,
          )
        }
      } else {
        chooseOptionalOpponent("Tackler (optional)") { name ->
          enqueue(
            kind = "tackle",
            side = side,
            recordedAt = recordedAt,
            opponentPlayerName = name,
            tackleType = tackleType,
          )
        }
      }
    }
  }

  private fun beginCard(side: String) {
    val match = matchContext?.match ?: return
    if (!match.isInProgress) {
      toast("Start the match on your phone first")
      return
    }
    val recordedAt = Instant.now().toString()
    if (side == "them") {
      chooseOptionalOpponent("Card recipient (optional)") { name ->
        chooseCardColor { card ->
          enqueue(
            kind = "card",
            side = side,
            recordedAt = recordedAt,
            opponentPlayerName = name,
            card = card,
            cardRecipientType = if (name == null) null else "player",
          )
        }
      }
    } else {
      chooseItem("Card recipient", listOf("Player", "Coach", "Assistant coach")) { index ->
        val recipientType = when (index) {
          1 -> "coach"
          2 -> "assistant-coach"
          else -> "player"
        }
        val chooseRecipient: (String?) -> Unit = { playerId ->
          chooseCardColor { card ->
            enqueue(
              kind = "card",
              side = side,
              recordedAt = recordedAt,
              actorPlayerId = playerId,
              card = card,
              cardRecipientType = recipientType,
            )
          }
        }
        if (recipientType == "player") {
          chooseOwnPlayer("Player") { player -> chooseRecipient(player.id) }
        } else {
          chooseRecipient(null)
        }
      }
    }
  }

  private fun chooseOwnPlayer(title: String, callback: (WatchPlayer) -> Unit) {
    val players = matchContext?.players.orEmpty()
      .sortedWith(compareByDescending<WatchPlayer> { it.isOnField }.thenBy { it.name.lowercase(Locale.ROOT) })
    if (players.isEmpty()) {
      toast("No available players on this match")
      return
    }
    chooseItem(title, players.map { it.name }) { index -> callback(players[index]) }
  }

  private fun chooseKeeper(callback: (String) -> Unit) {
    val context = matchContext
    val knownKeeper = context?.match?.currentKeeperId
      ?.let { id -> context.players.find { it.id == id } }
    if (knownKeeper != null) {
      chooseItem(
        "Goalkeeper",
        listOf("Use ${knownKeeper.name}", "Choose another"),
      ) { index ->
        if (index == 0) callback(knownKeeper.id)
        else chooseKeeperFromRoster(callback)
      }
    } else {
      chooseKeeperFromRoster(callback)
    }
  }

  private fun chooseKeeperFromRoster(callback: (String) -> Unit) {
    val players = matchContext?.players.orEmpty()
    if (players.isEmpty()) {
      toast("No available goalkeeper on this roster")
      return
    }
    val ordered = players.sortedWith(
      compareByDescending<WatchPlayer> { it.isGoalkeeper }
        .thenByDescending { it.isOnField }
        .thenBy { it.name.lowercase(Locale.ROOT) },
    )
    chooseItem("Choose goalkeeper", ordered.map { it.name }) { index ->
      callback(ordered[index].id)
    }
  }

  private fun chooseAssist(scorerId: String, callback: (WatchPlayer?) -> Unit) {
    val players = matchContext?.players.orEmpty().filter { it.id != scorerId }
    val options = listOf("No assist") + players.map { it.name }
    chooseItem("Assist", options) { index ->
      callback(if (index == 0) null else players[index - 1])
    }
  }

  private fun chooseAssistDetails(
    scorerId: String,
    callback: (WatchPlayer?, String?) -> Unit,
  ) {
    chooseAssist(scorerId) { assister ->
      if (assister == null) callback(null, null)
      else chooseAssistType { type -> callback(assister, type) }
    }
  }

  private fun chooseAssistType(callback: (String?) -> Unit) {
    val labels = listOf(
      "Unspecified", "Corner", "Free kick", "Open play", "Other", "Penalty", "Throw-in",
    )
    val values = listOf<String?>(
      null, "corner", "free-kick", "open-play", "other", "penalty", "throw-in",
    )
    chooseItem("Assist type", labels) { index -> callback(values[index]) }
  }

  private fun chooseOptionalOpponent(title: String, callback: (String?) -> Unit) {
    val names = matchContext?.match?.opponentRoster.orEmpty()
    chooseItem(title, listOf("Not assigned") + names) { index ->
      callback(if (index == 0) null else names[index - 1])
    }
  }

  private fun chooseGoalType(callback: (String) -> Unit) {
    val options = listOf(
      "Corner", "Free kick", "Header", "Open play", "Other", "Penalty",
    )
    val values = listOf(
      "corner", "free-kick", "header", "open-play", "other", "penalty",
    )
    chooseItem("Goal type", options) { index -> callback(values[index]) }
  }

  private fun chooseSaveDetails(callback: (String?, List<String>) -> Unit) {
    val labels = listOf(
      "Unspecified", "Block", "Catch", "Kick save", "Parry", "Punch", "Smother",
    )
    val values = listOf<String?>(
      null, "block", "catch", "kick-save", "parry", "punch", "smother",
    )
    chooseItem("Save type", labels) { index ->
      chooseSaveStances { stances -> callback(values[index], stances) }
    }
  }

  private fun chooseSaveStances(callback: (List<String>) -> Unit) {
    val labels = listOf("Standing", "Kneeling", "Jumping", "Diving", "Sliding", "Rolling", "Other")
    val values = listOf("standing", "kneeling", "jumping", "diving", "sliding", "rolling", "other")
    showChoiceDialog("Save movement", labels, allowMultiple = true) { selected ->
      callback(selected.map(values::get))
    }
  }

  private fun chooseTackleType(callback: (String?) -> Unit) {
    val labels = listOf(
      "Unspecified", "Block", "Other", "Poke", "Sliding", "Standing",
    )
    val values = listOf<String?>(
      null, "block", "other", "poke", "sliding", "standing",
    )
    chooseItem("Tackle type", labels) { index -> callback(values[index]) }
  }

  private fun chooseCardColor(callback: (String) -> Unit) {
    chooseItem("Card", listOf("Yellow", "Red")) { index ->
      callback(if (index == 0) "yellow" else "red")
    }
  }

  private fun chooseItem(title: String, items: List<String>, callback: (Int) -> Unit) {
    showChoiceDialog(title, items) { selected ->
      selected.firstOrNull()?.let(callback)
    }
  }

  private fun chooseSide(
    title: String,
    selectedSide: String? = null,
    callback: (Int) -> Unit,
  ) {
    if (!roundFaceActive) {
      chooseItem(title, listOf("Us", "Them"), callback)
      return
    }

    val dialog = Dialog(this)
    val outer = FrameLayout(this).apply {
      setPadding(dp(6), dp(8), dp(6), dp(8))
      setBackgroundColor(BG)
    }
    val panel = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(5), dp(5), dp(5), dp(5))
      background = rounded(CARD)
    }
    val titleView = TextView(this).apply {
      text = title
      textSize = 12f
      setTextColor(TEXT)
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      maxLines = 2
      ellipsize = android.text.TextUtils.TruncateAt.END
      setPadding(dp(2), dp(2), dp(2), dp(4))
    }
    panel.addView(
      titleView,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(40),
      ),
    )

    val context = matchContext
    val match = context?.match
    val sides = listOf("us", "them")
    val choices = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
    }
    sides.forEachIndexed { index, side ->
      val basicName = if (side == "us") "US" else "THEM"
      val matchLabel = labelForSide(side, context, match)
      val visibleLabel = if (matchLabel == basicName) {
        basicName
      } else {
        "$basicName\n$matchLabel"
      }
      val isSelected = side == selectedSide
      val choice = actionButton(
        if (isSelected) "✓ $visibleLabel" else visibleLabel,
        WatchButtonStyle("rounded", "large"),
      ) {
        dialog.dismiss()
        callback(index)
      }.apply {
        textSize = 14f
        maxLines = 2
        minHeight = dp(64)
        contentDescription = if (side == "us") "Our team" else "Other team"
        if (isSelected) {
          setTextColor(BG)
          background = RippleDrawable(
            ColorStateList.valueOf(0x6681C997.toInt()),
            rounded(GREEN, "rounded"),
            rounded(Color.WHITE, "rounded"),
          )
        }
      }
      choices.addView(
        choice,
        LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.MATCH_PARENT, 1f).apply {
          if (index > 0) marginStart = dp(5)
        },
      )
    }
    panel.addView(
      choices,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        0,
        1f,
      ),
    )

    val back = actionButton("Back") {
      dialog.dismiss()
    }.apply {
      minHeight = dp(38)
    }
    panel.addView(
      back,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(38),
      ).apply { topMargin = dp(4) },
    )

    outer.addView(
      panel,
      FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT,
        Gravity.CENTER,
      ),
    )
    dialog.setContentView(outer)
    dialog.setCanceledOnTouchOutside(false)
    dialog.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
    dialog.show()
    dialog.window?.setLayout(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
    )
  }

  private fun showChoiceDialog(
    title: String,
    items: List<String>,
    allowMultiple: Boolean = false,
    callback: (List<Int>) -> Unit,
  ) {
    if (items.isEmpty()) {
      toast("No choices available")
      return
    }
    val dialog = Dialog(this)
    val selected = mutableSetOf<Int>()
    val outer = FrameLayout(this).apply {
      clipChildren = true
      setPadding(dp(6), dp(8), dp(6), dp(8))
      setBackgroundColor(BG)
    }
    val panel = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(4), dp(4), dp(4), dp(4))
      background = rounded(CARD)
    }
    val titleView = label(title, 13, TEXT, true, Gravity.CENTER).apply {
      maxLines = 2
      setPadding(dp(2), dp(2), dp(2), dp(3))
    }
    panel.addView(titleView, matchParentWrap())

    val options = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
    }
    val compactChoices = roundFaceActive
    val columns = if (compactChoices && items.size > 1) 2 else 1
    val optionHeight = if (compactChoices) 38 else 48
    val optionGap = if (compactChoices) 2 else 4
    items.indices.toList().chunked(columns).forEach { rowIndexes ->
      val row = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER
      }
      rowIndexes.forEachIndexed { columnIndex, index ->
        val item = items[index]
        val choice = actionButton(item) {}
        choice.textSize = if (compactChoices) 11f else 12f
        choice.maxLines = if (compactChoices) 2 else 1
        choice.minHeight = dp(optionHeight)
        choice.setPadding(dp(2), dp(1), dp(2), dp(1))
        choice.setOnClickListener {
          if (allowMultiple) {
            if (!selected.add(index)) selected.remove(index)
            updateMultiChoiceButton(choice, item, index in selected)
          } else {
            dialog.dismiss()
            callback(listOf(index))
          }
        }
        if (allowMultiple) updateMultiChoiceButton(choice, item, false)
        row.addView(
          choice,
          LinearLayout.LayoutParams(0, dp(optionHeight), 1f).apply {
            if (columnIndex > 0) marginStart = dp(3)
          },
        )
      }
      if (rowIndexes.size < columns) {
        row.addView(View(this), LinearLayout.LayoutParams(0, dp(optionHeight), 1f).apply {
          marginStart = dp(3)
        })
      }
      options.addView(
        row,
        LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          dp(optionHeight),
        ).apply { bottomMargin = dp(optionGap) },
      )
    }
    val optionsScroll = ScrollView(this).apply {
      isFillViewport = true
      clipToPadding = false
      isVerticalScrollBarEnabled = true
      overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
      setPadding(0, dp(2), 0, dp(2))
      addView(options, matchParentWrap())
    }
    panel.addView(
      optionsScroll,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        0,
        1f,
      ),
    )

    val footer = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
    }
    val footerHeight = if (compactChoices) 38 else 48
    val primaryLabel = if (allowMultiple) "Done" else "Back"
    val primary = actionButton(primaryLabel) {
      dialog.dismiss()
      if (allowMultiple) callback(selected.sorted()) else dialog.cancel()
    }
    primary.minHeight = dp(footerHeight)
    footer.addView(primary, LinearLayout.LayoutParams(0, dp(footerHeight), 1f).apply {
      marginEnd = dp(3)
    })
    if (allowMultiple) {
      val skip = actionButton("Skip") {
        dialog.dismiss()
        callback(emptyList())
      }
      skip.minHeight = dp(footerHeight)
      footer.addView(skip, LinearLayout.LayoutParams(0, dp(footerHeight), 1f).apply {
        marginStart = dp(3)
      })
    }
    panel.addView(footer, matchParentWrap())

    outer.addView(
      panel,
      FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT,
        Gravity.CENTER,
      ),
    )
    dialog.setContentView(outer)
    dialog.setCanceledOnTouchOutside(false)
    dialog.window?.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
    dialog.show()
    dialog.window?.setLayout(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
    )
  }

  private fun updateMultiChoiceButton(button: TextView, title: String, selected: Boolean) {
    button.text = if (selected) "✓  $title" else title
    button.setTextColor(if (selected) BG else TEXT)
    button.background = rounded(if (selected) GREEN else BUTTON)
  }

  private fun enqueue(
    kind: String,
    side: String?,
    recordedAt: String,
    actorPlayerId: String? = null,
    keeperPlayerId: String? = null,
    assisterPlayerId: String? = null,
    fromPlayerId: String? = null,
    toPlayerId: String? = null,
    assistType: String? = null,
    opponentPlayerName: String? = null,
    infractionType: String? = null,
    turnoverLostPlayerId: String? = null,
    playerOffId: String? = null,
    playerOnId: String? = null,
    outcome: String? = null,
    card: String? = null,
    cardRecipientType: String? = null,
    goalType: String? = null,
    saveType: String? = null,
    saveStances: List<String> = emptyList(),
    tackleType: String? = null,
  ) {
    val match = matchContext?.match
    if (kind == "clock") {
      toast("Clock update queued")
      return
    }
    if (match == null) {
      toast("Select a match on your phone")
      return
    }
    val eventId = queue.queueEvent(
      matchId = match.id,
      kind = kind,
      side = side,
      recordedAt = recordedAt,
      minute = minuteAt(match, recordedAt),
      actorPlayerId = actorPlayerId,
      keeperPlayerId = keeperPlayerId,
      assisterPlayerId = assisterPlayerId,
      fromPlayerId = fromPlayerId,
      toPlayerId = toPlayerId,
      assistType = assistType,
      opponentPlayerName = opponentPlayerName,
      infractionType = infractionType,
      turnoverLostPlayerId = turnoverLostPlayerId,
      playerOffId = playerOffId,
      playerOnId = playerOnId,
      outcome = outcome,
      card = card,
      cardRecipientType = cardRecipientType,
      goalType = goalType,
      saveType = saveType,
      saveStances = saveStances,
      tackleType = tackleType,
    )
    if (eventId == null) {
      toast("Watch queue full · Open Pitch Control on your phone to sync")
      return
    }
    if (kind == "goal" || (kind == "shot" && outcome == "goal")) {
      queue.updateLocalClock(false, recordedAt, "goal", match.id)
    }
    refreshContext()
    toast("$kind saved on watch")
  }

  private fun stopClockForGoal(matchId: String, recordedAt: String) {
    val eventId = queue.queueEvent(
      matchId = matchId,
      kind = "clock",
      recordedAt = recordedAt,
      clockAction = "pause",
      clockReason = "goal",
    )
    if (eventId == null) {
      toast("Watch queue full · Open Pitch Control on your phone to sync")
      return
    }
    queue.updateLocalClock(false, recordedAt, "goal", matchId)
    refreshContext()
    toast("Clock stopped · Goal")
  }

  private fun minuteAt(match: WatchMatch, recordedAt: String): Int {
    val eventSeconds = try {
      Instant.parse(recordedAt).epochSecond
    } catch (_: Exception) {
      Instant.now().epochSecond
    }
    val runningSeconds = match.clockStartedAt?.let {
      try {
        maxOf(0L, eventSeconds - Instant.parse(it).epochSecond).toInt()
      } catch (_: Exception) {
        0
      }
    } ?: 0
    return maxOf(0, match.elapsedSeconds + runningSeconds) / 60
  }

  private fun eventButton(
    title: String,
    side: String,
    kind: String,
    compactFace: Boolean = false,
    onClick: () -> Unit,
  ): TextView {
    val buttonId = "${side}_${kind}"
    val style = renderedLayout.styleFor(buttonId)
    val view = if (compactFace) {
      roundActionButton(title, style.copy(shape = "rounded")) { onClick() }
    } else {
      actionButton(title, style) { onClick() }
    }
    view.tag = buttonId
    eventButtons.add(view)
    return view
  }

  private fun actionButton(
    title: String,
    style: WatchButtonStyle = WatchButtonStyle(),
    onClick: () -> Unit,
  ): TextView = buildActionButton(title, style, false, onClick)

  private fun roundActionButton(
    title: String,
    style: WatchButtonStyle = WatchButtonStyle(),
    onClick: () -> Unit,
  ): TextView = buildActionButton(title, style, true, onClick)

  private enum class CornerMark { TOP_LEFT, TOP_RIGHT, BOTTOM_LEFT, BOTTOM_RIGHT }

  private fun applyCornerButton(button: TextView, corner: CornerMark) {
    val isLeftSide = corner == CornerMark.TOP_LEFT || corner == CornerMark.BOTTOM_LEFT
    val radii = when (corner) {
      CornerMark.TOP_LEFT -> floatArrayOf(
        dp(3).toFloat(), dp(3).toFloat(), dp(13).toFloat(), dp(13).toFloat(),
        dp(13).toFloat(), dp(13).toFloat(), dp(8).toFloat(), dp(8).toFloat(),
      )
      CornerMark.TOP_RIGHT -> floatArrayOf(
        dp(13).toFloat(), dp(13).toFloat(), dp(3).toFloat(), dp(3).toFloat(),
        dp(8).toFloat(), dp(8).toFloat(), dp(13).toFloat(), dp(13).toFloat(),
      )
      CornerMark.BOTTOM_LEFT -> floatArrayOf(
        dp(27).toFloat(), dp(27).toFloat(), dp(10).toFloat(), dp(10).toFloat(),
        dp(5).toFloat(), dp(5).toFloat(), dp(22).toFloat(), dp(22).toFloat(),
      )
      CornerMark.BOTTOM_RIGHT -> floatArrayOf(
        dp(10).toFloat(), dp(10).toFloat(), dp(27).toFloat(), dp(27).toFloat(),
        dp(22).toFloat(), dp(22).toFloat(), dp(5).toFloat(), dp(5).toFloat(),
      )
    }
    val fill = GradientDrawable(
      GradientDrawable.Orientation.TOP_BOTTOM,
      intArrayOf(Color.rgb(42, 64, 49), Color.rgb(32, 52, 40)),
    ).apply {
      setCornerRadii(radii)
      setStroke(dp(1), Color.argb(23, 210, 232, 211))
    }
    val mask = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      setCornerRadii(radii)
      setColor(Color.WHITE)
    }
    button.background = RippleDrawable(
      ColorStateList.valueOf(0x6681C997.toInt()),
      fill,
      mask,
    )
    button.elevation = dp(2).toFloat()
    button.gravity = Gravity.CENTER_VERTICAL or if (isLeftSide) Gravity.RIGHT else Gravity.LEFT
    if (isLeftSide) {
      button.setPadding(dp(2), 0, dp(8), 0)
    } else {
      button.setPadding(dp(8), 0, dp(2), 0)
    }
    button.foreground = CornerAccentDrawable(
      Color.argb(31, 155, 214, 169),
      dp(2).toFloat(),
      dp(4).toFloat(),
      corner,
    )
    if (corner == CornerMark.BOTTOM_LEFT || corner == CornerMark.BOTTOM_RIGHT) {
      button.outlineProvider = object : ViewOutlineProvider() {
        override fun getOutline(view: View, outline: Outline) {
          val width = view.width.toFloat()
          val height = view.height.toFloat()
          val path = Path().apply {
            if (corner == CornerMark.BOTTOM_LEFT) {
              moveTo(0f, 0f)
              lineTo(width, 0f)
              lineTo(width, height)
              lineTo(width * 0.14f, height)
              lineTo(width * 0.07f, height * 0.92f)
              lineTo(width * 0.03f, height * 0.79f)
              lineTo(0f, height * 0.61f)
            } else {
              moveTo(0f, 0f)
              lineTo(width, 0f)
              lineTo(width, height * 0.61f)
              lineTo(width * 0.97f, height * 0.79f)
              lineTo(width * 0.93f, height * 0.92f)
              lineTo(width * 0.86f, height)
              lineTo(0f, height)
            }
            close()
          }
          outline.setConvexPath(path)
        }
      }
      button.clipToOutline = true
    } else {
      button.clipToOutline = false
    }
  }

  private fun applyCenterQuickButton(button: TextView) {
    button.outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) {
        val width = view.width.toFloat()
        val height = view.height.toFloat()
        val cut = dp(5).toFloat()
        val path = Path().apply {
          moveTo(cut, 0f)
          lineTo(width - cut, 0f)
          lineTo(width, height * 0.22f)
          lineTo(width, height * 0.78f)
          lineTo(width - cut, height)
          lineTo(cut, height)
          lineTo(0f, height * 0.78f)
          lineTo(0f, height * 0.22f)
          close()
        }
        outline.setConvexPath(path)
      }
    }
    button.clipToOutline = true
  }

  private class CornerAccentDrawable(
    color: Int,
    strokeWidth: Float,
    private val inset: Float,
    private val corner: CornerMark,
  ) : Drawable() {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      this.color = color
      style = Paint.Style.STROKE
      this.strokeWidth = strokeWidth
      strokeCap = Paint.Cap.ROUND
      strokeJoin = Paint.Join.ROUND
    }

    override fun draw(canvas: Canvas) {
      val rect = bounds
      val left = rect.left + inset
      val top = rect.top + inset
      val right = rect.right - inset
      val bottom = rect.bottom - inset
      val innerEdgeX = when (corner) {
        CornerMark.TOP_LEFT, CornerMark.BOTTOM_LEFT -> right
        CornerMark.TOP_RIGHT, CornerMark.BOTTOM_RIGHT -> left
      }
      canvas.drawLine(innerEdgeX, top, innerEdgeX, bottom, paint)
    }

    override fun setAlpha(alpha: Int) {
      paint.alpha = alpha
      invalidateSelf()
    }

    override fun setColorFilter(colorFilter: ColorFilter?) {
      paint.colorFilter = colorFilter
      invalidateSelf()
    }

    @Suppress("DEPRECATION")
    override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
  }

  private fun buildActionButton(
    title: String,
    style: WatchButtonStyle,
    compactFace: Boolean,
    onClick: () -> Unit,
  ): TextView {
    val height = if (compactFace) {
      when (style.size) {
        "compact" -> 23
        "large" -> 28
        else -> 25
      }
    } else {
      when (style.size) {
        "compact" -> 36
        "large" -> 50
        else -> 42
      }
    }
    val textSize = if (compactFace) {
      when (style.size) {
        "compact" -> 9.5f
        "large" -> 10f
        else -> 9f
      }
    } else {
      when (style.size) {
        "compact" -> 12f
        "large" -> 14f
        else -> 13f
      }
    }
    return TextView(this).apply {
      text = title
      this.textSize = textSize
      setTextColor(TEXT)
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      maxLines = 1
      ellipsize = android.text.TextUtils.TruncateAt.END
      minHeight = dp(height)
      setPadding(dp(if (compactFace) 2 else 6), dp(if (compactFace) 0 else 4), dp(if (compactFace) 2 else 6), dp(if (compactFace) 0 else 4))
      val buttonFill = RippleDrawable(
        ColorStateList.valueOf(0x6681C997.toInt()),
        rounded(BUTTON, style.shape),
        rounded(Color.WHITE, style.shape),
      )
      background = if (compactFace) {
        val verticalInset = dp(when (style.size) {
          "compact" -> 4
          "large" -> 0
          else -> 2
        })
        InsetDrawable(buttonFill, 0, verticalInset, 0, verticalInset)
      } else {
        buttonFill
      }
      elevation = dp(2).toFloat()
      isClickable = true
      isFocusable = true
      setOnClickListener { onClick() }
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(height),
      ).apply {
        topMargin = dp(if (compactFace) 0 else 2)
        bottomMargin = dp(if (compactFace) 0 else 2)
      }
    }
  }

  private fun actionButton(title: String, onClick: () -> Unit): TextView =
    actionButton(title, WatchButtonStyle(), onClick)

  private fun label(
    value: String,
    size: Int,
    color: Int,
    bold: Boolean,
    gravity: Int,
  ) = TextView(this).apply {
    text = value
    textSize = size.toFloat()
    setTextColor(color)
    this.gravity = gravity
    if (bold) typeface = Typeface.DEFAULT_BOLD
    maxLines = 1
    ellipsize = android.text.TextUtils.TruncateAt.END
    setPadding(dp(2), dp(1), dp(2), dp(1))
  }

  private fun matchParentWrap() =
    LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)

  private fun space(height: Int) = View(this).apply {
    layoutParams = LinearLayout.LayoutParams(1, dp(height))
  }

  private fun rounded(color: Int, shapeName: String = "rounded") = GradientDrawable().apply {
    shape = GradientDrawable.RECTANGLE
    cornerRadius = dp(
      when (shapeName) {
        "pill" -> 28
        "square" -> 5
        else -> 13
      },
    ).toFloat()
    setColor(color)
    setStroke(dp(1), 0xFF435547.toInt())
  }

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

  private fun formatElapsed(savedSeconds: Int, startedAt: String?): String {
    val runningSeconds = startedAt?.let {
      try {
        maxOf(0L, System.currentTimeMillis() - Instant.parse(it).toEpochMilli())
          .div(1000L)
          .toInt()
      } catch (_: Exception) {
        0
      }
    } ?: 0
    val total = maxOf(0, savedSeconds + runningSeconds)
    return String.format(Locale.ROOT, "%02d:%02d", total / 60, total % 60)
  }

  private fun nextClockRefreshDelayMillis(): Long {
    val startedAt = matchContext?.match?.clockStartedAt ?: return 1000L
    val startedAtMs = try {
      Instant.parse(startedAt).toEpochMilli()
    } catch (_: Exception) {
      return 1000L
    }
    val elapsedMs = maxOf(0L, System.currentTimeMillis() - startedAtMs)
    val remainderMs = elapsedMs % 1000L
    return if (remainderMs == 0L) 1000L else 1000L - remainderMs
  }

  private fun statusText(status: String, periodFormat: String): String = when (status) {
    "scheduled" -> "Scheduled · Start on phone"
    "first-half" -> "1st Half"
    "halftime" -> "Half Time"
    "second-half" -> "2nd Half"
    "first-quarter" -> "Quarter 1"
    "quarter-break" -> "Quarter Break"
    "second-quarter" -> "Quarter 2"
    "third-quarter" -> "Quarter 3"
    "three-quarter-break" -> "Quarter Break"
    "fourth-quarter" -> "Quarter 4"
    "ended" -> "Match Ended"
    else -> if (periodFormat == "quarters") "Quarter" else "Half"
  }

  private fun toast(message: String) {
    Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
  }
}
