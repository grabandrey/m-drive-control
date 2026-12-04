# M Drive 0.9.1

Native rooted BMW MGU app for iDrive 7 and iDrive 8: four MHD map slots (1: 650 HP, medium burbles · 2: 650 HP, low burbles · 3: 550 HP, OEM burbles · 4: 460 HP, OEM burbles), OEM/open/closed exhaust flaps, max cooling On/Off, a full-width horizontal RPM instrument with M-color accents and four round temperature gauges: engine oil, coolant, gearbox oil and intake air. Touch and iDrive controller input. Celsius/Fahrenheit and 7,000/8,000 rpm scales.

The current preview uses a motorsport layout: RPM only (no speed gauge), a full-width horizontal tachometer at the top, and round engine-oil, coolant, gearbox-oil and intake-air instruments beneath it. A fifth gauge shows turbo pressure in bar from the read-only sport-display signal, converted using the vehicle’s pressure-unit setting. Unknown units, invalid/stale data and constant placeholder signals show `--`. Demo boost is simulated. Controls have transparent faces with only a lower rail; selection and press feedback use a red bottom-border glow. Each map tile shows its slot number, power and burble level (three bars: red for max, one blue for low, none for OEM); the map group is the widest of the three. The map controls retain a request status beside their heading: sending, DME accepted after a matching positive echo, not confirmed, or demo (not sent). DME acceptance is not active-map readback. Numeric readouts use the bundled Ubuntu font instead of segmented vector digits. Both instrument-design settings use this layout; iDrive 7 selects a white live RPM band and iDrive 8 selects M light blue. Existing control behavior is unchanged.

## Preview

From this folder run `node kit/tools/emu.js andrei_mdrive --port 8077` and open http://localhost:8077. Python 3 and Node are needed; no BMW SDK is needed for offline preview. The emulator starts in demo mode. Its manual signal controls can exercise idle, high RPM and temperatures. Vehicle commands cannot leave demo mode.

## Install with MGU Store

The release ZIP is a **source repository**, not a prebuilt `.mgu` or `.tgz` application. Extract `release/m-drive-0.9.1-source.zip` at the root of a USB stick. The resulting file must be `mgu-repo/m-drive/mgu-repo.json`.

