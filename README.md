# @amesio/javascript

Official Amesio JavaScript SDK (CommonJS).

📖 **[Documentation](https://amesio.com/documentation/sdk/javascript)** · 📦 **[NPM](https://www.npmjs.com/package/@amesio/javascript)**

## Quick Start

```javascript
const { Client, UsersWhoamiCommand } = require('@amesio/javascript/v1');

const client = new Client({ endpoint: 'https://api.amesio.com' });
const result = await client.send(new UsersWhoamiCommand({ headers: { authorization: 'Bearer <token>' } }));
```

For full usage and API reference, see the [documentation](https://amesio.com/documentation/sdk/javascript).

## License

[Apache 2.0](./LICENSE)
