# Underscore style guide

Use the [design principles](DESIGN_PRINCIPLES.md) when choosing features. Use this guide when arranging a screen, labeling a control or reviewing a change. Start by naming the effort the change removes.

## Arrange controls around listening

Leave the space between the compact player and the bottom tray empty. Omit the separate brand heading on the player. Place one overflow menu beside the sound name for Customize sound, Share and eligible quick assignments. Keep Play and Stop side by side when labels fit. Keep volume and the timer close to the quick sounds. Let content scroll when space is short.

Give the player one reading order on a phone or a wide browser. Keep the column comfortably narrow. Allow roughly 16–20 dp of side space on phones. Use spacing and light separators to group tasks. Avoid panels inside panels, large blocks of instructions and decorative animation.

| Place | Show first | Available on request |
| --- | --- | --- |
| Player | Current sound, state, Play or Pause, Stop, quick sounds, app volume and timer | More sounds, customization, sharing and settings |
| Dedicated mode | Large playback controls, timer and a visible exit | Return to the ordinary player for secondary tasks |
| Customize sound | Effective sound and a way to save or revert | Comparison method, filter detail, EQ and live spectrum |
| Sound Lab | A new neutral white layer, Preview sound, Start over, Save as new, Share and Use sound | Keep Preview sound reachable above navigation. Put Use sound guidance in help. |
| More sounds | Saved sounds first, then built-in sounds. Each row has a tappable name and overflow menu. | Edit and Share for both. Selection, backup and management for saved sounds only. |
| Share | Current code and consequences of sharing | QR, importing and exact recipe data |
| Android settings | Current effect and presets | Individual controls and further explanation |

Use a bottom tray with four labeled icons in order. Player, More sounds, Sound Lab and Settings each show a separate screen. Give the active destination a heavier label and an accessible selected state. Keep privacy and quick sound assignments in Settings. Preserve a direct route to Player. Dedicated mode keeps its own visible exit.

Offer Make quick sound in player and library menus only when the exact recipe is absent from all three assignments. Show all three button numbers and names plus Cancel before changing a button. Ask for a name before saving a custom mix. Cancellation keeps every assignment unchanged.

Compare edits with the sound at entry or the last successful save. Confirm before dropping changes on Back, navigation, reset or replacement. Offer Keep editing and Discard changes. For live customization also offer Keep changes so the player can keep the mix without overwriting a library entry. Preview follows changes through the existing player and ends on exit or backgrounding. Respect interruptions and the existing deadline.

Give each numbered layer and Whole mix matching full-width, high-contrast heading bars in both editors. Make heading bars collapsible. Initially expand only Layer 1. Add layer opens the new layer and closes the previous automatically opened layer. A manually expanded layer stays open until manually closed during that edit session. Keep the nested Layer effects and Whole mix independently collapsible. Put Whole mix after Add layer. Both scopes offer graphic EQ, parametric bands and slow pulse with help that identifies the affected sound.

In Sound Lab, use the title’s information button for a starting example. Put help beside color, layer controls, each filter and stereo slider, EQ controls and pulse settings. Describe the audible result, which direction to move and whether it affects one layer or the whole mix. Keep the same explanations in Customize sound for shared controls. Keep web/lab-help.mjs and LabHelp.java aligned through the browserParity test.

Each quick button plays one preset or saved sound. Place a small **Quick Sounds** heading above the three buttons. Align the … button to the end of that line, label it **Edit quick sounds** for assistive technology and open the assignment controls directly. Use the same assignment controls as Settings and leave playback and the timer unchanged. Keep quick buttons at equal height with one line of text and a trailing ellipsis when needed. Keep the full label available to assistive technology. Offer a single reset in Settings. Preserve assignments across renames and revert only affected buttons after deletion.

Give buttons on the same line equal widths. Keep icon and text buttons in equal columns even when their padding differs. Wrap labels, move buttons to another line or stack the group when space is tight. Keep Play wider than Stop on the player so the main playback action is easy to find.

Give Play the strongest visual weight. Keep Stop distinct and reachable. Combine timer state with the control that changes it. Label quick actions clearly when they can start audio. Show the output route and interruption reason when available. A changing timer should never take keyboard focus.

## Show what is active

Use radio buttons for a group of alternatives. Playback and Privacy each allow one exact preset at a time. Label the current result above the choices and summarize the effective values. A custom combination leaves every radio empty. A closest match is a reference only. Refresh the selection as soon as an individual setting changes, including when a slider returns to an exact match.

Use switches for independent on/off choices. Display the current value and a down arrow for a menu. Give disclosures a Show or Hide label. Use an explicit removal verb when an action discards values, as with graphic EQ gains. Keep warnings about data loss, speaker playback and privacy in the decision path.

