// src/shared/constants.ts
var challengeOrigin = "https://challenges.cloudflare.com";
var scriptUrl = `${challengeOrigin}/turnstile/v0/api.js?render=explicit`;
var siteverifyUrl = `${challengeOrigin}/turnstile/v0/siteverify`;
var testKeys = {
  siteKey: {
    passes: "1x00000000000000000000AA",
    fails: "2x00000000000000000000AB",
    passesInvisible: "1x00000000000000000000BB",
    failsInvisible: "2x00000000000000000000BB",
    interactive: "3x00000000000000000000FF"
  },
  secretKey: {
    passes: "1x0000000000000000000000000000000AA",
    fails: "2x0000000000000000000000000000000AA",
    spent: "3x0000000000000000000000000000000AA"
  },
  dummyToken: "XXXX.DUMMY.TOKEN.XXXX"
};
// src/testing/constants.ts
var fakeTokenPrefix = "turnstile-test";
var testTokens = {
  invalid: "turnstile-test-invalid",
  spent: "turnstile-test-spent",
  outage: "turnstile-test-outage",
  internalError: "turnstile-test-internal-error",
  hang: "turnstile-test-hang"
};
// src/testing/script.ts
var fakeScript = (options = {}) => `(() => {
  const autoSolve = ${String(options.autoSolve ?? true)};
  const widgets = new Map();
  const renders = [];
  let count = 0;
  // An action on no widget waits for the next one, which a test may drive before it has rendered.
  const pending = [];
  const act = (id, action) => {
    const key = id ?? [...widgets.keys()].at(-1);
    if (key === undefined) pending.push(action);
    else action(widgets.get(key));
  };
  const tokenFor = (options) =>
    ["turnstile-test", options.action ?? "", location.hostname, crypto.randomUUID()].join(":");
  const fake = {
    renders,
    live: () => [...widgets.keys()],
    solve: (id) => act(id, (options) => options?.callback?.(tokenFor(options))),
    issue: (token, id) => act(id, (options) => options?.callback?.(token)),
    expire: (id) => act(id, (options) => options?.["expired-callback"]?.()),
    fail: (id) => act(id, (options) => options?.["error-callback"]?.("300030")),
  };
  window.turnstileFake = fake;
  window.turnstile = {
    render(element, options) {
      const id = "turnstile-fake-" + ++count;
      widgets.set(id, options);
      const { callback, ...shown } = options;
      renders.push({ id, ...Object.fromEntries(Object.entries(shown).filter(([, value]) => typeof value !== "function")) });
      element.setAttribute("data-turnstile-fake", id);
      element.textContent = "Turnstile (fake)";
      const queued = pending.splice(0);
      setTimeout(() => {
        if (!widgets.has(id)) return;
        if (queued.length === 0 && autoSolve) fake.solve(id);
        for (const action of queued) action(widgets.get(id));
      }, 0);
      return id;
    },
    remove(id) { widgets.delete(id); },
    reset() {},
    getResponse() {},
  };
})();`;
// node_modules/.bun/effect@4.2.1/node_modules/effect/dist/Function.js
var dual = function(arity, body) {
  switch (arity) {
    case 0:
    case 1:
      throw new RangeError(`Invalid arity ${arity}`);
    case 2:
      return function(a, b) {
        if (arguments.length >= 2) {
          return body(a, b);
        }
        return function(self) {
          return body(self, a);
        };
      };
    case 3:
      return function(a, b, c) {
        if (arguments.length >= 3) {
          return body(a, b, c);
        }
        return function(self) {
          return body(self, a, b);
        };
      };
  }
  return function() {
    if (typeof arity === "function" ? arity(arguments) : arguments.length >= arity) {
      return body.apply(this, arguments);
    }
    const args = Array.prototype.slice.call(arguments);
    return (self) => body(self, ...args);
  };
};

