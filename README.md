<p align="center">
  <img src="https://raw.githubusercontent.com/avictormorais/posterfy/main/client/public/ico.png" width="150" height="150" alt="Posterfy logo">
</p>

<div align="center">
  <h1>Posterfy</h1>
  <p>Create custom posters for your favorite albums.</p>
  <p>
    <a href="https://posterfy.pics/">Live application</a> ·
    <a href="https://github.com/avictormorais/posterfy/issues">Issues</a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/License-CC%20BY--NC--ND%204.0-lightgrey.svg" alt="CC BY-NC-ND 4.0 license">
  </p>
</div>

Posterfy is a full-stack web application for searching Spotify albums and turning their metadata and artwork into personalized posters. The editor runs in the React frontend, while the Express API provides authentication, persistence, community features, administration and Print Ready purchase access.

The project keeps the existing Posterfy experience: a responsive, multilingual poster editor with templates, visual controls, profiles and a community gallery.

## Main features

- Search Spotify albums and use their artwork, artist and release information in a poster.
- Customize poster models, cover presentation, colors, text, signatures and other editor options.
- Preview and export posters as image files; the editor also supports PDF export and poster JSON import/export.
- Save posters to an account, change their visibility, edit them later and record views, downloads, edits and favorites.
- Browse public posters through the Community, including album pages, search, trending albums, top users and user search.
- Create public profiles with poster collections, pinned posters, favorites and statistics.
- Sign in with Google or Spotify OAuth. Account-specific API operations use JWT authentication and the server also maintains Passport sessions.
- Use the Print Ready flow for the export options exposed by the current export policy, with Stripe Checkout, webhook fulfillment and account/album access checks.
- Use the responsive interface on desktop and mobile browsers, with English, Portuguese, Spanish and Chinese translations available in the frontend.
- Access authenticated administration routes and the protected API documentation at `/docs`.

## Editor

The editor is implemented under `client/src/components/PosterEditor/`. It includes:

- poster model selection (`Basic`, `Frame`, `FullCover` and `Standart`);
- cover, color, poster information and artist-signature controls;
- canvas preview and export controls;
- PNG/JPG export options and PDF export through `jspdf`;
- JSON export and import for poster data;
- watermark and Print Ready export policy handling.

The current UI determines which format and size require Print Ready access. The backend validates the corresponding access for protected Print Ready and checkout operations.

## Community, profiles and gallery

Saved posters can be public or private. Public posters are available through the community endpoints and the frontend gallery. The profile page exposes a user's public information, poster collection, pinned poster, favorites and usage statistics. Community discovery includes poster listing, album poster pages, user search, trending albums and ranked users.

## Authentication and integrations

The backend uses Passport strategies for Google and Spotify OAuth. OAuth callbacks are served at `/auth/google/callback` and `/auth/spotify/callback`, using `SERVER_URL` as their base URL. The resulting account is used by the JWT-protected API routes.

The application integrates with:

- Spotify Web API for album search and album metadata/artwork;
- Google OAuth 2.0 and Spotify OAuth for sign-in;
- MongoDB through Mongoose for users, posters, payments, favorites, unlocks and sessions;
- Stripe Checkout and Stripe webhooks for Print Ready purchases;
- Resend for support and transactional email flows when configured;
- Google Analytics 4 when a measurement ID is provided.

The API exposes these route groups:

| Route | Purpose |
| --- | --- |
| `/auth` | OAuth login, callbacks, logout and current-user access |
| `/api/user` | Profile, account, user posters, favorites and statistics |
| `/api/posters` | Poster creation, retrieval, editing, visibility and engagement |
| `/api/community` | Public poster and profile discovery |
| `/api/print-ready` | Offer, checkout, purchase status and export access |
| `/api/admin` | Protected administration and operational views |
| `/webhooks/stripe` | Stripe event processing for Print Ready payments |
| `/docs` | Authenticated Swagger UI for the REST API |

## Export and Print Ready

The editor can export poster images and PDF files according to the active export policy. It also supports poster JSON files for moving editable poster data between sessions.

Print Ready is an account-linked paid unlock handled by the backend. The flow creates a Stripe Checkout session, verifies the payment through Stripe events and records the resulting access for the relevant album/account. Keep Stripe credentials and webhook configuration only in the server environment.

## Technology stack

### Frontend

- React 18 and React Router
- Vite
- Styled Components
- `i18next` and `react-i18next`
- Lenis for smooth scrolling
- Three.js, `@react-three/fiber` and `@react-three/drei` for 3D poster views
- `jspdf` for PDF export
- `react-icons`, `react-colorful`, `react-country-flag` and `color-thief-react`
- Vite PWA plugin

### Backend

- Node.js with Express 5
- MongoDB with Mongoose 8
- Passport, `passport-google-oauth20` and `passport-spotify`
- JWT, `bcryptjs`, `express-session` and a Mongo-backed session store
- `express-validator` and `express-rate-limit`
- Stripe, Resend, Swagger UI and `dotenv`

## Architecture and project organization

The browser serves the Vite React single-page application. The frontend calls the Express API for account, poster, community and Print Ready operations. The API connects to MongoDB and to the configured third-party integrations.

