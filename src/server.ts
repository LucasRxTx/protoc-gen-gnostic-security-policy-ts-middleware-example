import { createServer } from "node:http2";
import { resolve } from "node:path";
import { ConnectRouter } from "@connectrpc/connect";
import { connectNodeAdapter } from "@connectrpc/connect-node";
import { registerServerReflectionFromFile } from "@lambdalisue/connectrpc-grpcreflect/server";

import { GreeterService } from "./gen/example/v1/example_pb.js";
import { AuthInterceptor, authenticatedUserContextKey } from "./interceptor.js";
import { securityPolicy, globalSecurity } from "./gen/example/v1/example_security_policy.js";

const PORT = Number(process.env.PORT ?? "8080");
const DESCRIPTOR_PATH = resolve(process.cwd(), "protos/descriptors.binpb");

function routes(router: ConnectRouter): void {
    registerServerReflectionFromFile(router, DESCRIPTOR_PATH);

    router.service(GreeterService, {
        async sayHello(req, context) {
            const user = context.values.get(authenticatedUserContextKey);
            const userId = user?.userId ?? "anonymous";

            return {
                message: `Hello ${req.name}, your user ID is ${userId}`,
            };
        },
    });
}

const authInterceptor = new AuthInterceptor("example-service", securityPolicy, globalSecurity);

const handler = connectNodeAdapter({
    routes,
    interceptors: [authInterceptor.interceptor],
});

createServer(handler).listen(PORT, () => {
    console.log(`Connect RPC server listening on http://localhost:${PORT}`);
});
