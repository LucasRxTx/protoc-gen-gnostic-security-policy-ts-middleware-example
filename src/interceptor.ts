import { Code, ConnectError, createContextKey, Interceptor } from "@connectrpc/connect";
import { decodeJwt as joseDecodeJwt, JWTPayload } from "jose";
import type { SecurityPolicy, SecurityRequirementObject } from "protoc-gen-gnostic-security-policy-ts";
import { securityPolicy } from "./gen/example/v1/example_security_policy.js";

type AuthenticatedUser = {
    userId: string;
};

export const authenticatedUserContextKey = createContextKey<AuthenticatedUser | undefined>(undefined, {
    description: "authenticatedUser",
});

type Jwt = {
    sub: string;
    exp: number;
    aud: string;
    scopes: string[];
}

type JwtPayloadWithScopes = JWTPayload & {
    scopes?: string[];
};

function isJwtExpired(jwt: Jwt): boolean {
    const now = Math.floor(Date.now() / 1000);
    return jwt.exp <= now;
}

function isJwtValid(jwt: Jwt, audience: string): boolean {
    if (jwt.aud !== audience) {
        return false;
    }
    return !isJwtExpired(jwt);
}

function decodeJwt(token: string): Jwt {
    const payload = joseDecodeJwt<JwtPayloadWithScopes>(token);
    const aud = Array.isArray(payload.aud) ? (payload.aud[0] ?? "") : (payload.aud ?? "");
    const scopes = Array.isArray(payload.scopes) ? payload.scopes : [];

    return {
        sub: payload.sub ?? "",
        exp: typeof payload.exp === "number" ? payload.exp : 0,
        aud,
        scopes,
    };
}

function tokenFromAuthHeader(authHeader: string): string {
    if (authHeader.startsWith("Bearer ")) {
        return authHeader.substring("Bearer ".length);
    }
    return "";
}


function satisfiesRequirement(requirement: SecurityRequirementObject, scopes: string[]): boolean {
    const requiredScopes = Object.values(requirement).flat();
    return requiredScopes.every((scope) => scopes.includes(scope));
}

export class AuthInterceptor {
    constructor(
        private readonly audience: string,
        private readonly securityPolicy: SecurityPolicy,
        private readonly globalSecurity: readonly SecurityRequirementObject[] | undefined = undefined,
    ) { }

    public interceptor: Interceptor = (next) => async (req) => {
        const service = req.service.typeName;
        const methodName = req.method.name;
        const rpcName = `${service}/${methodName}`;

        const rpcRequiredScopes = this.securityPolicy[rpcName];
        const effectiveGlobal = this.globalSecurity;
        const isProtected = rpcRequiredScopes !== undefined || effectiveGlobal !== undefined;

        if (isProtected) {
            const authHeader = req.header.get("authorization");
            if (!authHeader) {
                throw new ConnectError("Missing Authorization header", Code.Unauthenticated);
            }

            const token = tokenFromAuthHeader(authHeader);
            if (!token) {
                throw new ConnectError("Invalid Authorization header", Code.Unauthenticated);
            }

            let jwt: Jwt;
            try {
                jwt = decodeJwt(token);
            } catch {
                throw new ConnectError("Invalid token", Code.Unauthenticated);
            }

            if (!isJwtValid(jwt, this.audience)) {
                throw new ConnectError("Invalid or expired token", Code.Unauthenticated);
            }

            const authorized = rpcRequiredScopes !== undefined
                ? satisfiesRequirement(rpcRequiredScopes, jwt.scopes)
                : effectiveGlobal !== undefined && effectiveGlobal.some((req) => satisfiesRequirement(req, jwt.scopes));

            if (!authorized) {
                throw new ConnectError("Insufficient scopes", Code.PermissionDenied);
            }

            // set user info in request-scoped context for downstream handlers
            req.contextValues.set(authenticatedUserContextKey, {
                userId: jwt.sub,
            });
        }

        return await next(req);
    }
}
