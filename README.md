# URXO

Historical trading simulator UI built with Vite and React.

## Run locally

```powershell
npm install
npm run dev
```

Production build:

```powershell
npm run build
```

## Structure

- `public/intro.html` — existing animated URXO intro, preserved and embedded before the React app.
- `src/components/` — reusable interface components.
- `src/pages/` — Overview, Terminal, Archive, Analytics.
- `src/styles.css` — shared design system.

The current terminal uses generated demo candles. A real historical market-data provider is not connected yet.
