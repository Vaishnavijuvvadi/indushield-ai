<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- All page data goes through `src/lib/api.ts`; simulated data lives only in `src/lib/demo-data.ts` — so the UI can switch to the FastAPI backend via `VITE_API_BASE_URL`.
- No ML inference in browser code; detection results come from the backend only.
- `/app/*` routes are client-only and gated by the demo session in `src/lib/auth.ts` (placeholder until backend auth exists).
- Any UI showing demo data must label it as simulated.
