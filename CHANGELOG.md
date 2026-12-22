# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.10] - 2026-12-22

### Changed

- Elongated the top sticky-dock tool icon capsule (`.agyloom-icon-stack`) to span the header row cleanly on a single line: increased `MAX_VISIBLE_ICONS` from `5` to `10`, widened capsule padding/gap (`height: 26px`, `padding: 2px 10px 2px 8px`, `gap: 3px`) and locked `.agyloom-header-row` to `flex-wrap: nowrap` so the header never wraps onto a second line.
- Completely removed the trailing Skill/MCP quick-locate badge strip (`.agyloom-special-strip` / `.agyloom-special-chip`): deleted its DOM rendering, CSS rules, `showSpecialBadges` config option, and the `Skill / MCP 徽章` toggle row in the sidebar preferences panel (Skill/MCP inventories in the Insights tab still work via `getSnapshot`).

## [0.3.9] - 2026-12-22

### Fixed

- Increased selector specificity on the matte pinned `step-plan` surface override (`html[data-agyloom-mode="enhanced"] .agyloom-sticky-dock .agyloom-pinned-plan-slot .agyloom-pinned-plan-body [data-testid="step-plan"][data-agyloom-pinned-plan="1"]`, plus `::before`/`::after` glow suppression) so it reliably beats high-specificity `!important` rules in host `adoptedStyleSheets` (e.g. `ag-prism` visual accents) in both Light and Dark themes.

## [0.3.8] - 2026-12-22

### Fixed

- Scoped matte neutral surface overrides to cloned native `[data-testid="step-plan"]` cards inside `.agyloom-pinned-plan-slot` (`agy-loom.css`), stripping host/theme blue radial-gradient fills, inset borders, and spinner halo glow so the expanded pinned plan blends seamlessly with the matte Editorial Graphite dock while preserving all native step content and status dots.

## [0.3.7] - 2026-12-22

### Changed

- Redesigned the entire AgyLoom visual language (`agy-loom.css`, `sidecars/panel/styles.css`, `agy-loom.js`) around an "Editorial Graphite" matte system replacing glossy gradients, rainbow accents, overlapping avatar beads, and pill clutter:
  - **Tokens & palette**: replaced saturated Tailwind rainbow tokens with warm-neutral paper/graphite surfaces (`#ffffff` / `#f6f6f3` light, `#131416` / `#1a1c20` dark), 1px stone hairlines (`#e7e7e2`), and desaturated editorial ink category pigments audited to WCAG AA (`>= 4.6:1` light, `>= 4.7:1` dark).
  - **Eliminated plastic effects**: removed CSS gradient-clipped `.agyloom-shimmer-text`, 5-color `.agyloom-spark-prism` rainbow mask + `hue-rotate()` filter, gradient vertical rails, lavender horizontal branch connectors, zero-offset colored `box-shadow` halos, dot-matrix rosette spinners, and beveled inset shadows.
  - **Header & dock**: replaced overlapping pastel avatar circles with a unified flat monochrome icon capsule (`MAX_VISIBLE_ICONS = 5`, plain tabular `+N` overflow), turned Skill/MCP quick-locate chips into a borderless anchor-separated ghost cluster, flattened the sticky dock to seamless surface background + hairline rule, and redesigned `.agyloom-plan-toggle`/`.agyloom-plan-list` with authored inline SVG step markers.
  - **Tool rows & cards**: converted latency/exit-code pills into plain quiet tabular monospace metadata, neutralized Skill/MCP badge washes, fixed duplicate latency display in file tool card meta bars, added a crisp cobalt ring spinner for running tool rows, and unified inline `code` tokens with explicit border/shadow resets (`border: 0; box-shadow: none`) so host styles cannot turn them into choppy pills.
  - **Sidebar panel**: replaced iOS-style shadowed white tiles and bright blue switches with flat tonal surfaces, hairline borders, calmer slate-cobalt fills (`#2b5fb8` / `#2f5fb8`), distinct off-state knobs, softer disabled switch styling (`正在适配`), clearer update button hierarchy, and removed redundant version repetition in the update card (`GitHub Releases`). Fits cleanly in `340×780` (`scrollH === innerH`, zero overflow).
  - Added `:focus-visible` rings, tokenized text selection, soft tonal pulse-flash locate highlight, and `prefers-reduced-motion` support for all new motion.

## [0.3.6] - 2026-12-22

### Changed

