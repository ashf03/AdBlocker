(() => {
  const chain = (owner, path) => {
    const parts = path.split(".");
    let current = owner;
    for (let i = 0; i < parts.length - 1; i += 1) {
      if (current[parts[i]] === undefined) current[parts[i]] = {};
      current = current[parts[i]];
    }
    return { current, key: parts[parts.length - 1] };
  };
  const match = (value, expected) => {
    if (!expected) return true;
    try { return new RegExp(expected).test(String(value)); } catch { return String(value).includes(expected); }
  };
  window.__adblockScriptlets = {
    "abort-on-property-read"(property) {
      const { current, key } = chain(window, property);
      Object.defineProperty(current, key, { configurable: true, get() { throw new ReferenceError(property); } });
    },
    "abort-on-property-write"(property) {
      const { current, key } = chain(window, property);
      Object.defineProperty(current, key, { configurable: true, set() { throw new ReferenceError(property); } });
    },
    "abort-current-inline-script"(property, search) {
      const { current, key } = chain(window, property);
      let value = current[key];
      Object.defineProperty(current, key, {
        configurable: true,
        get() { return value; },
        set(next) {
          const script = document.currentScript;
          if (script && match(script.textContent || "", search)) throw new ReferenceError(property);
          value = next;
        }
      });
    },
    "set-constant"(property, raw) {
      const map = { undefined, false: false, true: true, null: null, noopFunc() {}, trueFunc() { return true; }, falseFunc() { return false; } };
      const value = Object.prototype.hasOwnProperty.call(map, raw) ? map[raw] : raw;
      const { current, key } = chain(window, property);
      Object.defineProperty(current, key, { configurable: true, get() { return value; }, set() {} });
    },
    "prevent-fetch"(pattern) {
      const original = window.fetch;
      window.fetch = function(input, init) {
        const url = typeof input === "string" ? input : input && input.url;
        if (match(url || "", pattern)) return Promise.resolve(new Response("", { status: 200 }));
        return original.call(this, input, init);
      };
    },
    "prevent-xhr"(pattern) {
      const open = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        this.__adblockBlocked = match(String(url), pattern);
        return open.call(this, method, url, ...rest);
      };
      const send = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.send = function(...args) {
        if (this.__adblockBlocked) return;
        return send.apply(this, args);
      };
    },
    "prevent-window-open"(pattern) {
      const original = window.open;
      window.open = function(url, ...rest) {
        if (!pattern || match(String(url || ""), pattern)) return null;
        return original.call(this, url, ...rest);
      };
    },
    "addEventListener-defuser"(type, pattern) {
      const original = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function(name, listener, options) {
        if (name === type && match(String(listener), pattern || "")) return;
        return original.call(this, name, listener, options);
      };
    },
    "prevent-setTimeout"(pattern) {
      const original = window.setTimeout;
      window.setTimeout = function(handler, timeout, ...rest) {
        if (match(String(handler), pattern || "")) return 0;
        return original.call(this, handler, timeout, ...rest);
      };
    },
    "prevent-setInterval"(pattern) {
      const original = window.setInterval;
      window.setInterval = function(handler, timeout, ...rest) {
        if (match(String(handler), pattern || "")) return 0;
        return original.call(this, handler, timeout, ...rest);
      };
    },
    "json-prune"(rawPath) {
      const original = JSON.parse;
      JSON.parse = function(text, reviver) {
        const value = original.call(this, text, reviver);
        if (rawPath && value && typeof value === "object") {
          const parts = rawPath.split(".");
          let current = value;
          for (let i = 0; i < parts.length - 1; i += 1) current = current && current[parts[i]];
          if (current) delete current[parts[parts.length - 1]];
        }
        return value;
      };
    },
    "remove-attr"(attr, selector) {
      const run = () => document.querySelectorAll(selector || "[" + attr + "]").forEach((node) => node.removeAttribute(attr));
      run();
      new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
    },
    "remove-class"(className, selector) {
      const run = () => document.querySelectorAll(selector || "." + className).forEach((node) => node.classList.remove(className));
      run();
      new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
    },
    "href-sanitizer"(selector, attribute) {
      const attr = attribute || "href";
      const run = () => document.querySelectorAll(selector || "a[" + attr + "]").forEach((node) => {
        const value = node.getAttribute(attr);
        if (!value) return;
        try {
          const url = new URL(value, location.href);
          const cleaned = url.searchParams.get("url") || url.searchParams.get("u") || url.searchParams.get("redirect");
          if (cleaned) node.setAttribute(attr, cleaned);
        } catch {}
      });
      run();
      new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
    },
    "set-local-storage-item"(key, value) {
      try { localStorage.setItem(key, value); } catch {}
    },
    "cookie-remover"(pattern) {
      document.cookie.split(";").map((part) => part.split("=")[0].trim()).forEach((name) => {
        if (match(name, pattern || "")) document.cookie = name + "=; Max-Age=0; path=/";
      });
    }
  };
})();
(() => {
  const host = location.hostname.toLowerCase();
  const rules = [];
  const matches = (domains, excluded) => {
    if (excluded.some((domain) => host === domain || host.endsWith("." + domain))) return false;
    if (domains.length === 0) return true;
    return domains.some((domain) => host === domain || host.endsWith("." + domain));
  };
  const excepted = new Set();
  for (const rule of rules) {
    if (!rule.isException || !matches(rule.domains, rule.excludedDomains)) continue;
    excepted.add(rule.name + "\0" + rule.args.join("\0"));
  }
  for (const rule of rules) {
    if (rule.isException || !matches(rule.domains, rule.excludedDomains)) continue;
    if (excepted.has(rule.name + "\0" + rule.args.join("\0"))) continue;
    const fn = window.__adblockScriptlets && window.__adblockScriptlets[rule.name];
    if (typeof fn === "function") fn(...rule.args);
  }
})();
