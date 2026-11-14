# Project structure

This project is already set up. It runs, the theme works, and all checks pass.
Build the module like this. Only the folder `src/features/ramadan-admin/` will
ever move into the Amal dashboard. Everything else is your test bench.

```
amal-ramadan-control-center/
  package.json  vite.config.ts  tsconfig.json  eslint.config.js   (given)
  tool/
    check-language.mjs          no Bengali, Arabic or Urdu in code files
    check-module-rules.mjs      the module rules (imports, clock, storage, colors)
    contracts.sha256            checksum of contracts.ts
  src/
    main.tsx  App.tsx           the demo entry (replace App.tsx with your demo app)
    styles.css                  theme tokens (given; the real dashboard has its own)
    lib/                        cn(), locale helpers (given)
    components/ui/              shadcn-style parts (given)
    components/dashboard/       StatCard, Delta, SegmentedControl ... (given examples)
    ui/index.ts                 THE UI BRIDGE (given). The module imports UI only from here
    features/ramadan-admin/     THE MODULE
      contracts.ts              given. Do not edit
      index.ts                  public entry: <RamadanControlCenter /> and the providers
      messages.ts               ALL dashboard text, English (you write it)
      logic/                    pure TypeScript: schedule rules, parts, workflow, completeness, ids
        contentSchema.ts        given. The shape of ramadan_content.json
      providers/                the seven providers (given) and your data hooks
      ui/                       shell, pages, components
    demo/                       your test bench. The module never imports it
      data/ramadan_content_sample.json   given. Do not edit
      seededRandom.ts           given. For synthetic statistics
    test/                       your tests (given: setup and 3 smoke tests)
```

## Start

```
npm install
npm run dev          # open the address it prints
npm run check:all    # type check, lint, format, tests, language, module rules
```

## Why `src/ui/index.ts`

Inside the module, import UI parts only through `@/ui`. In the real dashboard,
the components live in other folders. When the module is moved, only this one
small file changes, and no other file in the module needs editing.

## What the module may import

React, `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers/zod`,
`zod`, `lucide-react`, `recharts`, `date-fns`, the UI bridge (`@/ui`) and files
inside the module itself. Nothing else. `npm run check:module` proves it.

The module must **never**: import `src/demo`, import `firebase`, call `fetch`,
use `localStorage`, `sessionStorage` or `indexedDB`, read `import.meta.env`,
call `new Date()` or `Date.now()` (use the `Clock`), or contain a hex color.

## The providers

The module gets everything from seven React providers that the **host**
supplies: `Clock`, `Session`, `DataSource`, `ScheduleRepository`,
`FlagsRepository`, `ContentRepository`, `InsightsSource`. They are already
created in `providers/providers.tsx`. If one is missing, its hook throws an
error that names it. Do not rename them: the real dashboard will use the same names.

## What the demo (`src/demo/`) must contain

- `DemoClock`: implements `Clock`. It can be set to any date and time.
- Mock repositories (in memory) for the schedule, the flags and the content.
  They follow the rules in `RULES.md` (versions, conflicts) and can be made
  **slow**, **failing** and **offline**, and can simulate **someone else
  edited this** (a conflict).
- `SyntheticInsightsSource`: statistics made with `createRandom(seed)`.
- A session switcher: `super_admin`, `member`, signed out.
- The demo control panel (a floating panel, hidden in a production build) with
  all of the above, the clock, "jump to day N of Ramadan", and "Reset data".
- `DemoApp`: wraps the module in the seven providers. `main.tsx` renders it.