// node_modules/.bun/effect@4.2.1/node_modules/effect/dist/Array.js
var Array2 = globalThis.Array;
var fromIterable = (collection) => Array2.isArray(collection) ? collection : Array2.from(collection);
var isArray = Array2.isArray;
var map = /* @__PURE__ */ dual(2, (self, f) => self.map(f));
var join = /* @__PURE__ */ dual(2, (self, sep) => fromIterable(self).join(sep));

// node_modules/.bun/effect@4.2.1/node_modules/effect/dist/internal/uuid.js
var hex = /* @__PURE__ */ Array.from({
  length: 256
}, (_, byte) => byte.toString(16).padStart(2, "0"));
var stringify = (bytes) => {
  if (bytes.length < 16) {
    return [bytes.subarray(0, 4), bytes.subarray(4, 6), bytes.subarray(6, 8), bytes.subarray(8, 10), bytes.subarray(10, 16)].map((segment) => Array.from(segment, (byte) => hex[byte]).join("")).join("-");
  }
  return hex[bytes[0]] + hex[bytes[1]] + hex[bytes[2]] + hex[bytes[3]] + "-" + hex[bytes[4]] + hex[bytes[5]] + "-" + hex[bytes[6]] + hex[bytes[7]] + "-" + hex[bytes[8]] + hex[bytes[9]] + "-" + hex[bytes[10]] + hex[bytes[11]] + hex[bytes[12]] + hex[bytes[13]] + hex[bytes[14]] + hex[bytes[15]];
};
var v4Bytes = (bytes) => {
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  return bytes;
};
var maxV7Timestamp = 2 ** 48 - 1;
var maxV7Counter = 2 ** 42 - 1;

// node_modules/.bun/effect@4.2.1/node_modules/effect/dist/crypto/SecureRandom.js
var checkSize = (size) => {
  if (!Number.isSafeInteger(size) || size < 0) {
    throw new RangeError("size must be a non-negative safe integer");
  }
};
var makeUuid = (bytes, randomBytes, format) => {
  const uuid = bytes(randomBytes(16));
  return format === "bytes" ? uuid : stringify(uuid);
};
var fillRandom = (crypto, size) => {
  const bytes = new Uint8Array(size);
  for (let offset = 0;offset < size; offset += 65536) {
    crypto.getRandomValues(bytes.subarray(offset, offset + 65536));
  }
  return bytes;
};
var randomBytesUnsafe = (size) => {
  checkSize(size);
  return fillRandom(globalThis.crypto, size);
};
var uuidV4Unsafe = (options) => makeUuid(v4Bytes, randomBytesUnsafe, options?.format);
// src/testing/token.ts
var fakeToken = (issued) => join([fakeTokenPrefix, issued.action, issued.hostname, uuidV4Unsafe()], ":");
// src/playwright/fake.ts
var routeTurnstile = (page, options = {}) => {
  let loads = 0;
  return page.route(`${challengeOrigin}/**`, (route) => {
    loads += 1;
    if (loads <= (options.failedLoads ?? 0))
      return route.abort();
    return route.fulfill({ contentType: "application/javascript", body: fakeScript(options) });
  });
};
var whenLoaded = (expression) => `(async () => {
  while (window.turnstileFake === undefined) await new Promise((resolve) => setTimeout(resolve, 10));
  return ${expression};
})()`;
var call = (page, method, ...args) => page.evaluate(whenLoaded(`window.turnstileFake.${method}(${join(map(args, (arg) => `"${arg}"`), ", ")})`));
var fakeWidget = (page) => ({
  solve: () => call(page, "solve"),
  issue: (token) => call(page, "issue", token),
  expire: () => call(page, "expire"),
  fail: () => call(page, "fail"),
  renders: () => page.evaluate("window.turnstileFake?.renders ?? []"),
  live: () => page.evaluate("window.turnstileFake?.live() ?? []")
});
export {
  challengeOrigin,
  fakeScript,
  fakeToken,
  fakeWidget,
  routeTurnstile,
  testKeys,
  testTokens
};
