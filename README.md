# Account

A login screen and an account screen on top of the trial GraphQL API. React 19, TypeScript, Apollo Client.

Thank you for the positive result of the previous stage. I was happy to get to this one.

A task like this can be read in two ways, as a small app or as the start of something bigger. I kept it small, and wrote down [the compromises I made to avoid over-engineering, and what I would use in a larger app](#compromises-and-what-i-would-do-at-a-larger-scale).

I used AI as an assistant and a good old code typist ([what exactly it did](#use-of-ai)). These decisions were mine:

- test-driven development, with tests written as given, when, then
- the scope and the limits on over-engineering
- the small BFF and the token in an `HttpOnly` cookie
- going back from the account asks first, then logs out, the way banks do it
- the folder structure
- English and German
- the visual direction, and the message after logging out

## Running it

You need Node 24.15 or newer (`nvm install` picks it up; on older versions the test environment does not start).

```sh
npm ci
npm run dev
```

Open http://localhost:5173 and log in with the credentials from the task. The API address is built in; to use another one, copy `.env.example` to `.env`.

| Command               | What it does                                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`       | formatting, types, lint, tests and build; CI adds codegen and e2e                                                                         |
| `npm run build`       | the production build                                                                                                                      |
| `npm run preview`     | serves that build together with the small server, for trying it out                                                                       |
| `npm test`            | unit and integration tests                                                                                                                |
| `npm run e2e`         | browser tests against the build in Chromium, Firefox and WebKit, the back/forward cache in Chromium only (`npx playwright install` first) |
| `npm run codegen`     | types and documents from `schema.graphql`, offline                                                                                        |
| `npm run schema:pull` | refreshes `schema.graphql`, talks to the built-in API whatever `.env` says                                                                |

## How it is put together

```mermaid
flowchart LR
  app["Browser<br>React, Apollo Client<br>knows only the user id"]
  proxy["Session proxy<br>same origin as the app<br>token in an HttpOnly cookie"]
  api[("Strapi API")]
  app -- "/graphql<br>/logout" --> proxy
  proxy -- "GraphQL<br>Bearer token" --> api
```

```mermaid
sequenceDiagram
  actor U as User
  participant A as App
  participant P as Session proxy
  participant S as Strapi API
  U->>A: email and password
  A->>P: Login
  P->>S: login mutation
  S-->>P: token and user id
  P-->>A: user id, token only in an HttpOnly cookie
  A->>P: User, cookie sent by the browser
  P->>S: user query with the Bearer token
  S-->>P: first and last name
  P-->>A: first and last name
  U->>A: log out or go back
  A->>P: logout
  P-->>A: both cookies removed
```

The API returns the token in the response body, where every script on the page could read it. I decided on purpose to put a tiny backend for the frontend (BFF) in between. It does one job, so there is no framework: `server/session-proxy.ts` keeps the token in an `HttpOnly`, `SameSite=Strict` cookie, knows two operations, and turns down requests from other origins or for an id other than the one in the cookie. A second, readable cookie holds only the user id, so that the app knows on load whether anybody is logged in. `vite` and `vite preview` run it, and because it takes a standard `Request` and returns a `Response`, it can move to another Node server.

The folders follow [bulletproof-react](https://github.com/alan2207/bulletproof-react): `app` puts together `features`, and both build on `components` and `lib`. The linter guards the direction.

This API answers a wrong password with HTTP 200 and `INTERNAL_SERVER_ERROR`, and the real reason sits deep inside `extensions`. `lib/app-error.ts` turns everything that can go wrong into one union, and no other file knows the shape of a Strapi error. A 401 ends the session and explains why on the login. A 403 does not, because logging in again would not fix missing permissions. I have not seen an expired token, only a made-up one, which got a 401.

Going back from the account to the login asks first and then logs out, the way banks do it. A logout or a login in another tab, or a page the browser brings back from memory, is noticed as soon as you come back to it.

Validation runs on submit, as the task says. An empty-field error goes away once you type, a format error once the address is valid.

The router catches what breaks while rendering a screen, a boundary around the providers catches the rest, and a listener on `window` shows a message for event handlers and promises.

A key missing in German does not compile. The chosen language is kept in `localStorage`, on purpose not in the address or a cookie: everything is behind the login, so there is nothing to index, and no server needs to know it.

Apollo Client handles GraphQL: typed operations, error classes that tell a GraphQL error from a broken connection, and a cache that is cleared when a session ends. React Hook Form is there because it can validate on submit only. The rest is react-intl, SCSS Modules, oxlint, oxfmt, Vite and Vitest.

## Restrictions

- An injected script could not read the token, but it could still send requests as the user while the page is open. The build's content security policy sits in a meta tag, which cannot stop other sites from framing the page.
- `vite preview` is not a production server, and static files alone are not enough.
- I found nothing in the schema that revokes a token on the server. If the proxy cannot be reached while logging out, the token cookie stays until the next login or until the browser is closed.
- The id in the cookie is not signed, so the proxy is no access control: whoever edits their own cookie gets past it with their own token. Who may read whom is up to the API, and I did not check whether it does that.
- The app needs cookies. With cookies blocked, logging in ends with a message about an ended session.
- The account fields are read-only text areas, because the task asks for text fields and a long name should wrap.

## Compromises, and what I would do at a larger scale

|             | Here                                                                                  | In a large app                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session     | The API's token sits in the cookie, the server stores nothing.                        | A random session id in the cookie and the token in a store such as Redis. Then a session can be ended from the server. The price is a store to run. |
| BFF         | A Vite plugin with two operations written by hand.                                    | A service of its own with logs, health checks and a rate limit on login.                                                                            |
| Rendering   | An SPA, as the task asks. After a reload the fields are empty until the answer comes. | The same behind a login. Server rendering with Next.js for public pages, such as hotel offers.                                                      |
| Errors      | `reportError` writes to the console.                                                  | The same function sends them to a monitoring tool.                                                                                                  |
| API changes | A committed schema, so a change in the API goes unnoticed.                            | A CI job that compares the schema with the real API.                                                                                                |

I did not measure performance on real devices. The bundle is one file of about 185 kB gzipped, and with two screens there is little to split off.

## Tests

The user flows are tested through the whole app with the real router, Apollo links, cache and proxy. Only the API is replaced, and the replacement executes operations against the committed schema. A request nobody expected, or an unexpected message in the console, fails the test.

The browser tests run against a small stand-in for Strapi (`e2e/strapi.ts`), and that is on purpose: they need no password, put no load or failed logins on your API, and pass or fail because of my code. The price is that they would not notice a change in your API. Against the real one I checked logging in, reloading and logging out by hand.

The code was also broken on purpose, one place at a time, to see whether a test fails.

## Use of AI

I used Claude Code for most of this, and I want to be clear about how much.

The app follows my idea of it. There was a plan before the first line, the code came together in iterations, and it went from red tests to green ones. I decided what to build and how, and I had the last word. AI typed, researched and reviewed. I use it because it leaves me more time for how the thing should work.

Before coding, agents researched the stack, GraphQL error handling, accessibility and testing. Claude Code turned that and the task into a list of requirements, and a separate agent looked for gaps in it.

The code and tests were written by Claude Code from those requirements, tests first. The decisions listed at the top were mine.

Checklists that Apollo and Vercel publish for AI agents were used to go over the code once more.

Reviews were done by independent agents working in parallel, in several rounds (sessions and errors, accessibility, test quality, a cold read of the whole task). They found, among other things, that a late login answer could replace the session of somebody who had logged in since, and that Back could bring back somebody who had logged out. The first fix for the second one was incomplete, and a later round found that too. Both have a test now.

I checked it myself too, by using the app in the browser against the real API. The flicker on reload, for example, was something I saw that way, and no review had reported it.

The research needed checking. For example, three of the research notes claimed that a bad token gives 403. The API answered a made-up one with 401, and the session handling depends on that.

I would be glad to talk through any of it, including the parts you would have done differently.
