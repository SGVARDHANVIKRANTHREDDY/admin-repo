/**
 * LOCAL-ONLY "no auth, no database" mode for clicking around the UI before Supabase is set up.
 *
 * Enabled by DEV_AUTH_BYPASS=true in .env.local. Hard-disabled when NODE_ENV === "production",
 * so it can never ship. Every Supabase client becomes an in-memory stub: reads return empty
 * results (plus a fake signed-in dev user/profile), writes return a clear error.
 */

export function isDevAuthBypass() {
  return process.env.NODE_ENV !== "production" && process.env.DEV_AUTH_BYPASS === "true";
}

export const DEV_USER = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "dev@svce.edu.in",
  full_name: "Dev User",
} as const;

const now = new Date().toISOString();

export const DEV_PROFILE = {
  id: DEV_USER.id,
  email: DEV_USER.email,
  full_name: DEV_USER.full_name,
  handle: "dev-user",
  avatar_url: null,
  bio: "Local dev account (DEV_AUTH_BYPASS).",
  institution_id: null,
  department_id: null,
  graduation_year: 2027,
  roll_number: null,
  github_url: null,
  linkedin_url: null,
  visibility: "campus",
  open_to_collab: true,
  status: "active",
  is_external: false,
  consent_at: now,
  onboarded_at: now,
  deletion_requested_at: null,
  created_at: now,
  updated_at: now,
  deleted_at: null,
};

const NO_DB = {
  message: "No database: DEV_AUTH_BYPASS is on (add Supabase keys to use real data).",
};

type Result = {
  data: unknown;
  error: unknown;
  count: number | null;
  status: number;
  statusText: string;
};

/** Chainable, awaitable stand-in for a PostgREST query builder. */
function queryStub(resolve: (s: { single: boolean; head: boolean; write: boolean }) => Result) {
  const state = { single: false, head: false, write: false };
  const proxy: unknown = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === "then") {
        return (ok: (r: Result) => unknown, fail?: (e: unknown) => unknown) =>
          Promise.resolve(resolve(state)).then(ok, fail);
      }
      if (prop === "single" || prop === "maybeSingle") state.single = true;
      if (prop === "insert" || prop === "update" || prop === "upsert" || prop === "delete")
        state.write = true;
      return (...args: unknown[]) => {
        if (prop === "select") {
          const opts = args[1] as { head?: boolean } | undefined;
          if (opts?.head) state.head = true;
        }
        return proxy;
      };
    },
  });
  return proxy;
}

function ok(data: unknown, count: number | null = null): Result {
  return { data, error: null, count, status: 200, statusText: "OK" };
}
function fail(): Result {
  return { data: null, error: NO_DB, count: null, status: 503, statusText: "No database" };
}

/** Permissions are injected by @buildx/auth (which owns the role model). */
let rpcOverrides: Record<string, unknown> = {};
export function setDevRpcResults(results: Record<string, unknown>) {
  rpcOverrides = { ...rpcOverrides, ...results };
}

const devUser = {
  id: DEV_USER.id,
  email: DEV_USER.email,
  aud: "authenticated",
  role: "authenticated",
  app_metadata: {},
  user_metadata: { full_name: DEV_USER.full_name },
  created_at: now,
};

export function createDevStubClient() {
  const asyncOk = (data: unknown) => Promise.resolve({ data, error: null });
  const asyncFail = () => Promise.resolve({ data: null, error: NO_DB });
  const client = {
    from: (table: string) =>
      queryStub(({ single, head, write }) => {
        if (write) return fail();
        if (head) return ok(null, 0);
        if (single) return ok(table === "profiles" ? DEV_PROFILE : null);
        return ok(table === "profiles" ? [DEV_PROFILE] : [], 0);
      }),
    rpc: (fn: string) => queryStub(() => (fn in rpcOverrides ? ok(rpcOverrides[fn]) : ok(null))),
    schema: () => client,
    channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }),
    removeChannel: () => Promise.resolve("ok"),
    auth: {
      getUser: () => asyncOk({ user: devUser }),
      getSession: () => asyncOk({ session: null }),
      getClaims: () =>
        asyncOk({ claims: { sub: DEV_USER.id, email: DEV_USER.email, is_staff: true } }),
      signOut: () => Promise.resolve({ error: null }),
      signInWithOtp: asyncFail,
      verifyOtp: asyncFail,
      signInWithPassword: asyncFail,
      signInWithOAuth: asyncFail,
      exchangeCodeForSession: asyncFail,
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      admin: new Proxy({}, { get: () => asyncFail }),
    },
    storage: {
      from: () => new Proxy({}, { get: () => asyncFail }),
    },
  };
  return client;
}
