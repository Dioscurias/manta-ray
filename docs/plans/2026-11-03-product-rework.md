
## Phase 2: startup recovery increment

Added boot.js as an independent entry script. Dynamic-import failures now produce a readable recovery overlay with reload and credits actions. After 45 seconds of pending startup, players can keep waiting or reload. WebGL context loss offers a restart. No settings are deleted. Required asset failures use retry rather than substituting incorrect gameplay models.

Browser verification: isolated missing-module fixture reached the recovery screen; Retry Loading reloaded the document; the normal game loaded successfully afterward. The temporary fixture was removed. Slow-loading and graphics-context-loss branches were inspected but not forced in the browser. Existing 65 game tests passed before browser verification. Key rebinding, asset-specific fallbacks, shared riding settings, mobile raid input and hardware performance measurements remain pending.

## Precision-shooter handling pass

Responding to feedback that the game does not feel like CS:GO: increased normal on-foot speed from 3 to 4.7 m/s, implemented bounded acceleration/braking with stronger opposing-input braking, reduced sprint recovery, and reduced head/weapon sway and ADS zoom. Accuracy now sharply rewards stopped shots and penalizes movement/jumping and sustained fire. Crosshair expands more clearly with movement. Western weapon timing and mission rules remain; this does not implement Counter-Strike's round economy or bomb objective.

Validation: 70 game tests passed, including stopping/reversal, update-rate convergence and spread behavior. Browser verified strafe/reverse and a fired shot reducing ammunition without console errors. No comparative player study or full mission replay was performed.
