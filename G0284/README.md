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
