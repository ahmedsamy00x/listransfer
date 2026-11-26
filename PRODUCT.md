# Product

## Register

product

## Users

Individual Spotify listeners migrating from an old (often free) Spotify account to a new Premium Spotify account, plus future self-hosted / BYOK users who want to own and edit their old playlists without paying for third-party transfer subscriptions. They are in a focused migration session — connecting two accounts, scanning playlists, verifying tracklists, and executing a reliable one-shot transfer.

## Product Purpose

Transfer selected Spotify playlists from Source (old account) to Destination (new account) so the destination account becomes the full owner with editable tracklists, descriptions, privacy settings, and custom cover art — alongside optional followed playlists, Liked Songs, Saved Albums, and Followed Artists — while transparently respecting Spotify's 2026 Development Mode rules.

## Brand Personality

**Fast, minimal, utilitarian** (Raycast and Vercel feel) — calm engineering precision, zero marketing fluff, immediate legibility, and earned familiarity where the interface disappears into the transfer task.

## Anti-references

- Generic dark-with-neon-green Spotify-clone look and noisy SaaS dashboard templates (KPI stat boxes, decorative gradients, side-stripe accent borders, ghost cards).
- Multi-step wizard friction that hides playlists behind unnecessary onboarding walls — keep playlists front and center.
- Overly cramped, high-density spreadsheet tables — preserve comfortable breathing room and scan speed.

## Design Principles

1. **Playlists first, chrome second**: Keep the user's actual playlists and selection controls immediately reachable without wizard friction.
2. **Earned familiarity over spectacle**: Use crisp, standard product controls (consistent buttons, inputs, tabs, checkboxes) that behave predictably.
3. **Transparent state at every step**: Clearly distinguish owned vs. followed playlists, destination name conflicts, local-file skips, and live transfer progress without ambiguity.
4. **Comfortable utilitarian density**: Support fast keyboard-friendly scanning with deliberate spacing and tabular numbers, never cramped.

## Accessibility & Inclusion

- WCAG AA minimum contrast (`>= 4.5:1` for body text and placeholders, `>= 7:1` primary body ink vs background; white text on saturated mid-luminance fills).
- Full keyboard navigation and visible focus rings on every interactive control.
- Respect `prefers-reduced-motion` across all state transitions and animations.
- Dark mode default with an accessible Light mode toggle.
