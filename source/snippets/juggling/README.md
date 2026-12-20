# JugglingLab snippet

Each juggling-player owns its canvas and playback state in a shadow root.
The ES module and WASM instance are shared. Layout starts on first visibility.
Leaving the viewport suspends playback; detaching releases the Rust player,
observers, fetch and animation callback.

## Examples

    \includesnpt[pattern=3;hands=(-25)(2.5).(25)(-2.5).(-25)(0).;colors=mixed,speed=0.7,trails=true]{juggling}
    \includesnpt[pattern={(4,4)},controls=true,paused=true,axes=true]{juggling}
    \includesnpt[jml=demo.jml,index=0,height=480]{juggling}

In Stellar's parameter box use & instead of commas between fields.
Options for the siteswap parser are separated by semicolons inside pattern.
Alternatively pass a full configuration as config=pattern=531;colors=mixed.
JML takes priority over config and pattern. Place demo.jml beside juggling.html
or use jml=/snippet/static/demo.jml (the Stellar base path is added).
For pattern lists, index counts playable entries starting from zero.
Player options are explicit; JML animation preferences are not imported.

The player is centered horizontally by default. Set center=false to align it left.
Drag to rotate. Scroll over the canvas to zoom; wheelZoom=false lets the
page scroll instead. Set controls=true to show the playback toolbar.
Reset restores time and camera. paused=true starts paused, speed=0.1..3 (default 1).
Camera: yaw=0, pitch=90 (degrees), zoom=1 (0.35..4). Trails are on by
default (trails=false to hide). Grid, title and axes default to false.
Stellar dark and violet use midnight; other themes use light. Override with
theme=light or theme=midnight. Height defaults to 400 (300..1200 px).
Use trusted, reasonably sized inputs: layout runs synchronously in the browser.

## Build

The notes compiler calls build.py with the destination directory. To test
manually run `python build.py /tmp/juggling-preview`. Install the
wasm32-unknown-unknown target and wasm-bindgen-cli matching Cargo.lock.
Only pkg/ contains generated bindings. Put optional local .jml files here.
When publishing JugglingLab, switch both Cargo paths to the same git revision.