- Replaced the custom `.agyloom-qa-summary` card (green `Confirmed` pill, truncated header, and duplicate answer inside a nested gray options drawer) with Antigravity's official answered `ask_question` card design:
  - Clones the real native `.rounded-xl` card containing `[data-testid="ask-question-entry-readonly"]` directly from `stepList` in chronological timeline order (stripping `data-testid` / `data-step-index` / `data-agyloom-native-hidden` on the clone while keeping the original hidden inside `stepList` to prevent duplicates), inheriting exact official Tailwind styling in both Light and Dark themes.
  - Updated the fallback renderer (used when the native card is virtualized or absent) to match the official layout 1:1 (`?`-in-box icon + `1 question` / `N questions` header, full wrapped question text, single clean answer underneath supporting combined selections + `(write-in)` / `Skipped` / `Cancelled` / `No answer`, hairline entry dividers, zero badges or duplicated options list).
  - Removed obsolete pre-`v0.3.1` `.rounded-xl[data-agyloom-q-card="1"]` collapse rules from `agy-loom.css`.

## [0.3.5] - 2026-12-22

### Fixed

- Fixed streaming thinking prose inside `.agyloom-think-prose[data-scrollable="1"]` staying stuck at the top (or freezing mid-stream) instead of auto-scrolling as new text streams in:
  - Eliminated the async `scroll` event race in `flushProseScrollChecks()` and the `scroll` listener: replaced the synchronously-reset `dataset.programmaticScroll` flag with timestamped target tracking (`__agyloomLastProgTop` / `__agyloomLastProgTs` / `__agyloomPrevTop`) plus a passive `wheel` listener, so async Blink `scroll` events during rapid text growth never falsely flip `dataset.userScrolled = '1'`, while real upward wheel scrolls, scrollbar drags, and keyboard scrolls still pause auto-scroll cleanly and resume when returning to the bottom.
  - Replaced the global `isActivelyStreaming()` gate (which depends solely on `[data-testid="input-cancel-button"]` visibility and could drop auto-scroll during step transitions or lag) with per-prose `followBottom` intent driven by `phase.isStreaming`, active latest-turn state, and text growth on the latest turn — keeping historical finished turns untouched even while a new turn streams.
  - Skipped `flushProseScrollChecks()` on collapsed zero-size containers, re-scheduled scroll-to-bottom when `balanceTreeUnits()` updates `--agyloom-think-max-h` on an active following prose block, and ensured re-expanding a collapsed live chain snaps back to the live edge.

## [0.3.4] - 2026-12-22

### Fixed

- Fixed the pinned top step-plan checklist disappearing when expanded (`data-plan-open="1"`): the `v0.3.1` CSS hide rule `html[data-agyloom-mode="enhanced"] [data-agyloom-replaced-turn="1"] [data-testid="step-plan"]` accidentally matched the cloned `[data-testid="step-plan"]` inside `.agyloom-pinned-plan-slot` and forced `display: none !important`. Scoped all native-hide CSS selectors strictly under `> [data-step-list="true"]` so AgyLoom-owned clones in `.agyloom-sticky-dock` are never hidden, and cleared any stale `data-agyloom-native-hidden` attributes on cloned plan descendants in `schedulePinnedPlanSync()`.

## [0.3.3] - 2026-12-22

### Changed

- Redesigned the Right Sidebar Control Panel (`sidecars/panel/styles.css`, `sidecars/panel/app.js`) with an Apple-inspired minimalist aesthetic (macOS System Settings / apple.com visual language):
  - Refined light (`#f5f5f7` alabaster / `#ffffff` inset groups) and dark (`#0d0d0f` / `#1c1c1e`) palettes with single Apple Blue (`#0071e3` / `#0a84ff`) reserved for active switches and primary actions, WCAG AA contrast (`>= 4.66:1` light, `>= 6.61:1` dark), inset `14px` hairline dividers, and tightened vertical rhythm so the Controls tab fits cleanly in a `340×780` pane with zero scrollbars or overflow.
  - Replaced all Unicode/emoji glyphs (`↻`, `✦`, `⚡`, `↗`) with crisp stroke SVGs, tightened the header and update card (removing duplicate `正在适配` / `已是最新` tags), shortened Skill chip labels to folder names with full-path tooltips, and fixed `.loom-state-note` inline-flex dot alignment.
  - Added Apple-style pill switches (`36×22px`), segmented mode control, full ARIA semantics (`tablist`/`tab`/`switch`/`aria-pressed`), keyboard `:focus-visible` rings, focus preservation across re-renders, refresh spin feedback, and `prefers-reduced-motion` support.

## [0.3.2] - 2026-12-21

### Fixed

