# G0284 — EcoSort Plant (Recycling Center)

Single-screen 2D waste-sorting simulation built with HTML5 Canvas and vanilla JavaScript.

## Controls
- **Pointer**: Drag waste items from the conveyor belt into the matching processing stream bin (**Plastic & Metal**, **Paper**, **Organic**, **E-Waste**).
- **Keyboard**: Press `1`–`4` to route the frontmost item on the belt into the corresponding stream; press `R` (or click **Retry**) to reset.

## Level 1 Playthrough & Verification Log

| Step | Input / Action | Expected / Observed Behavior |
| --- | --- | --- |
| Fresh load & Start | Open `index.html`, click **Start Simulation** | Overlay hides, conveyor starts in low-hazard intro (`beltSpeed = 68`), `Bottle` (`x: 120`) and `Newspaper` (`x: 280`) appear, HUD shows `Goal: 0 / 10`, `Score: 0`, `Time: 0.0s`, `Lives: 5`. |
| First hint | Observe first item before sorting | `"Drag to matching bin or press 1–4"` hint renders above the first item; end-of-belt hazard zone remains inactive. |
| Incorrect action | Drag `Bottle` into **Paper** (or press `2`) | `Wrong Bin!` popup appears, `Lives` decrements (`5 -> 4`), `Streak` resets to `0`, hint remains until a correct sort. |
| Restart (`R` / **Retry**) | Press `R` (or click **Retry** after shift ends) | `resetGame()` restores `Goal: 0 / 10`, `Score: 0`, `Time: 0.0s`, `Lives: 5`, resets all 4 bin counters to `0`, and restores the opening belt arrangement. |
| Complete winning sequence | Sort 10 items into their matching streams (`1`–`4` or drag-and-drop) | First correct sort removes the hint (`firstSortDone = true`) and activates the hazard zone; sorting 10/10 triggers **Level 1 Complete** with `"Sorted 10/10 items into their correct processing streams."`, freezes the HUD readout, and offers **Retry** / `R`. |

*(Note: `chrome_devtools` and `node` were not available in this session's environment, so live browser execution was not run automatically.)*

## Level 1 & Level 2 Regression Checklist

| Check | Scope | Expected Behavior | Status |
| --- | --- | --- | --- |
| L1 → Next → L2 → Play Again | Full stage sequence | L1 win shows **Next Level**; L2 win shows **Play Again** which restores L1 (`startLevel(1)`). | Unrun in browser (no DevTools) |
| Keyboard (`1`–`4`, `R`) & Pointer | Input parity | Both call `routeItemToStream(item, bin)`; `R` / **Retry** resets current stage. | Verified in `interaction.test.js` (static) |
| Boundary cases | Bin edges & `blur` | Dropping outside `bin.x..bin.x+bin.w` returns `null`; `blur` clears `heldKeys` and active drag. | Verified in `interaction.test.js` (static) |
| Failure states | L1/L2 lives = 0, L2 timer = 0 | Shows exact failure reason, freezes HUD, **Retry** resets current stage. | Unrun in browser (no DevTools) |
| Three consecutive restarts | `startLevel` / `R` | Clears transient `items`, `particles`, `popups`, `shiftPhase`, and never adds another `requestAnimationFrame` loop. | Unrun in browser (no DevTools) |

## Static Release Notes
- **Paths & Assets**: Uses relative paths (`style.css`, `game.js`) in `index.html`; no debug overlays or external dependencies.
- **Winning Steps**:
  - **Level 1**: Sort `10 / 10` items into matching streams (**Plastic & Metal**, **Paper**, **Organic**, **E-Waste**) before losing `5` lives, then click **Next Level**.
  - **Level 2**: Sort `15 / 15` items within `45.0s` while tracking shifting stream bins after each `WARNING` phase, then click **Play Again** to return to Level 1.
- **AI Assistance & Team Changes**: Built iteratively with AI assistance across layout, scene art, interactive objects, unified controls, Level 1/2 rules, motion feedback, Web Audio cues, and regression documentation.
- **Open Issues**: Live browser/DevTools and `node` test execution were not run in this session's environment; verify locally by opening `G0284/index.html` in a browser.
