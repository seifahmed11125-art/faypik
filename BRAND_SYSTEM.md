# filuma — brand system v1.0
**Creative approval:** Filuma (written `filuma` in the wordmark, capitalised `Filuma` in prose).
**Tagline:** Create beyond vision.
**Concept:** the approved F-shaped folded luminous wing with a spark. The symbol is unchanged and remains the primary mark; the name is new.

## Transition note
This identity replaces the earlier working name. The icon, palette, layout and motion language were kept on purpose: the rebrand is a rename, not a redesign. Do not redesign the symbol or substitute a generic logo.

## Wordmark (interim)
The previous wordmark was a raster image of the old name, so it cannot be reused.
- **Now:** a typeset lockup — the symbol plus `filuma` set in the UI sans at 700 weight, tight tracking (-0.035em) and the approved violet→cyan gradient. Implemented in `components/shell.tsx` (`.brand-lockup`), so it renders identically in both directions and needs no font download.
- **Needed before launch:** a custom vector wordmark with corrected optical spacing, a one-colour version, and an Arabic lockup (فيلوما) — one designer pass. Treat the current lockup as approved direction, not final artwork.
- Do not stretch, outline or recolour with unrelated hues. Keep clear space of at least half the mark height.

## Assets
- `brand/icon-color.png` — approved symbol, unchanged (favicon/app icon source).
- `brand/favicon.png`, `brand/favicon.ico`, `brand/app-icon.png` — unchanged, they use the symbol only.
- `brand/logo-color.png`, `logo-white.png`, `logo-black.png`, `wordmark.png` — **retired**: they contain the old name. Kept only for historical reference; never use in new surfaces.
- No font file is bundled; the gradient wordmark uses the system UI stack.

## UI tokens (preserved)
Obsidian #090A10, Deep Space #11131D, Ultraviolet #B7A7FF, Ice Cyan #68E9F5, Soft White #F2F3FC. Violet/cyan glows on primary actions and focused states only. High contrast, focus rings, reduced-motion support, WCAG AA.

## Voice
- English: short, concrete, no hype. State costs and limits before the user commits.
- Arabic: Modern Standard Arabic with Egyptian-friendly microcopy, written as a native experience — not a translation of the English strings.
- Never claim a model, tool or result exists until it is connected and verified. "Available now" and "Catalogue · not connected" are product states, not marketing copy.

## Release gate
Creative approval is not legal clearance. Before any paid launch: trademark search in classes 9/35/42 (Egypt, US, WIPO), domain registration, social handles, and a similarity check against Freepik/Magnific, Luma, Framer and Loom. No domain has been purchased and no trademark has been filed.
