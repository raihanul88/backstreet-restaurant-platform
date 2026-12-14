# Backstreet Rest — Frontend

Next.js 16 + MUI 9 + Hugeicons. See the [project README](../README.md) for the full picture.

```powershell
npm install
npm run dev      # http://localhost:3000 (needs the Go API on :8080)
npm run build    # production build
npm run lint
```

Conventions:

- MUI 9 has no "system props": put layout/typography styles in `sx` (e.g. `sx={{ alignItems: "center" }}`), not as component props.
- Icons: `<Icon icon={SomethingIcon} />` from `@/components/Icon` with icons from `@hugeicons/core-free-icons`.
- Text: `const { t } = useT()` and add strings to `src/lib/i18n/dictionary.ts` in all three languages.
- Data: `useSWR("/path")` (fetcher is preconfigured) and `api.post/patch/del` from `@/lib/api`.
- Staff screens refresh live through `useServerEvents()` (Server-Sent Events from the API).
