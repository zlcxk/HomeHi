# HomeHi 2.1 — Visual Identity & Interaction Redesign

## Design contract

- `editorial` is the Default baseline (shown to users as “默认”). Its page geometry and existing visual treatment must remain unchanged.
- `memphis`, `pop-art`, `clay`, and `swiss` are independent presentation systems, not palette swaps.
- Presentation is selected with the existing `html[data-style]` attribute. No schema or persisted preference migration is required.
- Business actions, data queries, household permissions, server actions, and route semantics remain shared.

## Page coverage in this implementation

| Page | Memphis | Pop Art | Clay | Swiss |
| --- | --- | --- | --- | --- |
| Today | scrapbook-like agenda and offset memory cards | bold framed panels and typography | soft elevated header and surfaces | grid hierarchy and split editorial columns |
| Calendar | framed board and playful day cells | comic-style day cells and high-contrast selection | tactile calendar surface and inset selected day | ruled calendar grid and flat surfaces |
| Photos | collage-like album and media tiles | outlined photo panels with offset shadows | soft raised media tiles | clean grid with minimal framing |
| Tasks | strong outlined task lists | comic checklist and bold controls | tactile completion controls | rule-based list and status rail |
| Members | expressive profile cards | framed profile cards | soft raised profile cards | directory-like profile rows |

## Interaction behavior

- The non-Classic styles have distinct pressed states for buttons, icon buttons, chips, and the primary mobile create action.
- Task completion has a short confirmation motion.
- Focus-visible outlines are retained and extended to the main interactive surfaces.
- Existing reduced-motion CSS remains authoritative; animations are effectively disabled when the user requests reduced motion.
- No vibration API or unsupported background behavior is introduced.

## Constraints

- The Classic style remains the default and retains its existing layout.
- Dark mode remains independent from visual style.
- All new styling is scoped to the four page roots and the four non-Classic data-style values.
- The theme picker now previews distinct page compositions rather than a single shared placeholder skeleton.


## Second implementation pass

- The desktop sidebar and mobile dock now have style-specific material and active-navigation treatments for Memphis, Pop Art, Clay and Swiss.
- Main page rhythm and module density have additional per-style adjustments.
- Default remains the unchanged baseline. Existing persisted value `editorial` is retained for backward compatibility.
- Task completion no longer replays an entrance animation for every already-completed task on each page load; completion interaction remains tactile through the control's pressed state.


## Third pass — usability and design-system quality

The review covered 41 authenticated routes. The five high-visibility pages keep their independent compositions; shared presentation tokens and components now carry the selected style consistently into detail views, settings, forms, sheets, statistics, and empty states.

- Extended each non-default material language to secondary surfaces: Memphis offset-print cards, Pop Art framed panels, Clay tactile surfaces, and Swiss flat ruled surfaces.
- Added theme-specific form-label hierarchy, focus treatment, and invalid-field feedback.
- Added keyboard-visible focus states for navigation, buttons, chips, fields, media tiles, cards, and task controls; added forced-colors fallback.
- Enlarged compact button, icon-button, and chip targets only for coarse pointers; desktop density is unchanged.
- Restricted hover lift to devices with precise pointers so touch devices do not inherit sticky hover effects.
- Replaced fixed white text on Pop Art accent surfaces with the theme's `--accent-ink` token to keep light and dark modes consistent.
- All additions remain scoped to `memphis`, `pop-art`, `clay`, and `swiss`. The `editorial` / “默认” baseline, routing, data, permissions, and business actions are unchanged.
