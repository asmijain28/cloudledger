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