- Fixed answered `ask_question` confirmations leaving a blank gap between an intermediate reply and the follow-up reply once thinking chains auto-collapse (since `v0.3.1` hid the native readonly `ask-question-entry-readonly` card).
- Parsed structured Q&A data directly from Antigravity's `completedInteractions` (`askQuestion.responses`, including selected options, `writeInResponse`, `skipped`, and `cancelled`) and fixed JSON-stringified `args.questions` handling, eliminating raw protobuf dumps that mixed all options into the answer output.

### Added

- Promoted answered `ask_question` items into compact standalone `.agyloom-qa-summary` confirmation cards positioned chronologically in the timeline (outside collapsible chains, so your confirmed choice always stays visible between the question prompt and the next reply). Clicking expands all original options with the chosen answer highlighted.

## [0.3.1] - 2026-12-21

### Fixed

- Switched `markNativeHidden()` from a blocklist to a strict allowlist over `[data-step-list="true"]`: every native child is now hidden by default except the explicitly matched native final reply (`keptNativeNode`) and genuinely active interactive prompts awaiting user action. This eliminates leaking native MCP tool blocks (`Tool arguments` / JSON cards), `step-plan-chip` bars (`Worked for 2m · 5/5 steps`), `system-message-row` notices, and answered `ask_question` readonly cards alongside AgyLoom UI.
- Tightened `containsInteractivePrompt()` so non-interactive MCP result wrappers (`mcp-app`, `artifact`, readonly inputs) can no longer keep native tool blocks visible, and scrubbed mixed process chrome siblings living inside any preserved container.
- Added instant CSS hiding for `[data-testid="step-plan"]`, `[data-testid="step-plan-chip"]`, and `[data-testid="system-message-row"]` inside enhanced turns.

### Added

- Added unified pinned step-plan fallback: when Antigravity collapses `[data-testid="step-plan"]` into `[data-testid="step-plan-chip"]` (or omits the full plan DOM), AgyLoom reads step items from the chip's React fiber (`node.items`) or `update_steps` args and renders a clean, collapsible AgyLoom `Plan · X/Y` checklist inside `.agyloom-sticky-dock`.
- Upgraded lazy `.agyloom-tool-card` detail panels (rendered strictly on click, zero overhead when closed) with zero-dependency JSON syntax highlighting (light & dark themes) and per-section `Copy` buttons.

## [0.3.0] - 2026-12-18

### Performance

- Completely removed the buffered uniform-speed typewriter/streaming engine (`streamTick`, `textQueue`, `customThinkQueue`, `customStepQueue`, `rowLabelQueue`, `smoothScrollStep`, `characterData` / `characterDataOldValue` observation, 5 global input/scroll listeners, and two-stage pending reveal state), eliminating per-frame DOM character writes, layout thrashing, and progressive lag on ultra-long thinking chains while keeping all visual layouts and features identical.
- Further optimized runtime hot paths:
  - Coalesced pinned `[data-testid="step-plan"]` cloning into a single `requestAnimationFrame` batch (`schedulePinnedPlanSync`) so rapid status updates never clone the plan subtree multiple times per frame.
  - Fast-pathed `extractStepsForResponse()` to skip redundant anchor Fiber walks on the active turn once `trajectorySteps` is present, and guarded `isNodeRelevantToChat()` against scanning leaf nodes.
  - Streamlined `MutationObserver` (`class` attribute mutations only invalidate `cachedStreamingTs` on `[data-testid="input-cancel-button"]`) and reduced `syncAll()` viewport bottom-stick checks to a single pre-write measurement + rAF snap (zero forced reflows inside the turn loop).
  - Replaced hot-path `CSS.escape(...)` calls with a fast regex-path `escapeSelectorId()` helper, removed duplicate `enhanceAnsweredQuestionCards()` calls and dead `getDurableReplyText()` / streaming CSS rules.

### Changed

- Updated the Right Sidebar Control Panel (`sidecars/panel/app.js`, `sidecars/panel/styles.css`): kept the `匀速流式吐字` row in place as a greyed-out, non-clickable disabled switch displaying `正在适配` (and updated the Modules tab status card accordingly).
- Bumped minor version to `0.3.0`.

## [0.2.32-a] - 2026-12-17

### Fixed

- Fixed enhanced-mode body text (especially Markdown tables, links, and formatting) diverging from Antigravity's native rendering:
  - Fixed `isInsideCollapsibleBody()` walking up past `[data-step-list="true"]` into the chat's `.overflow-y-auto` viewport (`[data-testid="autoscroll-viewport"]`), which falsely marked every native reply node as inside a collapsible body and caused AgyLoom to hide the real native reply and fall back to its simplified Markdown renderer.
  - Fixed `isReplyFullyVisible()` comparing raw Markdown (including table pipes `|` and link URLs) against rendered `textContent`, and fixed stale `data-agyloom-native-hidden` marks locking native final replies hidden.
  - Updated intermediate reply cloning to also match native Antigravity reply nodes structured as `<div class="px-2 py-1" data-step-index="...">` containing `[data-markdown-root]` (without `[data-testid="planner-response-text"]`), preserving native tables, prose classes, and spacing identically; also added GFM table and `<hr>` support to the unmounted fallback renderer.