Place a small circled i next to a setting that benefits from explanation. Give it a separate 48 dp or CSS pixel target and a distinct About label. Open a dialog with the setting name and a plain description of the consequences. Closing help preserves the choice, focus and any running timer. Check by tapping the label, tapping the icon, dragging a switch and cancelling a confirmation.

## Share from the sound in view

Place a quiet **Share** action beside each assigned quick sound and import preview. For built-in and saved sounds, put Share in the row menu. Make the name fill the available row width. Tapping it chooses that sound. The menu and backup checkbox have separate targets and leave playback alone. Keep the row’s backup independent of checked sounds. Keep Save current sound and Restore sounds from backup file in the menu beside Saved sounds, even with an empty library. Explain storage when naming a sound and explain the backup before opening the picker. Keep the Select all menu for selected exports. Give repeated actions a screen reader label that includes the sound name. Keep the player uncluttered by grouping quick sounds under its existing Share action. Keep Share in the dedicated player menu and beside both editor titles.

Open **Share sound** as a modal. Use an overlapping-sheets icon beside the code and another beside the web player link when available. On the web, also show the code and copy icon in the player header and incoming sound preview. Keep each target at least 48 dp or CSS pixels. Give the actions distinct screen reader labels. Copy the full value even when the display wraps or clips. Use the connected-dots share icon for the system action. Label it **Share web player link** for assistive technology and tooltips, or **Share sound code** when the link is unavailable. Keep importing separate from outgoing values.

Use the exact recipe in that context. A saved entry shares its stored version even while the listener edits a copy. The editor shares current adjustments. A preview needs no import or playback. Keep the name in the interface only. Show the copying limits and offer Copy, QR and sharing. Closing a sharing dialog should leave the source, selection, playback and deadline intact.

## Use plain, neutral words

Use Underscore as the working display name. Keep the underscore in the mark. Use familiar verbs and sentence case. Keep names exactly as entered. Avoid praise, warnings based on taste and promises about health or sleep.

| Situation | Example wording |
| --- | --- |
| All layers muted | All layers silent |
| No timer | Until stopped |
| Applying an import | Loading stops playback. Press Play when you’re ready. |
| A failed file check | Invalid or oversized file. No changes made. |
| Sharing | Anyone with the code can recreate this sound. Copies cannot be revoked. |
| Immediate change | Settings saved |

Use a brief confirmation for a completed change when its effect is hard to see. A slider’s visible value usually suffices. Put failures where the person can recover. Avoid interrupting a listener for routine success.

## Keep consequences in sight

Before saving in a browser, explain profile access and clearing site data. Before export, show what is selected, whether names travel and that other people or providers can retain readable copies. Before importing, show the sound or library and explain playback or conflict handling. Let the person inspect raw values separately.

Show effective privacy settings even when individual switches are closed. Explain platform limits beside the affected decision. Use [Privacy](PRIVACY.md) to check the wording. Keep controls reversible. Say when a change affects only future copies.

## Explain a comparison on request

Use an underlined **How sounds are compared** control beside the result. Match the dialog title to the control. Explain that a one-step and a ten-step change to the same field each count once. An inactive layer can remain in a code without affecting the comparison. The first tied preset wins. A closer match by settings need not sound closer on a particular device.

Make the explanation scrollable at large sizes. Give it a **Close** action and support Back or Escape. Return focus to the opener with the edit, timer and scroll position intact.

## Typography, color and access

Use local serif for the name and major titles. Use system sans serif for controls, small headings, values and explanations. Reserve monospace for codes. Forum and Lato are the reference pairing. Use installed system fallbacks and keep the site self-contained.

| Role | Light | Dark |
| --- | --- | --- |
| Surface and text | `#EEF7F4` / `#183F38` | `#081B18` / `#DCEFE9` |
| Primary action and text | `#347567` / `#EEF7F4` | `#9DCEBF` / `#183F38` |
| Secondary surface | `#DCEFE9` | `#0D2722` |
| Secondary text | `#55716A` | `#9CB9B1` |

Keep the fixed sea-glass palette in system, light and dark modes. Black uses a black background with dark-mode text. Keep the mark dark `#183F38` on pale `#DCEFE9` across themes. Use labels as well as color for state. Preserve visible keyboard focus, 48 dp or 48 CSS pixel targets and text scaling. Wrap rows or stack controls before labels clip. Check the last scrolling item with system bars visible.

## Review a complete interaction

Try first use and a return visit. Play, pause, change sounds with a timer running, then stop. Open an explanation by keyboard and close it. Rotate mid-edit. Try a long saved name, a silent recipe and a malformed code. Cancel a restore and check the original library. Test each theme on a narrow screen and reopen the browser offline. Record what was actually tested in [Verification](VERIFICATION.md).
