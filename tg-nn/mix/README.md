# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```bash
# create a new project in the current directory
npx sv create

# create a new project in my-app
npx sv create my-app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```bash
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```bash
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Mock mode

Set `MOCK_MODE=true` to run against a throwaway in-memory PGlite database instead of Postgres.
No `DATABASE_URL` or OAuth credentials are needed: the schema is created from the migration in
`drizzle/` and the database is seeded with `mock-admin` (Telegram id 1) and `mock-user`. The login
page then offers "Continue as admin/user" via `/auth/mock` (session cookie + signed-out flows),
and protected pages still enforce the same login/plan gate.