### Changed

- Changed thinking-chain tool lists (`.agyloom-phase-children`) to always display strictly one tool per row (removed the 2-column / 3-column `@container` grid layout), keeping a clean single-column vertical tree with orthogonal stem and leaf ticks.

## [0.2.31-a] - 2026-12-17

### Performance

- Replaced O(N²) full-DOM rebuilds in `renderThinkingProse` with incremental paragraph-boundary rendering (`DocumentFragment` + trailing-tail diffing) and batched rAF scroll checks, cutting 77k-char thinking streaming sync latency from ~34.5ms to ~0.6ms (55x speedup) while keeping smooth streaming at ~60fps.
- Added lazy on-demand DOM construction for collapsed turns (`!ts.expanded`), collapsed thinking phases (`!isOpen`), and closed tool detail cards (`.agyloom-tool-card` + deferred MCP protobuf/JSON formatting), cutting collapsed-history DOM size by >90% while expanding and locating Skill/MCP targets instantaneously.
- Added WeakMap step parsing cache (`parsedStepCache`), O(1) dirty-tracking skip paths for unchanged historical turns and finished phases, cheap plan/reply fingerprints (removing per-tick `innerHTML` serialization and dead DOM walks), and O(1) tail-only `extractLatestThinkTopic`.
- Eliminated forced synchronous reflows and layout thrashing: cached `syncTheme()` with a dedicated root-only theme observer, cached `isActivelyStreaming()` visibility checks with instant cancel-button invalidation, replaced per-chain leaked `ResizeObserver`s with a single shared inline-width observer + FastDOM read-then-write `balanceTreeUnits`, and deferred viewport stick-to-bottom reads out of `syncAll`.
- Rewrote `MutationObserver` to ignore unrelated mutations outside `[data-testid="agent-response"]`, dropped `style` attribute observation and the synchronous all-turn `markNativeHidden` storm, increased sync/heartbeat intervals, and added bounded LRU pruning for global state maps.
- Removed all CSS `:has()` selectors (including the 14-clause nested `:not(:has(...))` rule) and `backdrop-filter: blur(8px)` GPU readbacks in `agy-loom.css`, added `contain: layout style` isolation, and paused sidecar panel polling while hidden with cached `getSnapshot()`.

## [0.2.30-a] - 2026-12-17

### Fixed

- Fixed body text occasionally disappearing after thinking finished: the final native reply could stay hidden (`data-agyloom-native-hidden`, stale reveal `pending`, or collapsed ancestor) while `renderTurnTimeline` still assumed it was visibly rendered and skipped the standalone fallback. Now the native reply is only kept when it is actually fully visible (with a durable text fallback), otherwise it is re-rendered as a `.agyloom-standalone-reply` block, so a finished turn always shows its final reply.
- Hardened the streaming reveal pipeline: `isActivelyStreaming()` now ignores a disabled/transparent cancel button; pending reveal blocks stuck on hidden or collapsed text nodes are released by `pruneTextQueueAndReleasePending()`, `streamTick`, and `enqueueTextNode` early-return paths instead of staying `display: none`.
- `markNativeHidden` now clears stale `data-agyloom-native-hidden` marks from reply text/markdown nodes that are no longer intermediate replies (and un-hides preserved steps), preventing previously hidden replies from being permanently suppressed after re-renders.
- Reply markdown inside a collapsed `thinking-collapsible`/`overflow-y-auto` body is now correctly treated as tool/thinking content (not a final reply), so it can no longer mask the real final reply detection.
## [0.2.29-a] - 2026-12-17

### Changed

- Polished the collapsible top pinned step-plan toggle (`.agyloom-plan-toggle`): clearer visible pill border/background (`min-height: 28px`), hover highlight, dynamic `title` tooltip, and compact collapsed padding so the step-plan clearly collapses to a single top bar inside `.agyloom-sticky-dock`.

## [0.2.28-a] - 2026-12-17

### Added

