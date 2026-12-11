# Mobile lifecycle hardening (0.7.1)
- Adventure and neighborhood stop RAF requests while hidden and reset their time baseline on return.
- Joystick capture releases on blur and pagehide; tapper tracks the owning pointer or key and cancels interrupted holds without awarding coins.
- Run clears interrupted gestures, ignores unrelated lost capture events, avoids unchanged ARIA writes, and resets its adaptive timing samples when the frame cap changes.
- Safe-area viewport enabled for iOS. The FPS sampler clears stale data when the last meter closes.
- No changes to saved data, economy, physics cadence, online transport, or chosen graphics presets.
- Added deterministic lifecycle tests. Real phone/browser FPS and memory measurements are still required; no performance measurement claimed.

## Second pass
- Split eleven optional game screens into lazy chunks, keeping the account, game shell, save state and settings providers mounted. A native status dialog covers the transition. Offline manifest generation already includes all emitted chunks.
- Paused neighborhood refreshes its unchanged world at most once per second after the transition, while resize and resume continue to repaint immediately.
- Co-op HUD skips React state changes if its fields are unchanged; network cadence and shared simulation are unchanged.
- Runner pauses its wall-clock HUD timer while hidden and skips presentation interpolation snapshots unless 120 FPS is selected.
- Scoped touch-action optimization for ordinary mobile menu buttons, retaining game gestures and native zoom.
- Bundle size and on-device timings have not been measured.
