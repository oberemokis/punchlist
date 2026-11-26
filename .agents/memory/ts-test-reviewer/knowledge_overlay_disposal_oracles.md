# Detached host tests must distinguish pass-through from disposal

Source: static trace of `picking.ts`, `pick-shortcut.ts`, `overlay.ts` and
`overlay-recovery.test.ts` in the 2026-11-26 first scenario review.

Both page input handlers let the event through when their host is detached.
They take the same early return whether or not the orphan callback disposes
the controller. Calling `activate` afterward also leaves the DOM unchanged if
the old controller still thinks it is on: `turnOn` exits before rendering.

For an orphan-disposal test, assert that the old storage subscription stops
and that the old controller stays gone through a command sequence that would
mount an undisposed controller, such as `deactivate` then `activate`. For
picking-listener removal, exercise page input after cancel while the same
host remains connected; after host removal, the containment guard alone can
make the event pass.