- Made the top pinned step-plan checklist inside `.agyloom-sticky-dock` collapsible via a compact `.agyloom-plan-toggle` bar (`Plan · done/total` + active step preview + chevron) with state persisted per turn (`planCollapsed`).
- Added a shimmering bottom live focus status line (`.agyloom-live-focus`) while a turn is actively thinking/running, displaying the latest `update_focus` progress text (with native tool-group / active tool / `Thinking...` fallbacks) and a rotating dot indicator so inter-step waits never look frozen.

## [0.2.26-a] - 2026-12-17

### Fixed

- Restored intermediate assistant reply paragraphs after `ask_question` or multi-step phases even when Antigravity collapses/unmounts `worked-for-collapsible` (`renderTurnTimeline` splits at every `plannerResponse.response` into alternating `.agyloom-chain-root` and full-width standalone native-styled `.agyloom-standalone-reply` blocks, cloning live Markdown DOM when available and rendering native-styled Markdown directly from `planSteps` when collapsed).

### Changed

- Added `.agyloom-sticky-dock` at the top of each turn containing the two header rows (`.agyloom-header-row` + `.agyloom-task-banner`) together with a pinned live sync of `[data-testid="step-plan"]` (`.agyloom-pinned-plan-slot`), keeping the plan checklist and top status rows docked at `top: 0` throughout active thinking/execution instead of buried mid-conversation.

## [0.2.24-a] - 2026-12-16

### Changed

- Restored assistant reply text to Antigravity's original native Markdown display, leaving each answer visually separate from the custom thinking chain and using it as the boundary between pre-reply and post-reply reasoning.
- Split custom reasoning phases at the latest assistant reply boundary: the pre-reply chain remains before the native response area; reasoning/tool phases that happen after the response render in a separate `Thinking continued` chain below the untouched native response. The response text is no longer cloned into or restyled inside the thinking chain.

## [0.2.23-a] - 2026-12-16

### Fixed

- Restored chronological display for multi-part assistant turns: each non-empty `plannerResponse.response` is rendered as a normal Markdown reply segment immediately after its own `Thought` phase and before that phase's dispatched tools; following `Thought` phases remain after that reply instead of all being held above a single native reply block.
- Reuses and hides the matching native `[data-testid="planner-response-text"]` node by `sourceTrajectoryStepInfo.stepIndex` to preserve Antigravity's Markdown formatting while preventing duplicate text. Plain-text fallback renders until the native Markdown node arrives.
- Treats any reply segment as a tree-unit boundary so zero-thinking follow-up calls cannot be visually attached across an intervening assistant reply.

## [0.2.22-a] - 2026-12-16

### Fixed

- Standardized all 10 dot-array formations in `renderStatusGlyphHtml` to clean, symmetrical geometric coordinates with uniform ring dot radii (removing the irregular Fibonacci spiral and comet-tail size taper so stopped icons look crisp and orderly rather than scattered or uneven).

## [0.2.21-a] - 2026-12-16

### Changed

- Replaced stepped polyline branch connectors with a single straight horizontal connector line (`.agyloom-think-hline`) extending directly from the `Thought for` header bar to the aligned right-hand `Follow-up` branch column (`.agyloom-tree-branches` aligned at top).
- Added dynamic vertical height balancing (`balanceTreeUnits` + `ResizeObserver` on `.agyloom-chain-body` using `--agyloom-think-max-h`): when a `Thought` unit has a taller `Follow-up` branch column on the right, long thinking prose (`> 500` chars) automatically expands past the `128px` cap to fill the column cleanly instead of leaving empty whitespace below the trunk.

## [0.2.18-a] - 2026-12-16

### Fixed

- Fixed mid-animation rotor resets during live tool execution (`renderToolItemNode` now preserves existing `.agyloom-tool-icon` nodes across live output/latency updates, `taskBanner` only rebuilds `.agyloom-status-cluster` when active category kinds change, and `.agyloom-phase-node` keeps `data-streaming="1"` while custom typewriter prose streaming is active).
- Eliminated duplicate `Follow-up` headers inside the right-hand branch column by consolidating consecutive follow-up tools under a single shared `Follow-up · N tools` branch group per `Thought` unit.

### Changed

- Replaced curved branch connectors with crisp orthogonal 90° vertical-and-horizontal tree lines (`.agyloom-phase-children::before` vertical stem + `::before` horizontal leaf ticks, and `<path d="M0 16 H13 V8 H26"/>` right-angle step fork).
- Sped up `.agyloom-dot-rotor` rotation to `1.35s` and added comet-head dot radius graduation to symmetric rings so active rotation is clearly visible across every tool category.

## [0.2.15-a] - 2026-12-16

### Fixed