On the rooted unit with [MGU Store](https://github.com/robertnisipeanu/mgu-store) already installed, open its USB page and install **M Drive**. The Store builds against that unit's BMW SDK, installs the declared GPU renderer/controller dependencies, and generates the applicable ID7/ID8 interfaces. Follow its restart prompt (ID8 installs take effect at the next head-unit start).

Open M Drive. Live vehicle data is the installed default; controls are disabled until Settings > Vehicle controls > MHD+ DME. This requires an MHD+ equipped DME with the corresponding live features. This app switches existing map slots; it does not flash or supply maps. Opening the app never issues a control command. Choose a slot or control explicitly. No commands are replayed on reconnect or restart.

## Status and limitations

- The native renderer is paced by display refresh, targeting 60 fps. Latest 0.3.0 isolated headless-emulator check: 53–56 displayed fps, roughly 0.05–0.09 ms drawing-command CPU time. The earlier 0.1.0 layout reached 60 fps. **A sustained 60 fps for the revised skins has not been verified on a head unit.** Cached dial face, smoothed needle, limited numeric refresh. Software fallback runs at 10 fps and uses the native bottom buttons; Next page selects maps, flaps or cooling.
- The control protocol does not provide active-map readback. MHD has a Current Map logging parameter, but no compatible vehicle-specific decoder is included in this release. Controls start unknown, show only the last DME-accepted value, and clear that value after a failed/ambiguous command or link/settings change. An acknowledgement does not prove physical flap position or cooling behavior. External changes are not detected without a validated feedback profile (see below).
- Cooling On requires a live RPM sample above 500 rpm. RPM expires after 5 seconds, temperature after 30 seconds. Getter polls every 2 seconds keep unchanged signals fresh; unavailable/invalid values display `--`.
- MHD wire controls derive from the MIT upstream kit. Map switching was reported working upstream on MG1. Its cooling-On byte was inferred from a damaged capture; cooling and flap behavior **require validation on the intended vehicle**. No alternative ECU writes are attempted if a command is rejected.
- ID7 and ID8 UI definitions are generated and the app is declared for both, but installation, firmware compatibility, SOME/IP signals and DME behavior have **not been tested on physical ID7 or ID8 hardware**. The offline emulator does not emulate UDS or the complete ID8 HMI.
- No car connection or deployment has been attempted. Vehicle model/year/engine, software level and MHD version remain to be supplied for vehicle validation.

## Checks and packaging

```
node kit/tools/test_mdrive.js
node kit/tools/test_mdrive_boost.js
python3 kit/tools/build.py --preview-only andrei_mdrive
node kit/tools/emu.js andrei_mdrive --port 8077
# Optional, while emulator runs, with Playwright/Chromium installed:
PLAYWRIGHT_MODULE=/path/to/playwright node kit/tools/check_mdrive_browser.js
python3 kit/tools/package_mdrive.py
```

`dist/andrei_mdrive` is an **offline preview only**, never install it. To build a regular `.tgz`/`.mgu` locally, obtain `oap-sdk` from your own unit per the upstream README, then run `python3 kit/tools/build.py andrei_mdrive`. The USB source route does this on the car through the Store.

Built on [MGU App Kit](https://github.com/cauliflowermossgrape/idrive7-apps), revision `422957a85461826c1e8654d37c8ec66a94849f9c`. App/runtime MIT; renderer and its WebAssembly engine GPL-3.0-or-later with sources and notices included. See `apps/andrei_mdrive/NOTICE` and `kit/renderd/LICENSE`. Unaffiliated with BMW and MHD.

## 0.2.0 cluster and temperature update

Original vector artwork based on the geometry of [BMW G87 press photograph P90481844](https://www.press.bmwgroup.com/deutschland/photo/detail/P90481844/the-all-new-bmw-m2-interieur-10/2022). Blue speed scale, red RPM scale, gear readout, four smaller angular temperature gauges; all controls below the instruments. This is an adaptation, not BMW's original cluster software. The reference photo is not bundled.

Gearbox: read-only EGS address 0x18, DID 6000, raw minus 40 °C, from the kit's G22-tested candidate. The unconfirmed DA12 candidate is deliberately unused. Intake: DME 0x12, F40F or OBD 01/0F, raw minus 40 °C. This is intake air temperature, not an assertion of a post-intercooler sensor. No DME/EGS writes are used for temperature acquisition.

Temperature diagnostic reads run every 5 seconds only while the dashboard is visible and demo is off. Three consecutive failures back off to one attempt per minute; missing/rejected readings show --, and samples expire after 20 seconds. Manual gearboxes and unsupported EGS variants may not expose gearbox oil temperature. Validate scaling against the intended car. Demo gearbox/intake values are simulated and never used as live data.

## 0.3.0 skins and map-feedback integration status

Settings > Instrument design selects **iDrive 8 - G87** or **iDrive 7 - G80**, independently of head-unit generation. ID8 uses the angular blue/red scales; ID7 uses white curved shoulders with red live bands. Custom squared vector numerals and slanted M-style selectors replace the original round dial and rectangular controls. These are reference-based recreations adapted to the app, **not pixel-identical copies of BMW firmware, fonts or assets**.

[MHD's official instructions](https://mhd-tuning.atlassian.net/wiki/spaces/MFS2/pages/11763743) confirm a Current Map logging parameter and that the cluster RPM indicator displays the selected slot while in the map menu. The RPM indicator also serves other live-menu pages. Normal engine RPM or a cruise/stalk press does not establish the selected map.

`map_feedback.js` separates verified active-map samples, menu selection previews, and last requested maps. Active feedback wins over an app command and expires after 5 seconds. Cluster RPM is decoded only with an explicit fresh map-menu/page gate; it remains a selection preview, never a confirmed applied map. This logic is unit-tested.

**Real vehicle synchronization is not enabled in this bundle.** No verified G-series Current Map signal/ROM profile or cluster-menu signal mapping has been obtained. The UI therefore says Live map unavailable or Last request; it does not pretend the last accepted command is a live read. The older N54 I8A0S memory definition found in pymhd was not reused for a G-series DME.

To complete it, identify the car's model/year/engine, MHD build and DME software, then capture the live Current Map parameter while changing all four slots using the cluster controls. For SOME/IP integration, a validated `config.mapFeedback` profile provides `verified: true` and `signals` entries with `iface`, `field`, `instance`, `activePath`, and optional `zeroBased`. Those interface/field names must also appear in app.json signals permissions. A coherent cluster-menu event can additionally provide menuPath/menuActiveValue, pagePath/mapPageValue and rpmPath/rpmFactor. No guessed identifiers are bundled. A diagnostic rather than SOME/IP source still needs its vehicle-specific reader implemented after capturing that protocol.

Additional test: `node kit/tools/test_mdrive_telemetry.js` covers stale/invalid temperatures, stopped polling, backoff, external active-map changes, invalid slots, menu gating and demo isolation.

## 0.5.0 map tiles

The four map buttons are now tiles that say what each slot holds: **1** 650 HP, max burbles · **2** 650 HP, low burbles · **3** 550 HP, OEM burbles · **4** 460 HP, OEM burbles. The burble level is shown as three bars and a coloured label (red max, blue low, grey OEM). The map group takes the left half of the control row; exhaust flaps and max cooling sit to its right. The native bottom buttons in the software fallback read `650 HP Max`, `650 HP Low`, `550 HP OEM`, `460 HP OEM`. The slots and the commands sent are unchanged; the table lives in `apps/andrei_mdrive/maps.js`.

## 0.5.1 layout

The control row moves up: section headings at 380 and 50 px tiles at 390-440, so the buttons end about 70 px above the bottom of the page instead of touching it. Every control is now a tile with a faint face, a lower rail and the red underglow when selected; flap and cooling labels are 22 px. The temperature gauges are smaller (ring radius 62 instead of 78) and sit a little higher, with the value at 40 px and the gauge names at 18 px, which leaves clear space between the gauges, the RPM scale and the controls. The status line under the controls sits clear of the tiles.

## 0.5.2 sliding pill

Each control group (maps, exhaust flaps, max cooling) is a segmented control: a dark pill-shaped track with its options side by side, and a red pill behind the selected one. Selecting another option slides the pill there (a spring, about a third of a second, at the display's frame rate); when the state becomes known the pill fades in where it belongs, and it fades out when the state is cleared (reconnect, settings change, failed command). Text on the pill turns white, including the map's burble label and bars. A map requested but not yet confirmed shows a dim pill outline. The kit's press flash and controller focus ring are pill-shaped to match. In the software fallback (10 fps) the slide is coarser.

## 0.6.0 bigger controls, map pill on the car, status popup

- The map group now gets the red pill on the car too: it follows a verified live map read-back when one is configured, otherwise the map the DME accepted (before, it followed only the read-back, which no bundled profile provides, so on the car the map pill never showed). A map being sent shows a pill outline.
- All controls are bigger: 64 px tiles (were 50), option labels at 27 px, map power at 32 px and burble labels at 15 px. They end about 65 px above the bottom of the page; the gauges move up 6 px to make room.
- The status line under the controls and the status beside MHD MAP are gone. Status now appears as a popup in the top left: it slides in when the status changes (sending, DME accepted with the map's power and burbles, not confirmed, errors), goes away after 10 seconds, and has a close button to dismiss it at once. In the software fallback it has no close button and just times out.

## 0.6.1 glass RPM bar

The RPM bar is drawn as a glass tube: a bevelled dark rim lit along its lower chamfer, a recessed track (darkest under the top rim), and a fill shaded top to bottom like a rounded surface (pale highlight, saturated middle, deep lower edge) in M light blue (iDrive 8 skin) or white (iDrive 7 skin), turning red past the redline minus 1,000 rpm. Light spills a little into the track ahead of the white leading edge and reflects on the floor under the bar. A glass gloss covers the upper half with a sharp specular streak near the top and a faint second reflection low down. The rim, track, scale and gloss are cached layers; only the fill, its glow and the edge are drawn per frame (about 50 flat shapes).

## 0.6.2 a 3D RPM block

The RPM bar is now a solid block drawn in oblique 3D: a front face shaded like a rounded surface, a top face receding 30 px right and 15 px up (lit from the front edge, darker towards the back), and an end cap on the right where the fill stops, so the fill reads as a lit glass bar inside a smoky glass block. The block casts a shadow on the floor below it; the fill throws coloured light on the floor and into the empty glass ahead of it; a white edge outlines the fill's front and top. The glass gloss, specular streak and low reflection stay, with a faint sheen on the top face. Solid shading rows overlap by a pixel so no seams show; translucent glass rows do not overlap, so they do not add up into stripes. `× 1000` moves up to clear the top face.

## 0.6.3 map numbers in the pills, details above

The map pills now say only the slot number (1-4, 32 px). What the selected map holds is shown on the MHD MAP heading line, right-aligned over the map group: power (`650 HP`), the burble level as three bars, and its name (`MAX BURBLES` red, `LOW BURBLES` blue, `OEM BURBLES` grey). While a map is being sent its details show dimmed; once the DME accepts it they light up. With no map known the line is empty. The fallback's native buttons keep the longer labels (`650 HP Max` ...).

## 0.6.4 a rounded glass tube

The RPM bar is now a rounded glass tube instead of a slanted block: a capsule with round ends inside a bevelled rim (lit on top), its inside darkest under the rim and lifting towards the bottom, the redline zone tinted red. The fill is a round-ended capsule inset 3 px, shaded like a cylinder: a bright highlight near the top, the colour through the middle, deep underneath and a thin rim of reflected light along the bottom edge; past the redline minus 1,000 rpm it turns red. Light spills softly into the glass ahead of the fill and onto the floor below it (blue or white, red under the redline zone). A gloss over the upper half, a specular streak near the top and a faint reflection low down sit over everything; the tube casts a soft shadow. Rim, inside, scale and gloss are cached layers.

## 0.7.0 full width, bigger gauges, segmented RPM bar

- **Full width.** In the full-screen layout the kit now tells the page how wide the screen's content area is in page units (`cv.span`, `kit/runtime/display.js`); on a screen wider than the page (iDrive 8's 2880 x 764 area, where the page was scaled to fit the height and left about 300 px empty at each side) M Drive lays everything out edge to edge, 34 px in from each side. Elsewhere (standard layout, software fallback) it uses the page's 1600 px as before.
- **Controls on the bottom.** The control row sits 14 px above the bottom of the screen, using any room below the page; no empty band is left under it. The three groups share the full width: maps 46 %, exhaust flaps 25 %, max cooling the rest.
- **Bigger gauges.** The gauges are back to full size (ring radius 76, value 50 px, names 19 px) and grow with the room between the RPM scale and the controls, up to 1.5x, centred in it; they spread evenly across the full width.
- **RPM bar in a motorsport cluster style.** A row of slanted segments, 250 rpm each; lit segments M light blue (iDrive 8 skin) or white (iDrive 7 skin), orange from 2,000 rpm before the redline and red for the last 1,000, the segment the rpm is in lit partly; each lit segment has a bright top edge and a deeper foot. Unlit segments show their zone's colour dimly. A thin progress line under the bar in the same zone colours ends in a white tip; numbers every 1,000 rpm in the zone colours. At 150 rpm below the redline the lit segments flash red and white as a shift light. Unlit segments and the scale are one cached layer.

## 0.7.1 a head-up display style RPM bar

The segmented bar is replaced by one in the style of a head-up display (original vector drawing, the bundled font): a slim 10 px line across the full width, a slanted tick rising from it every 1,000 rpm, the even thousands in 30 px numbers below (the last 1,000 rpm's in red). The end of the line carries a yellow band (the first 250 rpm from 1,000 below the redline) and then a red one. The lit part of the line is M light blue (iDrive 8 skin) or white (iDrive 7 skin), turning yellow and then red as it enters the band, with a bright top edge, a soft glow round it and a white end; ticks it has passed light in their zone's colour. At 150 rpm below the redline the line and its ticks flash red and white as a shift light. The unlit line, band, ticks and numbers are one cached layer.

## 0.7.2 the pill moves on confirmation; a bigger popup from the top

- A control's last confirmed state now stays while a command is in flight (`control.js`): the red pill stays on the current option, the pressed one shows the pending outline, and the pill slides over only when the DME's matching acknowledgement arrives. Before, the state was cleared at the press, so the pill faded out and back in. A failed or unconfirmed command still clears the state (the pill fades out), as before.
- The status popup is larger (70 px high, 23 px text, a 46 px close button) and drops in from the top of the page, from under the header, instead of sliding in from the left; it goes back up when it times out or is closed. It starts from above every time it opens.

## 0.7.3 map 1 medium burbles; a bigger map readout

- Map 1 is now 650 HP with **medium** burbles (was max); map 2 stays 650 HP, low burbles. `maps.js` gains the medium level (two of three bars, orange); the fallback's native button reads `650 HP Med`.
- The readout over the map group is larger and simpler: the power at 36 px with a small `HP`, a hairline, then three rising rounded bars and the burble name at 20 px in the level's colour (red max, orange medium, blue low, grey OEM). The gauges leave it a little more room.

## 0.7.4 the rpm as a block, a warm-up shift band

- The rpm is now a solid slanted block from 0 to the current rpm, as tall as the ticks (they lean the same way), with a white slanted needle just past its end, in the style of a head-up display; the line, ticks and numbers stay. The block is M light blue (iDrive 8 skin) or white (iDrive 7 skin), yellow and then red where it reaches into the shift band, with a brighter top, a deeper foot and a soft glow; it flashes red and white as a shift light at 150 rpm below the redline.
- The shift band (yellow for 500 rpm, then red to the end of the line) follows the engine oil temperature like a warm-up limit: it starts at 3,500 rpm with oil at 40 °C or colder and moves up linearly to 1,000 rpm below the redline at 90 °C (rounded to 250 rpm); with no oil reading it shows the warm position. This is a visual guide drawn by the app, not a limit read from the DME.

## 0.7.5 a red rpm block

The rpm block is red instead of M light blue on the iDrive 8 skin, like the head-up display; it still turns yellow where it reaches into the shift band (red beyond it). The iDrive 7 skin keeps the white block.

## 0.8.0 the rev limit from the DME (once its signal is verified), and a finder for it

The cluster's variable rev limit (lower while the engine is cold) comes from the DME. No public or bundled source names the signal that carries it on a G-series car, and this app bundles no guessed identifiers, so 0.8.0 adds the means to find and use it:

- `rpm_limits.js` reads the limit from a **vehicle-verified profile** in `app.json` `config.rpmLimits` (the interface and field must also be listed under `signals`):
  `{ "verified": true, "iface": "...", "instance": "1", "field": "...", "limitPath": "member.path", "warnPath": "member.path" (optional), "factor": 1, "offset": 0 }`.
  `limitPath` is where the red zone starts; `warnPath` where the yellow pre-warning starts (default 500 rpm earlier). Values outside 1,000-12,000 rpm are ignored; a value older than 5 s, demo mode or no profile fall back to the estimate.
- Without a profile (as shipped) the band is **estimated from the oil temperature** as in 0.7.4 (yellow from 3,500 rpm when cold up to 1,000 below the redline at 90 °C, red 500 rpm later). A small label under the header says which it is: `REV LIMIT FROM DME`, `REV LIMIT: WAITING FOR DME` (profile set, no value yet) or `REV LIMIT ESTIMATED FROM OIL TEMP`.
- **Settings → Rev limit signal finder → On** replaces the gauges with a list of the fields in the head unit's own SOME/IP catalog (`/etc/oap/someip/someip-interfaces.json`, the one BMW's installer uses) whose field or member names look like a rev limit, warm-up limit or shift light (up to 40, as `interface  field.member`). A photo of that screen is enough to pick the candidates; the next step is to list them under `signals`, watch their values while the engine warms up, and write the verified profile.

## 0.8.1 the S58's red line

Without the DME's own limit (no verified `config.rpmLimits` profile, as shipped; demo; a stale value) the band now uses the G87 M2's S58 standard instead of the oil-temperature estimate: yellow from 6,700 rpm, red from the 7,200 rpm red line (never above the scale's top). The shift light flashes from 150 rpm before the red line (7,050 rpm) rather than before the scale's top. The label under the header reads `RED LINE 7,200 RPM · S58` (or `REV LIMIT FROM DME` once a verified profile supplies it). The finder and the profile support from 0.8.0 stay.

## 0.8.2 a bigger, frosted status popup

The status popup is bigger (96 px tall, 28 px text, a 60 px close button) and frosted: what is under it is blurred and tinted, with a faint top sheen and a light hairline edge. The renderer has no blur of its own, and mgu-render's own dialect shows no pixel pictures, so the frost is made from the page's own draw ops: those under the popup are drawn again, clipped to it, as the average of 24 copies shifted round a 10 px circle (`apps/andrei_mdrive/blur.js`; only the CLIP, ALPHA and XF ops, so it works on every renderer). In the software path the canvas's pixels under it are blurred instead (three box passes), corners kept outside the rounded edge.

## 0.8.3 MHD state kept over restarts, a read-back probe, a clearer popup

- **MHD has no read-back.** Its UDS commands only echo; nothing published reads the active map, the flap mode or max cooling back from the DME (MHD's own app logs a "current map" through its proprietary logger). So M Drive keeps what the DME last **confirmed** (its echo) for the map and the exhaust flaps in `data/mhd-state.json`, and shows it again after the app or the head unit restarts, with an orange `· LAST SET` beside the group's heading until a new command is confirmed. A failed or unanswered command forgets that control's state (unknown). Max cooling is not kept: it is a temporary mode, unknown after a restart. Never in demo, nor with the vehicle controls off. A change made elsewhere (MHD's app, the cluster menu, a reflash: slot 1) is not seen.
- **Settings → DME read-back probe → On** reads, every 2 s while the screen is shown, the DME's own exhaust-flap identifiers from BMW's SGBD (UDS 0x22, read-only: `64FD` ASG_EL_AGK output position, `62FD` ASW_EL_AGK, `4A65` ISAGK) and shows their raw replies over the gauges, never alongside a command. Photographs with MHD's flaps on OEM, Open and Closed give their decoding; until then the controls do not use them.
- The status popup's panel is more transparent (40 % tint over the blur).

## 0.8.4 a solid red popup

The status popup is a solid M red panel with white text, a white accent bar and a darker close button; the blurred backdrop (blur.js) is gone.

## 0.8.5 popup spacing

The status popup stops 20 px lower (56 px from the page top), so it has a clear gap under the header.

## 0.8.6 a top widget

The map and the RPM bar are one widget at the top: a rounded card with the selected map on the left (`MHD MAP n`, the power large, the burble level and its name; `SENDING` and dimmed while a map is being sent) and, after a hairline, a narrower RPM bar aligned right with the rpm reading at its top left. The map line above the map pills is gone (the widget says it). The header's "MHD+ controls" text is gone; a demo or missing vehicle link shows in the widget's top right. The status popup drops to just under the widget, so the map and rpm stay in view.

## 0.8.7 the widget without a card, a 3 s popup

The top widget has no card behind it: the map on the left, a hairline, and the RPM bar as before on the page, wider again (the map part takes 18 % of the width). The status popup closes after 3 s (was 10 s), in the same place under the widget.

## 0.8.8 icons in the top widget

The power has a shaded ECU module beside it (metal body, pins, a dark die with the M stripes) and the burble level a chrome exhaust tip with flames out of it: long and red for max, orange for medium, short and blue for low, none for OEM. Original vector drawing in `apps/andrei_mdrive/icons.js`, cached as layers: downloaded pictures would not show on mgu-render's own dialect (pixel images are upstream-only), and vectors stay sharp at any scale.

## 0.8.9 side by side, the bar to the right edge

In the top widget the ECU with the power and the exhaust tip with the burble level sit side by side under the `MHD MAP n` line (the level large, its bars and BURBLES small under it), at fixed places so the bar never moves. The RPM bar starts just after them and its line now reaches the right edge of the content, level with the controls below.

## 0.9.0 Fluent 3D icons

The top widget's icons are now Microsoft's Fluent Emoji 3D renders (MIT licence, in `apps/andrei_mdrive/NOTICE`): a gear beside the power and fire beside the burble level (faded for OEM burbles). No free 3D ECU or exhaust-tip icon exists, so these stand in. mgu-render's own dialect shows no pixel pictures, so each is drawn as a cached layer of rectangles, one per device pixel, scaled from 128 px data (`icon_data.js`, made by `kit/tools/make_mdrive_icon_data.py` from the 256 px renders); about 2,200 rectangles per icon at the iDrive 8 scale, sent once.

## 0.9.1 popup top right

The status popup drops into the top right corner, 24 px from the right edge of the content area (the screen's on iDrive 8) and 24 px below the top of the page.
