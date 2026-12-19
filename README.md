# @amesio/javascript

[![npm](https://img.shields.io/npm/v/@amesio/javascript)](https://www.npmjs.com/package/@amesio/javascript)

Official Amesio JavaScript SDK (CommonJS).

📖 **[Documentation](https://amesio.com/business/docs/sdks/javascript)** · 📦 **[NPM](https://www.npmjs.com/package/@amesio/javascript)**

## Install

- **npm**: [@amesio/javascript](https://www.npmjs.com/package/@amesio/javascript)

  ```bash
  npm install @amesio/javascript
  ```

The SDK is CommonJS, so it is on npm alone: JSR takes ES modules only.

## Supported runtimes

- Node.js `>=22.0.0` (the package's `engines`).
- Cloudflare Workers, tested on workerd 1.20261216.1, bundled by Wrangler with no `nodejs_compat` flag.

## Quick start

```javascript
const { Client, ClientV1WorkspacesReadWorkspaceBookingsCommand } = require('@amesio/javascript');

// Server-side code: a workspace API key, sent as `X-API-Key`.
const client = new Client({
  apiKey: process.env.AMESIO_API_KEY,
});

async function main() {
  const result = await client.send(new ClientV1WorkspacesReadWorkspaceBookingsCommand({
    params: {
      workspaceId: '<workspace-id>',
    },
    query: {
      limit: 25,
    },
  }));

  for (const booking of result.body.items) {
    console.log(booking.id, booking.startAt);
  }
}

main();
```

### Cloudflare Workers

A worker is an ES module; Wrangler bundles the CommonJS package into it. The
key is a secret of the worker, which reaches the handler in `env`.

```javascript workerd
import { Client, ClientV1WorkspacesReadWorkspaceBookingsCommand } from '@amesio/javascript';

export default {
  async fetch(_request, env) {
    const client = new Client({
      apiKey: env.AMESIO_API_KEY,
    });

    const result = await client.send(new ClientV1WorkspacesReadWorkspaceBookingsCommand({
      params: {
        workspaceId: '<workspace-id>',
      },
      query: {
        limit: 25,
      },
    }), {
      raiseOnError: false,
    });

    if (!result.success) {
      return Response.json(result.body, {
        status: Number(result.statusCode),
      });
    }

    return Response.json(result.body.items.map((booking) => ({
      id: booking.id,
      startAt: booking.startAt,
    })));
  },
};
```

```bash
npm install @amesio/javascript
npx wrangler secret put AMESIO_API_KEY
npx wrangler deploy
```

`require('@amesio/javascript')` gives the latest API version, the same as
`require('@amesio/javascript/v1')` today; require the subpath to stay on that
version when a later one ships. Requests go to
`https://api.amesio.com`; pass `endpoint` to send them elsewhere.

## Authentication

| Option | Sent as | For |
| --- | --- | --- |
| `apiKey` | `X-API-Key: <key>` | Server-side code acting for your own workspace. Never ship a key to a browser or an app. |
| `accessToken` | `Authorization: Bearer <token>` | An app's OAuth access token, for workspaces and people who installed it. |

Pass one or the other, not both. An API key cannot book, move or cancel a
booking, charge, or add a client: those take an app's access token.

A credential for one request goes in `send`'s options, beside `raiseOnError`:
a credential given to `send` replaces the client's for that request only,
retries included, and headers set on the command itself still win. The client
keeps its own for the next request; both at once throw, and nothing is sent.

```javascript
const theirs = await client.send(command, {
  accessToken: '<user-access-token>',
});
```

## Errors

`client.send()` retries a 429 or a 5xx (three times by default, with
exponential backoff), then throws a typed error for any non-2xx answer:

```javascript
const { NotFoundError, RateLimitError, UnauthorizedError } = require('@amesio/javascript');

try {
  await client.send(command);
} catch (error) {
  if (error instanceof UnauthorizedError) {
    // The key or token was refused.
  } else if (error instanceof NotFoundError) {
    // Nothing there, or not visible to this credential.
  } else if (error instanceof RateLimitError) {
    // Still limited after the retries.
  }

  console.error(error.statusCode, error.body);
}
```

Every error class extends `AmesioError`. Pass `{ raiseOnError: false }` as
`send`'s second argument to get `{ success, statusCode, headers, body }` back
instead of a throw.

## Pagination

List operations answer `{ items, nextCursor }`. Pass `nextCursor` back as
`cursor` until it is `null`:

```javascript
let cursor;

do {
  const page = await client.send(new ClientV1WorkspacesReadWorkspaceBookingsCommand({
    params: {
      workspaceId: '<workspace-id>',
    },
    query: {
      cursor,
      limit: 100,
    },
  }));

  console.log(page.body.items.length);
  cursor = page.body.nextCursor ?? undefined;
} while (cursor);
```

For every operation, its parameters and its answers, see the
[documentation](https://amesio.com/business/docs/sdks/javascript).

## Telemetry

Every request this SDK sends carries an `X-User-Agent` header naming the SDK and its version, for example `amesio-javascript/1.0.0`, preceded by any `name/version` products you pass in `userAgentProducts`. Nothing else about the machine it runs on is collected: never host names, internal IP addresses, directory paths, environment variables, installed package lists, the language or runtime version, the operating system or the user. The SDK never sets or changes the standard `User-Agent` header, which stays whatever your runtime or browser sends.

Amesio uses this header only for maintaining API compatibility, debugging, and planning SDK deprecations. It keeps only aggregate counts per software name and version, never stored with your account, API key or IP address. See the [Privacy Policy](https://amesio.com/legal/privacy).

To turn it off, pass `telemetryDisabled: true` when you create the client, or set the environment variable `AMESIO_TELEMETRY_DISABLED=1`. The SDK then sends no `X-User-Agent`. A browser has no environment variables, so there only `telemetryDisabled` turns it off.

For example:

```javascript
const { Client } = require('@amesio/javascript');

const client = new Client({
  apiKey: process.env.AMESIO_API_KEY,
  telemetryDisabled: true,
});
```

## License

[Apache 2.0](./LICENSE)
