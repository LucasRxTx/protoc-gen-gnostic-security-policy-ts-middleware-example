import { SignJWT } from "jose";

const now = Math.floor(Date.now() / 1000);
const subject = process.env.JWT_SUB ?? "postman-user";
const audience = process.env.JWT_AUD ?? "example-service";
const scopes = (process.env.JWT_SCOPES ?? "user:read,admin:read-all")
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean);
const expiresInSeconds = Number(process.env.JWT_EXPIRES_IN_SECONDS ?? "3600");
const secret = process.env.JWT_SECRET ?? "dev-secret-change-me";

if (!Number.isFinite(expiresInSeconds) || expiresInSeconds <= 0) {
    console.error("JWT_EXPIRES_IN_SECONDS must be a positive number");
    process.exit(1);
}

const key = new TextEncoder().encode(secret);

const token = await new SignJWT({ scopes })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(subject)
    .setAudience(audience)
    .setIssuedAt(now)
    .setExpirationTime(now + expiresInSeconds)
    .sign(key);

console.log(token);