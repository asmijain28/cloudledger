## Activity 1: Trace the POST /api/resources request flow
- **Date:** 13-12-2026
- **Goal:** Understand how a request moves through middleware, routes, controller and service, and which status codes it can return.
- **Prompt to Code0:** "Trace what happens when a client sends POST /api/resources in this repo, through every middleware, controller and service, until the response. Which HTTP status codes can it return and why?"
- **What Code0 produced:** It read 7 files and ran read-only searches (I approved each command). It produced a step-by-step flow (app middleware → `protect` → `validate` → controller → service → model) and a status-code table: 201, 400, 401, 404, 409, 413, 500. It also noted that `/api/resources` has no rate limit, unlike `/api/auth`.
- **What I verified independently:** I checked each claim against the code and tested it with Thunder Client and PowerShell:
  - no token → 401; malformed JSON → 400; valid request → 201
  - `"project": "abc"` → 400 with field error `project: Invalid id` (from Zod)
  - unknown project id → 404
  - request from a disallowed origin → 200 with no `Access-Control-Allow-Origin` header
  - body over 1 MB → 413, even without a token
- **What I corrected:** Code0 was mostly right but had mistakes:
  1. It said CORS returns **403** for disallowed origins. The `cors` package only omits the CORS header and the **browser** blocks the response; the server still returns 200.
  2. Its summary table listed bodies over 1 MB as **400**, contradicting its own earlier 413. `errorHandler` keeps Express's `statusCode` 413.
  3. It said an invalid project id causes a Mongoose **CastError**. The **Zod ObjectId check** rejects it first, so the request never reaches Mongoose. Likewise, a negative cost is caught by Zod before Mongoose's `min: 0`.
  4. It listed **409** as possible, but `Resource` has no unique index, so this route can't return 409.
  5. It said morgan runs in dev only; it actually runs everywhere except tests.
  I also noticed something it didn't mention: `express.json` runs before `protect`, so the 1 MB limit is enforced before authentication.
- **Outcome:** I can now explain the full request path and every status code from memory. I learned to check AI explanations against the code: the structure was right, but several details were wrong. Possible improvement noted: add rate limiting to the resource routes.

## Activity 2: Security review of JWT authentication
- **Date:** 13-12-2026
- **Goal:** Find security weaknesses and missing edge cases in registration, login and the `protect` middleware.
- **Prompt to Code0:** "Review server/src/middleware/auth.js, server/src/services/auth.service.js, server/src/models/User.js and server/src/routes/auth.routes.js for security issues and edge cases. For each issue, say how serious it is and how to fix it. Don't change any code yet."
- **What Code0 produced:** Six findings: no check that JWT_SECRET is set (rated High), no per-account lockout, the full user object returned on register, bcrypt cost 10, no token revocation, and one rate limit shared by login and register.
- **What I verified independently:**
  - **JWT_SECRET:** a valid issue, but Code0's details were wrong. With an empty secret, login returned **500** (the error was caught by `asyncHandler`, not "uncaught"), while `/api/auth/me` returned **401**, because `errorHandler` maps `JsonWebTokenError` to 401. I'd rate it Medium (a setup mistake), not High.
  - **Full user object:** already handled. `User.toJSON` removes `password` and `__v`, so the response only has id, name, email and timestamps.
  - **Account lockout:** valid, but lockouts let an attacker lock real users out, so this is a trade-off for future work.
  - **Token revocation and the shared rate limiter:** valid. Added to known limitations.
  - **Issues Code0 missed:** (1) with `trust proxy` always on, a client not behind a proxy can fake `X-Forwarded-For` and avoid the rate limit; (2) unknown emails return faster because bcrypt is skipped, which could reveal registered emails through timing.
- **What I changed:** I asked Code0 to implement only the JWT_SECRET fix: `server.js` now refuses to start if the secret is missing or shorter than 32 characters. I reviewed the diff (only `server.js` changed), tested empty, short and valid secrets, and ran `npm test` (41 passed).
  - Code0's first two proposals were unreliable; one would have inserted a duplicate copy of `server.js`. I rejected them, confirmed with `git diff` that nothing had changed, and asked for a minimal edit. The third proposal (+6 −0 after the dotenv line) was correct and I approved it.
  - Code0's summary claimed the server previously "crashed". In my tests it actually started normally and only login (500) and `/me` (401) failed. The real benefit is that the misconfiguration now fails at startup.
- **Outcome:** One real fix committed (`fix: refuse to start when JWT_SECRET is missing or too short`). I learned that AI security reviews find real issues but overrate their severity and get runtime details wrong, so each claim needs testing.

## Activity 3: Explain the analytics aggregation pipeline
- **Date:** 13-12-2026
- **Goal:** Understand each stage of the dashboard aggregation and why the user id is converted to an ObjectId.
- **Prompt to Code0:** "Explain the aggregation pipeline in server/src/services/analytics.service.js stage by stage. Why is userId converted to an ObjectId before $match? What would happen without that conversion?"
- **What Code0 produced:** A stage-by-stage explanation with a table of the three `$facet` sub-pipelines, and the claim that without the conversion `$match` returns no documents and the `find()` queries would also break.
- **What I verified independently:**
  - Correct: `$facet` computes totals, byProvider and byType in one round trip; without conversion the aggregation matches nothing.
  - Wrong: Code0 combined two separate pipelines. `$match → $group by project` is `spendByProject()`; `getSummary` is only `$match → $facet`. It also called the `Project.find` / `Resource.find` queries "stages".
  - Wrong: it said `find({ owner })` breaks too. Mongoose casts `find()` filters to the schema type; only `aggregate()` is not cast, which is exactly why the conversion exists.
  - Wrong: it assumed `userId` is a string. The controller passes `req.user._id`, already an ObjectId, so the conversion is defensive.
  - Overstated: it said the code might throw or crash. Empty results are handled and the dashboard just shows zeros.
- **Experiment:** I temporarily replaced the conversion with `String(userId)`. The dashboard showed ₹0 spend and 0 resources, while project budget bars and idle resources (from `find()`, which is cast) still showed correct data, which proves `find()` casts and `aggregate()` doesn't. The analytics test failed (expected 1400.5, got 0). I reverted the change and all 41 tests passed again.
- **Outcome:** No code change kept. I can now explain the pipeline correctly, and the difference between casting in `find()` and `aggregate()`. Code0's explanation sounded confident but mixed up two functions, so I checked every claim against the code.

