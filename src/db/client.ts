import { lookup } from "node:dns";
import { Resolver } from "node:dns/promises";
import { createConnection as connectSocket, type Socket } from "node:net";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

declare global {
  var __lockerPg: ReturnType<typeof postgres> | undefined;
}

const connectTimeout = 10;

function neonDnsFallback({ hostname, port }: URL, servers: string[]) {
  const resolver = new Resolver({ timeout: 2000, tries: 2 });
  resolver.setServers(servers);
  let lookupInProgress: Promise<string[]> | undefined;

  return {
    // Use the original hostname for SNI and certificate verification.
    ssl: { servername: hostname, rejectUnauthorized: true },
    socket: () => new Promise<Socket>((resolve, reject) => {
      const socket = connectSocket({
        host: hostname,
        port: Number(port || 5432),
        lookup(name, options, callback) {
          lookup(name, options, (error, address, family) => {
            if (error?.code !== "ENOTFOUND" && error?.code !== "EAI_AGAIN") {
              callback(error, address, family);
              return;
            }

            lookupInProgress ??= resolver.resolve4(name).finally(() => { lookupInProgress = undefined; });
            void lookupInProgress.then((addresses) => {
              if (options.all) {
                callback(null, addresses.map((address) => ({ address, family: 4 })), 4);
              } else {
                callback(null, addresses[0], 4);
              }
            }, (error: NodeJS.ErrnoException) => callback(error, "", 4));
          });
        },
      });
      // postgres.js starts its connection timer after a custom socket connects.
      const deadline = setTimeout(() => socket.destroy(new Error("Postgres TCP connection timed out")), connectTimeout * 1000);
      socket.once("error", (error) => {
        clearTimeout(deadline);
        reject(error);
      });
      socket.once("connect", () => {
        clearTimeout(deadline);
        resolve(socket);
      });
    }),
  };
}

// Trusted server-only connection to Neon Postgres (DB password — never
// exposed to the client). Authorization is enforced in application code:
// every query filters by the verified session's user id — see
// src/lib/auth.ts and src/lib/cards.ts.
function createConnection() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const servers = process.env.NODE_ENV === "development"
    ? process.env.LOCKER_DEV_DNS_SERVERS?.split(",").map((server) => server.trim()).filter(Boolean)
    : undefined;
  const endpoint = servers?.length ? new URL(url) : undefined;
  const fallback = endpoint?.hostname.endsWith(".neon.tech") && servers ? neonDnsFallback(endpoint, servers) : undefined;

  return postgres(url, {
    ...fallback,
    prepare: false,
    max: 5,
    // Fail fast instead of hanging a page if the DB is unreachable...
    connect_timeout: connectTimeout,
    // ...and recycle idle connections before the server/pooler drops them
    // out from under us.
    idle_timeout: 20,
    max_lifetime: 60 * 30,
  });
}

// Cache on globalThis so Next.js dev-mode hot reload doesn't open a new
// connection pool on every edit.
const client = global.__lockerPg ?? createConnection();
if (process.env.NODE_ENV !== "production") {
  global.__lockerPg = client;
}

export const db = drizzle(client, { schema });