- Fixed running dot-array rotation bug across all tool/thinking categories (`thinking`, `terminal`, `write`, `skill`, `question`, `other` previously lacked spin animations or rotated outer `<svg>` instead of an inner `<g class="agyloom-dot-rotor">` anchored at `(12px, 12px)`). Rotation and pulse now activate cleanly during running/streaming states and pause when completed.

### Changed

- Replaced rectangular `3x3` and `2x3` dot arrays with 10 distinct non-rectangular geometric dot formations (`thinking`: 8-dot Fibonacci vortex spiral; `terminal`: 6-dot turbine ring; `read`: 8-dot orbit ring; `write`: 5-dot crescent arc; `mcp`: 7-dot hexagon honeycomb; `skill`: 9-dot diamond star cross; `web`: 6-dot concentric double-triangle; `agent`: 4-dot pinwheel triangle; `question`: 5-dot pentagon ring; `default`: 4-dot diamond ring).
- Implemented **Plan B** two-column Trunk–Branches–Leaves tree layout (`.agyloom-tree-unit` -> `.agyloom-tree-trunk` + `.agyloom-tree-bridge` + `.agyloom-tree-branches`): main `Thought` reasoning and its directly dispatched tools stay on the left trunk with curved per-leaf branch elbows, while `Follow-up` rounds fork off into the lower-right branch column connected by a curved SVG branch stem.

## [0.2.10-a] - 2026-12-16

### Changed

- Restored true API-turn hierarchy in `parseStepsToModel`: tools stay under the `Thought` phase (`metadataIndex`) that actually dispatched them, while zero-thinking continuation API rounds (`thinkLen === 0`) render as distinct sibling `Follow-up · N tools` / `Direct · N tools` nodes rather than being forced into an earlier `Thought` block (and orphan execution steps only match phases sharing their `metadataIndex`).
- Added CSS Container Query adaptive multi-column tool layout (`@container` on `.agyloom-phase-node`) so parallel batches with 2+ tools automatically arrange into 2–3 compact columns when container width allows, while keeping expanded `.agyloom-tool-item[data-card-open="1"]` details cards spanning the full row (`grid-column: 1 / -1`).

## [0.2.9-a] - 2026-12-16

### Fixed

- Fixed parent-child hierarchy grouping in `parseStepsToModel` so silent follow-up `plannerResponse` tool batches (`thinkLen === 0`) and orphan execution steps attach directly beneath their preceding `Thought` phase instead of splitting out into standalone `• Parallel calls (N steps)` / `• Tool call` sibling nodes.

### Changed

- Gave every category chip in the top `.agyloom-icon-stack` persistent colorful styling (tinted backgrounds, category rings, and static official Google Gemini 4-color gradient spark for `thinking`) while preserving the rotating outer ring when running.
- Redesigned the completed `.agyloom-task-banner` line to show `Completed` plus a non-redundant breakdown (`N phases · Category ×Count`) instead of duplicating `Used N tools`.
- Replaced all per-step thinking and tool icons inside `.agyloom-chain-body` with the corresponding category multi-dot arrays (`.agyloom-dot-svg`), keeping them clean and static at rest and animated only while actively running.

## [0.2.5-a] - 2026-12-16

### Added

- Added the `collapseOnReply` preference and sidebar panel toggle (`输出正文时折叠思考链`) so thinking chains automatically collapse once all reasoning/tool steps complete and response prose begins outputting (while respecting manual user expand/collapse clicks).

### Changed

- Updated multi-dot loading indicators in `.agyloom-status-cluster` to use pure monochromatic dot cycling/orbit/bounce motion (`agyloom-dot-matrix-wave`, `agyloom-dot-chase-pulse`, `agyloom-dot-orbit-spin`, `agyloom-dot-bounce-wave`) with no rainbow color shifting.
- Replaced top header chip color animations with a clean rotating outer ring (`agyloom-stack-chip[data-running="1"]::after` via `agyloom-ring-spin`) while keeping the inner category icons static.
- Tightened vertical spacing and row height between tool calls inside thinking chains (`.agyloom-chain-body`, `.agyloom-phase-node`, `.agyloom-phase-children`, `.agyloom-tool-row`).

## [0.2.1-a] - 2026-12-16

### Changed

- Redesigned all active category status indicators in `.agyloom-status-cluster` as authentic multi-dot AI loading formations:
  - `thinking`: 3×3 dot matrix diagonal wave with Gemini prism color shift (`agyloom-dot-matrix-wave` + `agyloom-dot-prism-shift`)
  - `terminal`: 2×3 6-dot Braille loop spinner
  - `read`: 8-dot circular orbit chaser
  - `write`: 3-dot horizontal bounce wave
  - `mcp`: 7-dot hexagonal center-out ripple
  - `skill`: 5-dot diamond sparkle cross
  - `web`: 6-dot concentric staggered sweep
  - `agent`: 3-dot triangular wave cluster
  - `question` / `other`: 2×2 staggered dot matrix
