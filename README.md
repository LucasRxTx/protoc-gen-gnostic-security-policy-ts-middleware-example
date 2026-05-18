# security-policy-middleware

TypeScript Connect RPC server implementation for the protos in `protos/`, with `protoc`-based code generation and a private GitHub-hosted security policy plugin.

## Requirements

- Node.js 20+
- Buf CLI (installed via dev dependency in this project)
- GitHub access to `LucasRxTx/protoc-gen-gnostic-security-policy-ts`

## Install

```bash
npm install
```

## Generate code

```bash
npm run proto:generate
```

This runs `buf dep update`, `buf generate`, and then normalizes generated security policy files to the middleware-friendly TypeScript map format.

Generation outputs:

- Connect/ES TypeScript files in `src/gen/`
- Security policy TypeScript files in `src/gen-security-policy/` with RPC-path keys (for example: `"example.v1.GreeterService/SayHello"`)

## Run server

```bash
npm run dev
```

The server binds to `PORT` (default `8080`) and exposes the generated Connect RPC endpoint for `example.v1.GreeterService`.

## Generate a JWT for Postman

```bash
npm run jwt:generate
```

This prints a JWT with defaults that satisfy the middleware:

- audience: `example-service`
- subject: `postman-user`
- scopes: `user:read,admin:read-all`
- expiration: 1 hour

Optional overrides:

```bash
JWT_SUB=my-user-id JWT_AUD=example-service JWT_SCOPES=user:read JWT_EXPIRES_IN_SECONDS=7200 JWT_SECRET=my-secret npm run jwt:generate
```

Use the token in Postman as:

- Authorization header: `Bearer <token>`
