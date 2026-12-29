# Client architecture

The frontend is a React 18 single-page application built with Vite. It renders the Posterfy interface, keeps editor state in the browser, calls the Express API for account and persistence operations, and uses the Spotify integration for album search and metadata.

## Stack

- React 18 and React DOM
- Vite
- React Router DOM
- Styled Components
- i18next and react-i18next
- Lenis for smooth scrolling
- Three.js, @react-three/fiber and @react-three/drei for 3D views
- jspdf for PDF export
- react-icons, react-colorful, react-country-flag and color-thief-react
- Vite PWA plugin

The application is started from client/src/main.jsx, which loads the global CSS, initializes i18n and mounts App in the root element.

## Directory responsibilities

    client/
    ├── public/       # Static assets, manifest and public SEO files
    ├── scripts/      # Build, SEO snapshot and deployment helpers
    ├── src/
    │   ├── assets/   # Images, audio and 3D assets
    │   ├── components/
    │   │   ├── PosterEditor/   # Editor, canvas, models, controls and export UI
    │   │   ├── PosterGallery/  # Poster thumbnails and gallery rendering
    │   │   ├── Community/      # Community poster cards
    │   │   ├── sections/       # Home page sections
    │   │   └── Navbar/, Layout/, Common/, SEO/ # Shared application UI
    │   ├── config/    # API and policy configuration
    │   ├── contexts/  # Authentication, theme, transitions and Print Ready state
    │   ├── hooks/     # Reusable hooks
    │   ├── i18n/      # Translation initialization
    │   ├── pages/     # Route-level screens
    │   ├── seo/       # Route metadata
    │   ├── services/  # API, analytics, admin and signature integrations
    │   └── utils/     # Export, URL, flow, formatting and optimization helpers
    └── test/          # Frontend tests

## Pages, layout and navigation

Routes are declared in client/src/App.jsx. Most screens are rendered inside components/Layout/Layout.jsx, which composes the optional Navbar, the route Outlet and the optional Footer.

Current route groups include:

- / and /p/:posterId: home/editor entry and poster links;
- /login: OAuth login screen;
- /u/:username: public profile;
- /admin: protected administration screen through AdminRoute;
- /terms, /privacy, /refund and /support: legal/support pages;
- /error and the catch-all route: error screen.

RouteTransitionContext.jsx coordinates loading and reveal states between route changes. ScrollToTop resets the scroll position when the pathname changes. SEOComponent.jsx and the SEO components supply route metadata and indexing-related behavior.

## Styling

Styled Components are used throughout feature components, especially the editor, pages and shared UI. Component-level style declarations stay close to the component that uses them.

Global rules and theme variables are defined in:

- client/src/index.css: CSS variables, base element rules, Lenis classes and theme palettes;
- client/src/App.css: application-wide layout and visual rules;
- client/src/contexts/route-transition.css: route transition overlay styles;
- client/src/boot-loading.css: initial HTML loading screen.

ThemeContext.jsx changes the body class to theme-<name>. The CSS variables in index.css then provide the active colors and shared visual values.

## State, contexts and hooks

There is no global state library. State is split between local React state, contexts and services:

- AuthContext.jsx stores the current user, authentication status and login/logout actions.
- ThemeContext.jsx stores the selected theme and persists it in localStorage.
- PrintReadyContext.jsx loads and caches the Print Ready offer and exposes refresh/synchronization helpers.
- RouteTransitionContext.jsx coordinates route readiness, scroll locking and reveal timing.
- Hooks such as usePageTracking.js, useTopPosters.js and useScrollAnimation.js encapsulate recurring page behavior.

Feature components keep their own editor, gallery, form and loading state. Contexts are used only for state shared across several parts of the application.

## Services and backend communication

client/src/services/apiService.js is the main API client. It uses fetch, includes credentials, adds the current Bearer token when one is configured, parses JSON errors and exposes methods grouped by feature:

- authentication and profile calls under /auth and /api/user;
- poster persistence and engagement under /api/posters;
- community searches and lists under /api/community;
- Print Ready offers, access checks, checkout and purchase status under /api/print-ready.

The base URL is normalized in client/src/config/api.js from VITE_API_URL, with http://localhost:5000 as the local default.

Spotify album search and album data are used directly by the current frontend flows in Grid.jsx and PosterEditor.jsx, using the configured Vite Spotify variables. Persistence, account operations and Print Ready authorization go through the Posterfy API.

analytics.js and enhancedAnalytics.js send Google Analytics events when VITE_GA_MEASUREMENT_ID is configured. adminService.js wraps administration requests and signatureService.js handles artist signature lookups.

## Editor flow

The editor is centered on components/PosterEditor/PosterEditor.jsx and is assembled from focused components:

1. Grid.jsx, Searchbar.jsx or a shared album link supplies the selected Spotify album.
2. PosterEditor.jsx keeps the editable poster data and coordinates editor actions.
3. ModelSelector.jsx chooses a model from PosterEditor/Models/.
4. CoverEditor.jsx, ColorSelector.jsx, PosterInfo.jsx and SignatureEditor.jsx update the visual and metadata controls.
5. CanvasPoster.jsx renders the poster canvas and the preview/export representation.
6. PosterJsonIO.jsx exports editable JSON and validates imported JSON files.
7. Saving and publishing call apiService; downloading is handled locally after the export canvas is prepared.

The export policy in utils/exportPolicy.js distinguishes the free JPG/medium path from Print Ready formats and sizes. The editor asks the API for authorization when a protected export is selected, then uses the canvas and jspdf for the local file download.

## Authentication flow

1. The login page calls AuthContext to redirect the browser to /auth/google or /auth/spotify on the backend.
2. After the OAuth callback, the backend redirects to the frontend login route with a token.
3. AuthContext.jsx reads the token from the URL fragment/query, stores it as authToken in localStorage, removes it from the visible URL and configures apiService.
4. The context calls /auth/user to load the current user.
5. Protected API calls send Authorization: Bearer <token>. Logout calls /auth/logout and clears the local token and user state.

ProtectedRoute.jsx and AdminRoute.jsx use the context state to gate account and administration screens.

## Important entry points

- client/src/main.jsx: application bootstrap.
- client/src/App.jsx: providers, router and top-level effects.
- client/src/components/PosterEditor/PosterEditor.jsx: editor orchestration.
- client/src/components/PosterEditor/CanvasPoster.jsx: canvas rendering.
- client/src/contexts/AuthContext.jsx: authentication state.
- client/src/services/apiService.js: backend request boundary.
- client/src/config/api.js: API URL and OAuth client configuration.