- Removed all physical motion (`scale` / `rotate` / `translate`) from top header stacked chips and per-step tool/thinking icons — active top and step icons now animate purely via color & luminosity shifts (`agyloom-color-flow` / `agyloom-prism-flow`).

## [0.2.0-a] - 2026-12-16

### Added

- Replaced the plain static status dot in `.agyloom-task-banner` with a multi-kind animated AI status cluster (`.agyloom-status-cluster`):
  - Completed state displays a clean dual-ring checkmark micro-badge (`data-kind="done"`).
  - Active running tools render distinct category-specific animated indicators in real time (`thinking`: Gemini multi-color prism sparkle; `terminal`: blinking cursor block; `read`: GPT-style spinning radar arc; `write`: Grok-style alternating breathing orbs; `mcp`: counter-orbiting rings; `skill`: twinkling crystal star + satellite; `web`: concentric sonar ripple; `agent`: twin orbiting spheres; `question`: breathing alert ring).
  - Concurrent active categories (up to 4 distinct types + `+N` overflow pill) display simultaneously side-by-side with tooltips and a subtle live category summary (`· Terminal · Read`) beside `Working on your task`, falling back smoothly to Gemini Prism Sparkle during inter-tool gaps or final streaming text.

## [0.1.13-a] - 2026-12-16

### Changed

- Replaced bordered/filled cartoon-style row icons with Antigravity's native Material Symbols (`viewBox="0 -960 960 960"`) and solid official Gemini sparkle (`thinking`), removing square/circle box borders from `.agyloom-think-icon` and `.agyloom-tool-icon`.
- Added per-category active running animations directly on tool & thinking icons (`agyloom-prism-flow` + `agyloom-spark-breathe` on thinking, `agyloom-icon-write-sway` on write, `agyloom-icon-spin-slow` on web, `agyloom-icon-active-pulse` on terminal/read/skill/mcp/agent/question, including `status === 1 || 2`).

## [0.1.12-a] - 2026-12-16

### Improved

- Auto-collapsed already-answered native `ask_question` summary cards (`.rounded-xl` containing `[data-testid="ask-question-entry-readonly"]`) into compact clickable 1-line headers (`Answered ▾` / `Hide ▴`) while hiding duplicate cards inside replaced native tool blocks, preventing tall answered-question cards from obscuring the thinking chain.
- Excluded `[data-testid="ask-question-entry-readonly"]` from `containsFinalReply()` and smooth-stream text interception while keeping unanswered interactive question prompts 100% visible and interactive.

## [0.1.11-a] - 2026-12-16

### Fixed

- Fixed `.agyloom-header-row` (stacked icon chips, summary title, and filter controls) disappearing after toggling Official Mode -> Loom Enhanced Mode because `teardownLoomChains()` deleted `.agyloom-chain-root` DOM nodes without clearing cached `ts.headerSig` in `turnStates`. Added `headerRow.childElementCount === 0` defensive guard in `renderTurnChain()`.

### Changed

- Redesigned the full AgyLoom icon suite in Prism Duotone style (`terminal`, `read`, `write`, `skill`, `mcp`, `web`, `agent`, `question`, `other`, `filter`).
- Switched the `thinking` icon to Antigravity's official Gemini sparkle star silhouette with a flowing multi-color Google Prism gradient (`#4285F4` -> `#9B72CB` -> `#D96570` -> `#F4AF3A` -> `#34A853`) while streaming, settling cleanly when completed.
- Added category-matched tints and active running glow animations across both `.agyloom-stack-chip` and `.agyloom-tool-icon`.

## [0.1.9-a] - 2026-12-16

### Fixed

- Fixed native official thinking prose (`[data-testid="thinking-collapsible-content"]`) and native tool/thinking rows inside expanded `step-plan` containers remaining visible alongside AgyLoom after switching from Official Mode back to Loom Enhanced Mode.
- Excluded `[data-testid="thinking-collapsible-content"]` from `isMarkdownInsideThinkingOrTools` / `containsFinalReply` / CSS `:has([data-markdown-root])` checks, hid sibling native rows next to `[data-testid="step-plan"]`, and enforced `display: none !important` for native thinking triggers/content inside replaced turns.

## [0.1.8-a] - 2026-12-15

### Fixed