```text
Posterfy/
├── client/                 # React + Vite frontend
│   ├── public/             # Static assets, manifest and SEO/public files
│   ├── scripts/            # Build and deployment helpers
│   ├── src/
│   │   ├── assets/         # Images and 3D assets
│   │   ├── components/     # Editor, gallery, community and shared UI
│   │   ├── config/         # API and policy configuration
│   │   ├── contexts/       # Auth, theme, transitions and Print Ready state
│   │   ├── hooks/          # Reusable React hooks
│   │   ├── i18n/           # Translation setup
│   │   ├── pages/          # Home, login, profile, dashboard, admin and legal pages
│   │   ├── seo/            # Route metadata
│   │   ├── services/       # API, analytics, signatures and admin services
│   │   └── utils/          # Export, URL, flow and formatting helpers
│   ├── test/               # Frontend tests
│   └── package.json
├── server/                 # Express + MongoDB backend
│   ├── src/
│   │   ├── config/         # Passport, Swagger and policy configuration
│   │   ├── controllers/    # HTTP handlers
│   │   ├── emails/         # Email templates
│   │   ├── middlewares/    # Authentication, rate limiting and audit middleware
│   │   ├── models/         # Mongoose models
│   │   ├── routes/         # API route groups
│   │   ├── services/       # Domain and integration services
│   │   └── utils/          # JWT, session, cache and metadata helpers
│   ├── test/               # Backend tests
│   └── package.json
└── README.md
```

## Requirements

- Node.js and npm. The package manifests do not pin a Node.js version; use a current LTS release compatible with the dependencies.
- A MongoDB instance, local or hosted (for example, MongoDB Atlas).
- Spotify Developer credentials for the album integration and Spotify OAuth.
- Google OAuth credentials if Google sign-in is enabled.
- Stripe credentials and a configured webhook if Print Ready is enabled.
- Resend credentials only if email delivery features are enabled.

## Local installation

Clone the repository and install each application independently:

```bash
git clone https://github.com/avictormorais/posterfy.git
cd posterfy

cd server
npm install

cd ../client
npm install
```

Create the environment files from the examples before starting the applications:

```bash
# server/.env
cp server/.env.example server/.env

# client/.env.local
cp client/.env.example client/.env.local
```

On Windows PowerShell, use `Copy-Item server/.env.example server/.env` and `Copy-Item client/.env.example client/.env.local`.

Start the backend in one terminal:

```bash
cd server
npm run dev       # development with nodemon
# npm start       # regular start
```

Start the frontend in another terminal:

```bash
cd client
npm run dev
```

The default local URLs are `http://localhost:5000` for the API and `http://localhost:5173` for Vite. The backend waits for MongoDB before listening. Open the frontend URL in a browser after both processes are running.

## Environment variables

Never commit real credentials. The names below are the variables read by the current code; use placeholders in local examples and keep production values in the deployment environment.

### Backend (`server/.env`)

| Variable | Use |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | JWT signing secret and lifetime |
| `SESSION_SECRET` | Express session secret; required at startup |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Spotify OAuth and server-side Spotify integration |
| `PORT`, `NODE_ENV` | HTTP port and runtime mode |
| `CLIENT_URL`, `SERVER_URL` | Frontend origin and API/OAuth base URL |
| `OAUTH_REDIRECT_ORIGINS` | Optional additional allowed OAuth origins |
| `TRUST_PROXY` | Optional Express proxy trust configuration |
| `PRINT_READY_ENABLED` | Enables or disables the Print Ready flow |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRINT_READY_PRICE_ID` | Stripe Checkout and webhook verification |
| `RESEND_API_KEY` | Email delivery integration |
| `SWAGGER_USER`, `SWAGGER_PASSWORD` | Basic authentication for `/docs` |

### Frontend (`client/.env.local`)

| Variable | Use |
| --- | --- |
| `VITE_API_URL` | Backend base URL; defaults to `http://localhost:5000` when omitted |
| `VITE_SPOTIFY_CLIENT_ID`, `VITE_SPOTIFY_CLIENT_SECRET` | Spotify credentials consumed by the current frontend Spotify requests |
| `VITE_DOMAIN` | Domain value used by selected frontend UI integrations |
| `VITE_GA_MEASUREMENT_ID` | Optional Google Analytics 4 measurement ID |

The `VITE_` values are injected into the browser bundle by Vite. Keep actual values out of documentation and source control, and configure them in the frontend deployment environment.

## Available scripts

Run these commands from the directory indicated.

### Frontend (`client`)

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the frontend, generate SEO snapshots and update the version |
| `npm run build:seo` | Generate SEO snapshots |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |
| `npm test` | Run the Node-based frontend tests |
| `npm run test:redirects` | Test redirect behavior |
| `npm run test:canonical` | Validate canonical URLs |
| `npm run predeploy` | Prepare the deployment build |
| `npm run deploy` | Publish `dist/` through `gh-pages` |

### Backend (`server`)

| Script | Description |
| --- | --- |
| `npm start` | Start `src/app.js` with Node.js |
| `npm run dev` | Start the backend with nodemon |
| `npm test` | Run the backend tests |

The backend has no separate build script; it runs the ES modules in `server/src/` directly.

## Development and contribution

Keep changes focused on the existing React, Vite, Express and MongoDB organization. Before opening a pull request, run the relevant frontend and backend tests and lint the frontend when applicable. Bug reports, feature ideas, translations and documentation improvements can be submitted through the repository's issue tracker.

## License and content notice

The repository includes the **Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 International (CC BY-NC-ND 4.0)** license. See [LICENSE](./LICENSE) for the complete terms.

Album artwork and Spotify data belong to Spotify and the respective rights holders. Use exported material in accordance with the rights and rules that apply to your use case.

<div align="center">
  <p>Made with love by <a href="https://github.com/avictormorais">Victor Morais</a></p>
</div>
