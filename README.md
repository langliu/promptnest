# PromptNest

## Getting Started

Use Node.js 24.22+ (24.x) or 26.12+, and the pnpm version pinned in `package.json`.

```bash
pnpm install --frozen-lockfile
```

Create an untracked `.env` at the repository root with `AUTH_PASSWORD` and `SESSION_SECRET`. Use a local password and a separate random session secret. Add `MCP_API_KEY` (any random string) only if you want to test the admin MCP tools locally. If you already have a `.dev.vars` file, move its values to `.env` and remove the old file. Void accepts only `.env` for local values.

```bash
pnpm exec void env check
pnpm dev
```

`pnpm dev` starts Vite; Void's dev plugin applies local D1 migrations automatically on startup. Run `pnpm db:seed:local` to add sample data, or `pnpm db:reset:local` to recreate and seed the local database. For local R2 uploads, open [Local Explorer](http://localhost:3000/cdn-cgi/local/explorer) while the dev server is running and select `promptnest-images` (the `IMAGES` binding).

Void stores local D1 and R2 data in `.void/`. Any previous `.wrangler/state` data is left untouched and is not loaded automatically.

## Building For Production

To build this application for production:

```bash
pnpm build
```

## Testing

This project uses [Vitest](https://vitest.dev/) for testing. You can run the tests with:

```bash
pnpm test
```

## Styling

This project uses [Tailwind CSS](https://tailwindcss.com/) for styling.

### Removing Tailwind CSS

If you prefer not to use Tailwind CSS:

1. Remove the demo pages in `src/routes/demo/`
2. Replace the Tailwind import in `src/styles.css` with your own styles
3. Remove `tailwindcss()` from the plugins array in `vite.config.ts`
4. Uninstall the packages: `pnpm add @tailwindcss/vite tailwindcss --dev`

## Deploy to Cloudflare with Void

The production target is the existing Worker [`promptnest`](https://promptnest.langliu1216.workers.dev/). `void.config.ts` points to its existing D1 database and R2 bucket. Keep `AUTH_PASSWORD` and `SESSION_SECRET` configured as Worker secrets; a local `.env` is never uploaded.

### First deployment: link the existing Worker

Run this interactively only when ready to publish to production:

```bash
CLOUDFLARE_WORKERS_SUBDOMAIN=langliu1216 pnpm exec void deploy --skip-migrations
```

Do not pass `--platform` on this first run: select the existing Worker when Void offers to link it and choose its current Cloudflare account. Void uploads and checks a candidate before activating it. Keep the Worker's Version URLs enabled for the check. Review and commit the resulting `void.lock.json` and any changes Void makes to `void.config.ts`.

### Subsequent deployments

**Deploy PromptNest with Void** runs automatically on pushes to `main`. You can also run it manually from the GitHub repository's **Actions** tab on `main`. Before pushing the initial Void lock to `main`, set the following in the GitHub `production` environment:

- Secret `CLOUDFLARE_API_TOKEN` for the account that owns the Worker. Grant **Account → Workers Scripts → Edit**; Void also lists the Worker's secrets, so **Read** must be included. Add the resource access required by [Void's CI guide](https://void.cloud/integrations/cloudflare#deploying-from-ci).
- Variable `CLOUDFLARE_ACCOUNT_ID` for that same account.

The workflow stops before deploying if the Void lock or Cloudflare credentials are missing. It installs frozen dependencies and requires tests to pass before running `pnpm deploy`. For a later local deployment, authenticate with `pnpm exec void cloudflare login` if needed, then run `CLOUDFLARE_WORKERS_SUBDOMAIN=langliu1216 pnpm deploy`.

Neither deployment command applies database migrations. After linking the existing Worker, use `pnpm cf:login` if needed and check `pnpm exec void db status` before separately running `pnpm db:migrate:remote`. Void uses the existing D1 migration history for direct Cloudflare deployments. Keep the existing SQL filenames in `db/migrations/` unchanged so already-applied migrations are recognized.

### MCP server secret

Admin MCP tools require `MCP_API_KEY`. It is already set as a Worker secret on `promptnest`; rotate it with `printf '%s' '<new key>' | pnpm exec void secret put MCP_API_KEY`. See [MCP server](#mcp-server).

## MCP server

PromptNest exposes a [Model Context Protocol](https://modelcontextprotocol.io) server over Streamable HTTP at:

```
https://promptnest.langliu1216.workers.dev/mcp
```

It is served from the custom TanStack server entry `src/server.ts`, which routes `/mcp` to the MCP handler and everything else to the app. The tool definitions live in `src/mcp/server.ts`, the data access in `src/mcp/data.ts`.

### Tools

Public, no authentication:

| Tool                         | Description                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `promptnest_search_prompts`  | Search published prompts by keyword, model, category, starred; sort newest/popular/starred; paginated (20 per page) |
| `promptnest_get_prompt`      | One prompt with full text, parameters and image URLs                                                                |
| `promptnest_list_categories` | Categories with prompt counts                                                                                       |
| `promptnest_list_models`     | Image models a prompt can use                                                                                       |
| `promptnest_record_copy`     | Increment a published prompt's copy counter                                                                         |

Admin, `Authorization: Bearer <MCP_API_KEY>` required:

| Tool                                                                                       | Description                                                  |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `promptnest_create_prompt`                                                                 | Create a draft prompt                                        |
| `promptnest_update_prompt`                                                                 | Partial update; `draft: false` publishes, `starred` features |
| `promptnest_delete_prompt`                                                                 | Delete a prompt and its R2 images                            |
| `promptnest_create_category` / `promptnest_update_category` / `promptnest_delete_category` | Category management                                          |

Admin callers also see drafts in `promptnest_search_prompts` (`status: "draft"`) and `promptnest_get_prompt`. Requests with a missing key are anonymous; a wrong key gets `401`.

### Client configuration

Claude Code, Cursor, Claude Desktop and other Streamable HTTP clients:

```json
{
  "mcpServers": {
    "promptnest": {
      "type": "http",
      "url": "https://promptnest.langliu1216.workers.dev/mcp",
      "headers": { "Authorization": "Bearer <MCP_API_KEY>" }
    }
  }
}
```

Omit `headers` for read-only access. Claude Code CLI: `claude mcp add --transport http promptnest https://promptnest.langliu1216.workers.dev/mcp --header "Authorization: Bearer <MCP_API_KEY>"`.

### Manual check

```bash
curl -X https://promptnest.langliu1216.workers.dev/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'
```

A wrong `Host` or `Origin` header is rejected with `403` (DNS-rebinding protection); the server's own hostname is always allowed.

## Routing

This project uses [TanStack Router](https://tanstack.com/router) with file-based routing. Routes are managed as files in `src/routes`.

### Adding A Route

To add a new route to your application just add a new file in the `./src/routes` directory.

TanStack will automatically generate the content of the route file for you.

Now that you have two routes you can use a `Link` component to navigate between them.

### Adding Links

To use SPA (Single Page Application) navigation you will need to import the `Link` component from `@tanstack/react-router`.

```tsx
import { Link } from '@tanstack/react-router'
```

Then anywhere in your JSX you can use it like so:

```tsx
<Link to='/about'>About</Link>
```

This will create a link that will navigate to the `/about` route.

More information on the `Link` component can be found in the [Link documentation](https://tanstack.com/router/v1/docs/framework/react/api/router/linkComponent).

### Using A Layout

In the File Based Routing setup the layout is located in `src/routes/__root.tsx`. Anything you add to the root route will appear in all the routes. The route content will appear in the JSX where you render `{children}` in the `shellComponent`.

Here is an example layout that includes a header:

```tsx
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'My App' },
    ],
  }),
  shellComponent: ({ children }) => (
    <html lang='en'>
      <head>
        <HeadContent />
      </head>
      <body>
        <header>
          <nav>
            <Link to='/'>Home</Link>
            <Link to='/about'>About</Link>
          </nav>
        </header>
        {children}
        <Scripts />
      </body>
    </html>
  ),
})
```

More information on layouts can be found in the [Layouts documentation](https://tanstack.com/router/latest/docs/framework/react/guide/routing-concepts#layouts).

## Server Functions

TanStack Start provides server functions that allow you to write server-side code that seamlessly integrates with your client components.

```tsx
import { createServerFn } from '@tanstack/react-start'

const getServerTime = createServerFn({
  method: 'GET',
}).handler(async () => {
  return new Date().toISOString()
})

// Use in a component
function MyComponent() {
  const [time, setTime] = useState('')

  useEffect(() => {
    getServerTime().then(setTime)
  }, [])

  return <div>Server time: {time}</div>
}
```

## API Routes

You can create API routes by using the `server` property in your route definitions:

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

export const Route = createFileRoute('/api/hello')({
  server: {
    handlers: {
      GET: () => json({ message: 'Hello, World!' }),
    },
  },
})
```

## Data Fetching

There are multiple ways to fetch data in your application. You can use TanStack Query to fetch data from a server. But you can also use the `loader` functionality built into TanStack Router to load the data for a route before it's rendered.

For example:

```tsx
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/people')({
  loader: async () => {
    const response = await fetch('https://swapi.dev/api/people')
    return response.json()
  },
  component: PeopleComponent,
})

function PeopleComponent() {
  const data = Route.useLoaderData()
  return (
    <ul>
      {data.results.map((person) => (
        <li key={person.name}>{person.name}</li>
      ))}
    </ul>
  )
}
```

Loaders simplify your data fetching logic dramatically. Check out more information in the [Loader documentation](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading#loader-parameters).

# Demo files

Files prefixed with `demo` can be safely deleted. They are there to provide a starting point for you to play around with the features you've installed.

# Learn More

You can learn more about all of the offerings from TanStack in the [TanStack documentation](https://tanstack.com).

For TanStack Start specific documentation, visit [TanStack Start](https://tanstack.com/start).