- Preserved Antigravity's native running steps checklist box (`[data-testid="step-plan"]`) and collapsed `X/Y steps` chip (`[data-testid="step-plan-chip"]`) inside replaced turns instead of hiding them with native tool blocks.
- Prevented premature "Done" / completed status in the top task banner while the agent trajectory is still running, waiting on pending steps/user input (`trajMeta.isRunning`, `trajMeta.status === 2`, `status === 1 || 2`, loading spinner), or finishing smooth-stream buffered reveals.
- Prevented viewport jumps to earlier conversation turns during hot-reloads, mode switches, height changes, conversation switches (`cascadeId`/viewport tracking), and native autoscroll clamping.
- Expanded `ask_question` protobuf extraction filtering to strip all alphanumeric `call_*` IDs alongside UUIDs.

### Changed

- Reverted all thinking-chain UI strings, verbs, durations, phase headers, and tooltips in `agy-loom.js` back to English.
- Bumped AgyLoom version to `0.1.8-a` (including the `0.1.4-a` `ask_question` interactive confirmation card fix).

## [0.1.3] - 2026-12-15

### Fixed
- Fixed non-updating turn header elapsed timer during active agent turns by tracking per-turn start/end timestamps in `turnTimingStore` / `respTimingStore` and detecting running steps (`status === 2`).
- Updated `.agyloom-header-meta` in place inside `renderTurnChain()` without rebuilding the header DOM on every tick, and kept `intervalId` polling active while running UI indicators are present.
- Synced `0.1.3` version across `agy-loom.js`, `package.json`, `plugin.json`, `mcp-entry.mjs`, `sidecars/panel/main.mjs`, `sidecars/panel/app.js`, and documentation.

## [0.1.2] - 2026-12-15

### Added
- Header version badge (`v0.1.2`), manual **Check for Updates** / **Apply Update** buttons, and **Auto Check & Update** switch in the Right Sidebar Control Center (`sidecars/panel`).
- Zero-dependency GitHub Releases updater in `sidecars/panel/main.mjs` with SemVer comparison, `SHA256SUMS.txt` verification, `runtime-state.json` preservation, and live CDP resync.

### Fixed
- Synced `sidecars/panel/main.mjs` `resolvePortFile()` fallback across Windows/macOS/Linux and aligned injected UI `version` in `agy-loom.js` to `0.1.2`.

## [0.1.1] - 2026-12-15

### Fixed
- Fixed light-mode contrast regression in `agy-loom.js` (`syncTheme()` now probes ancestors/containers for an opaque background with `alpha >= 0.85` instead of treating transparent `rgba(0, 0, 0, 0)` on `document.body` as dark mode, and watches `style` mutations + cleans up `--agyloom-surface` in `destroy()`).
- Fixed sticky header and long-thinking bottom scroll-fade backgrounds in `agy-loom.css` to use theme-aware `--agyloom-surface` (`#ffffff` in light mode, `#13151a` in dark mode) instead of mismatched `--background` fallbacks.

### Changed
- Bumped `package.json`, `plugin.json`, and `mcp-entry.mjs` fallback version to `0.1.1` and updated release archive examples in `README.md` and `README_zh.md`.

## [0.1.0-a] - 2026-12-15

### Added
- Initial public alpha release of **AgyLoom** zero-dependency Antigravity UI plugin.
- Two-row sticky header with category summaries, `[≡]` Tools-Only filter, and `Skill`/`MCP` quick-jump badges.
- Multi-level vertical guide rails for structured thinking chains, compact long-thought viewports, and child tool-call trees.
- Length-adaptive `requestAnimationFrame` smooth streaming reveal without scroll hijacking.
- Right Sidebar Control Center (`Sidecar`) for live AgyLoom / Official UI switching and telemetry insights.
- Zero-tool MCP stdio host (`mcp-entry.mjs`) supervising `injector.mjs` via local CDP without modifying `app.asar`.
- Bilingual documentation (`README.md` and `README_zh.md`), `CONTRIBUTING.md`, GitHub Actions CI & automated release packaging, and Issue/PR templates.
- `--uninstall`, `--help`, and `Node.js >= 22.0.0` preflight checks in `install-plugin.sh`.

### Fixed
- Fixed broken `built--ins` HTML badge markup in `README.md`.
- Guarded against unexpanded `${PLUGIN_DATA}` placeholder strings in `mcp-entry.mjs` and synced fallback version to `0.1.0-a`.
- Fixed cross-platform fallback in `injector.mjs` `resolvePortFile()` when `DevToolsActivePort` does not exist yet at startup, and guarded `fs.watch` when the port directory is missing.
- Aligned `package.json` and `plugin.json` versions to `0.1.0-a`.
