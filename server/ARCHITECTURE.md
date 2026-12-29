# Server architecture

The backend is an Express 5 application using ES modules. It exposes the Posterfy REST API, manages authentication and persistence, and coordinates external services such as Spotify, OAuth providers, Stripe and email delivery.

## Stack

- Node.js and Express 5
- MongoDB with Mongoose 8
- Passport with Google and Spotify OAuth strategies
- JWT with jsonwebtoken
- express-session with a Mongo-backed session store
- express-validator for request validation
- express-rate-limit for request limits
- Stripe, Resend, Swagger UI, CORS and dotenv

The process starts at server/src/app.js. It loads environment variables, configures middleware and routes, connects to MongoDB and only then starts listening.

## Directory responsibilities

    server/
    ├── src/
    │   ├── app.js          # Express app, middleware, route mounting and startup
    │   ├── config/         # Passport, Swagger and policy configuration
    │   ├── controllers/    # HTTP request/response handlers
    │   ├── emails/         # Email templates
    │   ├── middlewares/    # Authentication helpers, rate limiting and audit logging
    │   ├── models/         # Mongoose schemas and models
    │   ├── routes/         # URL definitions, validation and middleware composition
    │   ├── services/       # Business operations and external integrations
    │   └── utils/          # JWT, session store, cache and metadata helpers
    ├── test/               # Backend tests
    ├── .env.example        # Environment variable template
    └── package.json

The layers are intentionally small and connected in one direction: routes validate and select middleware, controllers translate HTTP input/output, services perform business operations, and models provide MongoDB access.

## Routes, controllers, services and models

Routes in server/src/routes/ define the API surface and compose authentication, validation and rate limits before calling a controller. Examples:

- routes/auth.js: Google/Spotify OAuth, logout and current-user access;
- routes/user.js: account profile, pinned poster, user posters, favorites and statistics;
- routes/poster.js: poster creation, retrieval, editing, visibility and engagement;
- routes/community.js: public poster/profile discovery and rankings;
- routes/printReady.js: offer, export authorization, checkout and purchase status;
- routes/admin.js: protected administration operations;
- routes/stripeWebhook.js: raw Stripe webhook endpoint.

Controllers such as posterController.js and printReadyController.js validate results, call a service and return the HTTP status/JSON response. They do not own the persistence queries.

Services contain the feature rules and data coordination:

- posterService.js handles poster persistence, visibility and user poster queries;
- userService.js handles account creation/linking and profile operations;
- communityPagination.js and community services support public lists and pagination;
- engagementService.js updates views, downloads, edits and favorites;
- printReadyService.js coordinates Stripe, album metadata, payments and unlocks;
- emailService.js and supportService.js integrate email delivery;
- badgeService.js calculates the user badge state.

Models in server/src/models/ define the MongoDB documents. Important examples are user.js, poster.js, favorite.js, payment.js, printUnlock.js, printReadyAccountGrant.js and adminLog.js.

## MongoDB and Mongoose

app.js calls mongoose.connect(process.env.MONGO_URI) before app.listen. Models use Mongoose schemas, references and indexes for users, posters, engagement, payments and Print Ready access.

The poster model stores the author, visibility, Spotify album identity, display metadata, editable posterJson and engagement counters. Text and lookup indexes support poster discovery and user/album queries.

Express sessions use utils/mongoSessionStore.js, which stores session documents in the express_sessions collection and creates a TTL index from the configured session expiry.

## Middleware and authentication

Global middleware in app.js configures CORS, JSON/urlencoded parsing, sessions, Passport and the global rate limiter. The Stripe webhook is mounted before the JSON parser so its raw request body remains available for signature verification.

Authentication has two complementary paths:

- Passport handles the Google and Spotify OAuth exchanges and serializes the user for the Express session.
- utils/jwt.js verifies Bearer tokens, loads the active user and checks tokenVersion before setting req.user.

middlewares/auth.js provides optional user loading and admin permission checks for routes that need them. express-validator rules live next to the routes. Rate limiters are defined in middlewares/rateLimiter.js and are applied globally or to specific operations such as login, search, poster creation, engagement and checkout.

## Main API flows

### Authentication

The frontend starts GET /auth/google or GET /auth/spotify. Passport completes the provider callback, the account service finds or creates the user, and the backend returns a JWT through the configured safe frontend redirect. The frontend stores that token and sends it on protected calls. POST /auth/logout revokes the current token version and the frontend removes its local token.

### Posters and community

A signed-in client posts poster metadata and editable JSON to POST /api/posters. The route validates the Spotify album ID, text fields, visibility and JSON shape before the controller calls PosterService. Public poster reads and community lists use optional authentication so private/owner-specific behavior can be resolved when a token is present. Engagement endpoints update counters through EngagementService.

### Profiles

The user and community routes read profile data, poster lists, favorites, pinned posters and statistics. Public profile routes use the username while account routes use the authenticated user ID.

## Payments, webhooks and Print Ready

Print Ready is isolated under services/printReadyService.js and the /api/print-ready route group.

1. The client loads the offer and export policy.
2. POST /api/print-ready/export-access checks whether the selected album, format and scale are available to the account.
3. For a purchase, the authenticated client calls POST /api/print-ready/checkout.
4. The service creates or reuses the Stripe Checkout state and records a Payment document.
5. Stripe sends events to POST /webhooks/stripe; the raw body and signature are verified before the service processes the event.
6. Successful payment processing fulfills the payment and creates or updates the corresponding PrintUnlock. Account-level grants are represented by PrintReadyAccountGrant.
7. The client can query /api/print-ready/checkouts/:sessionId, album status and purchases to update the editor flow.

Refunds, disputes and administrative grants/revocations are also represented in the payment/unlock services and admin routes.

## External integrations

- Google and Spotify OAuth: configured in config/passport.js.
- Spotify album metadata: used by the Spotify integration and Print Ready album resolution.
- Stripe: initialized lazily in printReadyService.js; the webhook secret validates incoming events.
- Resend: used by emailService.js and support flows when configured.
- Swagger: config/swagger.js generates the API specification from route annotations; /docs is protected by basic authentication.

## Configuration and environment

Environment variables are loaded with dotenv. The complete variable template is in server/.env.example. The main groups are:

- database: MONGO_URI;
- JWT/session: JWT_SECRET, JWT_EXPIRES_IN, SESSION_SECRET;
- server and origins: PORT, NODE_ENV, CLIENT_URL, SERVER_URL, OAUTH_REDIRECT_ORIGINS, TRUST_PROXY;
- OAuth: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET;
- Print Ready/Stripe: PRINT_READY_ENABLED, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRINT_READY_PRICE_ID;
- email and API docs: RESEND_API_KEY, SWAGGER_USER, SWAGGER_PASSWORD.

Keep real values in the server environment and do not commit server/.env. SESSION_SECRET and JWT_SECRET are required by the startup/authentication code; integration-specific variables are required when their feature is enabled.

## Important entry points

- server/src/app.js: application bootstrap and route composition.
- server/src/config/passport.js: OAuth strategies and account callbacks.
- server/src/utils/jwt.js: token generation and validation.
- server/src/routes/poster.js: poster API contract and validation.
- server/src/services/posterService.js: poster business operations.
- server/src/routes/printReady.js: Print Ready API contract.
- server/src/services/printReadyService.js: checkout, webhook and unlock coordination.
- server/src/models/: persistence schemas.

