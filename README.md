# Amal Ramadan Control Center (starter)

Starter project for the Week 2 Dashboard task. Read `STRUCTURE.md` first.

```
npm install
npm run dev
npm run check:all
```

Keep this project in a **local** Git repository. Do not publish it anywhere.
Never commit a `.env` file, a key or a secret.

## Local Firebase host setup

The reusable module does not import Firebase. The browser host reads the Web
app configuration from an ignored `.env.local` file with these names:

```text
VITE_USE_FIREBASE=true
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
VITE_FIREBASE_MEASUREMENT_ID (optional)
```

Use only the approved integration project. Never commit the values or the
`.env.local` file.

With Firebase host mode enabled, email/password sign-in and the Schedule and
Feature Flags pages use Firestore. Content and Insights remain clearly marked
sample data until their repositories are integrated in a later step. Without
`VITE_USE_FIREBASE=true`, the standalone demo continues to run.

## Content item Sheet import

In Google Sheets, create one header row with `type` and `title` columns. Optional
columns are `body`, `arabic`, `transliteration`, `translation`, `target`,
`source`, and `title_bn`, `body_bn`, `translation_bn` (likewise `_ur` and `_ar`).
Valid types are `deed`, `counter`, `nightDeed`, `dua`, and `info`. A counter needs
an integer `target`; a dua needs `arabic`; an info card needs `body`.

Use **File → Download → Microsoft Excel (.xlsx)** in Google Sheets (CSV also works).
The importer reads the first worksheet. Open a content draft, select a part,
choose **Import Google Sheet (.xlsx or .csv)**, then select a
row and **Fill new item from row**. The form is filled locally for review; save
the draft separately. In Firebase host mode, Content still uses sample storage
and is not connected to Firestore.
