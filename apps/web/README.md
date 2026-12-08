# CodeOrbit web

The CodeOrbit frontend is a Next.js App Router application with TypeScript and Tailwind CSS.
Authentication, repositories, repository contents, commits, issues, pull requests, and workflow
runs use the CodeOrbit API. The frontend stores access and refresh tokens in browser storage.
Features without API support, such as profile editing, project boards, package publishing, issue
comments, and pull request diffs, are not presented as saved or working application workflows.

## Run locally

From the monorepo root, install dependencies and start the web app:

```sh
npm install
npm run dev --workspace=apps/web
```

The public landing page and its product tour are split into reusable components in
`src/components/landing`. Routes are implemented in `src/app`; API calls are centralized in
`src/lib/api.ts`, and authentication state is managed in `src/lib/auth.tsx`.

## Connect to the API

Start the API and its configured storage services from the monorepo root:

```sh
npm run dev:infra
npm run dev:api
```

In another terminal, run the web app:

```sh
npm run dev:web
```

The web app defaults to `http://localhost:4000`. Set
`NEXT_PUBLIC_API_BASE_URL` in `apps/web/.env.local` if the API runs elsewhere. The API CORS
origin must include the web app's origin. Current API gaps (for example, profile updates, issue
comments, and diff endpoints) are not represented as working data-backed controls.
