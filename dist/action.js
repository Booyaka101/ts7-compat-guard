"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// node_modules/semver/internal/constants.js
var require_constants = __commonJS({
  "node_modules/semver/internal/constants.js"(exports2, module2) {
    "use strict";
    var SEMVER_SPEC_VERSION = "2.0.0";
    var MAX_LENGTH = 256;
    var MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER || /* istanbul ignore next */
    9007199254740991;
    var MAX_SAFE_COMPONENT_LENGTH = 16;
    var MAX_SAFE_BUILD_LENGTH = MAX_LENGTH - 6;
    var WHITESPACE_CHARACTERS = [
      "	",
      "\n",
      "\v",
      "\f",
      "\r",
      " ",
      "\xA0",
      "\u1680",
      "\u2000",
      "\u2001",
      "\u2002",
      "\u2003",
      "\u2004",
      "\u2005",
      "\u2006",
      "\u2007",
      "\u2008",
      "\u2009",
      "\u200A",
      "\u2028",
      "\u2029",
      "\u202F",
      "\u205F",
      "\u3000",
      "\uFEFF"
    ];
    var RELEASE_TYPES = [
      "major",
      "premajor",
      "minor",
      "preminor",
      "patch",
      "prepatch",
      "prerelease"
    ];
    module2.exports = {
      MAX_LENGTH,
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_SAFE_INTEGER,
      WHITESPACE_CHARACTERS,
      RELEASE_TYPES,
      SEMVER_SPEC_VERSION,
      FLAG_INCLUDE_PRERELEASE: 1,
      FLAG_LOOSE: 2
    };
  }
});

// node_modules/semver/internal/debug.js
var require_debug = __commonJS({
  "node_modules/semver/internal/debug.js"(exports2, module2) {
    "use strict";
    var debug = typeof process === "object" && process.env && process.env.NODE_DEBUG && /\bsemver\b/i.test(process.env.NODE_DEBUG) ? (...args) => console.error("SEMVER", ...args) : () => {
    };
    module2.exports = debug;
  }
});

// node_modules/semver/internal/re.js
var require_re = __commonJS({
  "node_modules/semver/internal/re.js"(exports2, module2) {
    "use strict";
    var {
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_LENGTH
    } = require_constants();
    var debug = require_debug();
    exports2 = module2.exports = {};
    var re = exports2.re = [];
    var safeRe = exports2.safeRe = [];
    var src = exports2.src = [];
    var safeSrc = exports2.safeSrc = [];
    var t = exports2.t = {};
    var R = 0;
    var LETTERDASHNUMBER = "[a-zA-Z0-9-]";
    var safeRegexReplacements = [
      ["\\s", 1],
      ["\\d", MAX_LENGTH],
      [LETTERDASHNUMBER, MAX_SAFE_BUILD_LENGTH]
    ];
    var makeSafeRegex = (value) => {
      for (const [token, max] of safeRegexReplacements) {
        value = value.split(`${token}*`).join(`${token}{0,${max}}`).split(`${token}+`).join(`${token}{1,${max}}`);
      }
      return value;
    };
    var createToken = (name, value, isGlobal) => {
      const safe = makeSafeRegex(value);
      const index = R++;
      debug(name, index, value);
      t[name] = index;
      src[index] = value;
      safeSrc[index] = safe;
      re[index] = new RegExp(value, isGlobal ? "g" : void 0);
      safeRe[index] = new RegExp(safe, isGlobal ? "g" : void 0);
    };
    createToken("NUMERICIDENTIFIER", "0|[1-9]\\d*");
    createToken("NUMERICIDENTIFIERLOOSE", "\\d+");
    createToken("NONNUMERICIDENTIFIER", `\\d*[a-zA-Z-]${LETTERDASHNUMBER}*`);
    createToken("MAINVERSION", `(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})`);
    createToken("MAINVERSIONLOOSE", `(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASEIDENTIFIER", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIER]})`);
    createToken("PRERELEASEIDENTIFIERLOOSE", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASE", `(?:-(${src[t.PRERELEASEIDENTIFIER]}(?:\\.${src[t.PRERELEASEIDENTIFIER]})*))`);
    createToken("PRERELEASELOOSE", `(?:-?(${src[t.PRERELEASEIDENTIFIERLOOSE]}(?:\\.${src[t.PRERELEASEIDENTIFIERLOOSE]})*))`);
    createToken("BUILDIDENTIFIER", `${LETTERDASHNUMBER}+`);
    createToken("BUILD", `(?:\\+(${src[t.BUILDIDENTIFIER]}(?:\\.${src[t.BUILDIDENTIFIER]})*))`);
    createToken("FULLPLAIN", `v?${src[t.MAINVERSION]}${src[t.PRERELEASE]}?${src[t.BUILD]}?`);
    createToken("FULL", `^${src[t.FULLPLAIN]}$`);
    createToken("LOOSEPLAIN", `[v=\\s]*${src[t.MAINVERSIONLOOSE]}${src[t.PRERELEASELOOSE]}?${src[t.BUILD]}?`);
    createToken("LOOSE", `^${src[t.LOOSEPLAIN]}$`);
    createToken("GTLT", "((?:<|>)?=?)");
    createToken("XRANGEIDENTIFIERLOOSE", `${src[t.NUMERICIDENTIFIERLOOSE]}|x|X|\\*`);
    createToken("XRANGEIDENTIFIER", `${src[t.NUMERICIDENTIFIER]}|x|X|\\*`);
    createToken("XRANGEPLAIN", `[v=\\s]*(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:${src[t.PRERELEASE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGEPLAINLOOSE", `[v=\\s]*(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:${src[t.PRERELEASELOOSE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAIN]}$`);
    createToken("XRANGELOOSE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COERCEPLAIN", `${"(^|[^\\d])(\\d{1,"}${MAX_SAFE_COMPONENT_LENGTH}})(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?`);
    createToken("COERCE", `${src[t.COERCEPLAIN]}(?:$|[^\\d])`);
    createToken("COERCEFULL", src[t.COERCEPLAIN] + `(?:${src[t.PRERELEASE]})?(?:${src[t.BUILD]})?(?:$|[^\\d])`);
    createToken("COERCERTL", src[t.COERCE], true);
    createToken("COERCERTLFULL", src[t.COERCEFULL], true);
    createToken("LONETILDE", "(?:~>?)");
    createToken("TILDETRIM", `(\\s*)${src[t.LONETILDE]}\\s+`, true);
    exports2.tildeTrimReplace = "$1~";
    createToken("TILDE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAIN]}$`);
    createToken("TILDELOOSE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("LONECARET", "(?:\\^)");
    createToken("CARETTRIM", `(\\s*)${src[t.LONECARET]}\\s+`, true);
    exports2.caretTrimReplace = "$1^";
    createToken("CARET", `^${src[t.LONECARET]}${src[t.XRANGEPLAIN]}$`);
    createToken("CARETLOOSE", `^${src[t.LONECARET]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COMPARATORLOOSE", `^${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]})$|^$`);
    createToken("COMPARATOR", `^${src[t.GTLT]}\\s*(${src[t.FULLPLAIN]})$|^$`);
    createToken("COMPARATORTRIM", `(\\s*)${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]}|${src[t.XRANGEPLAIN]})`, true);
    exports2.comparatorTrimReplace = "$1$2$3";
    createToken("HYPHENRANGE", `^\\s*(${src[t.XRANGEPLAIN]})\\s+-\\s+(${src[t.XRANGEPLAIN]})\\s*$`);
    createToken("HYPHENRANGELOOSE", `^\\s*(${src[t.XRANGEPLAINLOOSE]})\\s+-\\s+(${src[t.XRANGEPLAINLOOSE]})\\s*$`);
    createToken("STAR", "(<|>)?=?\\s*\\*");
    createToken("GTE0", "^\\s*>=\\s*0\\.0\\.0\\s*$");
    createToken("GTE0PRE", "^\\s*>=\\s*0\\.0\\.0-0\\s*$");
  }
});

// node_modules/semver/internal/parse-options.js
var require_parse_options = __commonJS({
  "node_modules/semver/internal/parse-options.js"(exports2, module2) {
    "use strict";
    var looseOption = Object.freeze({ loose: true });
    var emptyOpts = Object.freeze({});
    var parseOptions = (options) => {
      if (!options) {
        return emptyOpts;
      }
      if (typeof options !== "object") {
        return looseOption;
      }
      return options;
    };
    module2.exports = parseOptions;
  }
});

// node_modules/semver/internal/identifiers.js
var require_identifiers = __commonJS({
  "node_modules/semver/internal/identifiers.js"(exports2, module2) {
    "use strict";
    var numeric = /^[0-9]+$/;
    var compareIdentifiers = (a, b) => {
      if (typeof a === "number" && typeof b === "number") {
        return a === b ? 0 : a < b ? -1 : 1;
      }
      const anum = numeric.test(a);
      const bnum = numeric.test(b);
      if (anum && bnum) {
        a = +a;
        b = +b;
      }
      return a === b ? 0 : anum && !bnum ? -1 : bnum && !anum ? 1 : a < b ? -1 : 1;
    };
    var rcompareIdentifiers = (a, b) => compareIdentifiers(b, a);
    module2.exports = {
      compareIdentifiers,
      rcompareIdentifiers
    };
  }
});

// node_modules/semver/classes/semver.js
var require_semver = __commonJS({
  "node_modules/semver/classes/semver.js"(exports2, module2) {
    "use strict";
    var debug = require_debug();
    var { MAX_LENGTH, MAX_SAFE_INTEGER } = require_constants();
    var { safeRe: re, t } = require_re();
    var parseOptions = require_parse_options();
    var { compareIdentifiers } = require_identifiers();
    var isPrereleaseIdentifier = (prerelease, identifier) => {
      const identifiers = identifier.split(".");
      if (identifiers.length > prerelease.length) {
        return false;
      }
      for (let i = 0; i < identifiers.length; i++) {
        if (compareIdentifiers(prerelease[i], identifiers[i]) !== 0) {
          return false;
        }
      }
      return true;
    };
    var SemVer = class _SemVer {
      constructor(version, options) {
        options = parseOptions(options);
        if (version instanceof _SemVer) {
          if (version.loose === !!options.loose && version.includePrerelease === !!options.includePrerelease) {
            return version;
          } else {
            version = version.version;
          }
        } else if (typeof version !== "string") {
          throw new TypeError(`Invalid version. Must be a string. Got type "${typeof version}".`);
        }
        if (version.length > MAX_LENGTH) {
          throw new TypeError(
            `version is longer than ${MAX_LENGTH} characters`
          );
        }
        debug("SemVer", version, options);
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        const m = version.trim().match(options.loose ? re[t.LOOSE] : re[t.FULL]);
        if (!m) {
          throw new TypeError(`Invalid Version: ${version}`);
        }
        this.raw = version;
        this.major = +m[1];
        this.minor = +m[2];
        this.patch = +m[3];
        if (this.major > MAX_SAFE_INTEGER || this.major < 0) {
          throw new TypeError("Invalid major version");
        }
        if (this.minor > MAX_SAFE_INTEGER || this.minor < 0) {
          throw new TypeError("Invalid minor version");
        }
        if (this.patch > MAX_SAFE_INTEGER || this.patch < 0) {
          throw new TypeError("Invalid patch version");
        }
        if (!m[4]) {
          this.prerelease = [];
        } else {
          this.prerelease = m[4].split(".").map((id) => {
            if (/^[0-9]+$/.test(id)) {
              const num = +id;
              if (num >= 0 && num < MAX_SAFE_INTEGER) {
                return num;
              }
            }
            return id;
          });
        }
        this.build = m[5] ? m[5].split(".") : [];
        this.format();
      }
      format() {
        this.version = `${this.major}.${this.minor}.${this.patch}`;
        if (this.prerelease.length) {
          this.version += `-${this.prerelease.join(".")}`;
        }
        return this.version;
      }
      toString() {
        return this.version;
      }
      compare(other) {
        debug("SemVer.compare", this.version, this.options, other);
        if (!(other instanceof _SemVer)) {
          if (typeof other === "string" && other === this.version) {
            return 0;
          }
          other = new _SemVer(other, this.options);
        }
        if (other.version === this.version) {
          return 0;
        }
        return this.compareMain(other) || this.comparePre(other);
      }
      compareMain(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.major < other.major) {
          return -1;
        }
        if (this.major > other.major) {
          return 1;
        }
        if (this.minor < other.minor) {
          return -1;
        }
        if (this.minor > other.minor) {
          return 1;
        }
        if (this.patch < other.patch) {
          return -1;
        }
        if (this.patch > other.patch) {
          return 1;
        }
        return 0;
      }
      comparePre(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.prerelease.length && !other.prerelease.length) {
          return -1;
        } else if (!this.prerelease.length && other.prerelease.length) {
          return 1;
        } else if (!this.prerelease.length && !other.prerelease.length) {
          return 0;
        }
        let i = 0;
        do {
          const a = this.prerelease[i];
          const b = other.prerelease[i];
          debug("prerelease compare", i, a, b);
          if (a === void 0 && b === void 0) {
            return 0;
          } else if (b === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b) {
            continue;
          } else {
            return compareIdentifiers(a, b);
          }
        } while (++i);
      }
      compareBuild(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        let i = 0;
        do {
          const a = this.build[i];
          const b = other.build[i];
          debug("build compare", i, a, b);
          if (a === void 0 && b === void 0) {
            return 0;
          } else if (b === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b) {
            continue;
          } else {
            return compareIdentifiers(a, b);
          }
        } while (++i);
      }
      // preminor will bump the version up to the next minor release, and immediately
      // down to pre-release. premajor and prepatch work the same way.
      inc(release, identifier, identifierBase) {
        if (release.startsWith("pre")) {
          if (!identifier && identifierBase === false) {
            throw new Error("invalid increment argument: identifier is empty");
          }
          if (identifier) {
            const match = `-${identifier}`.match(this.options.loose ? re[t.PRERELEASELOOSE] : re[t.PRERELEASE]);
            if (!match || match[1] !== identifier) {
              throw new Error(`invalid identifier: ${identifier}`);
            }
          }
        }
        switch (release) {
          case "premajor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor = 0;
            this.major++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "preminor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "prepatch":
            this.prerelease.length = 0;
            this.inc("patch", identifier, identifierBase);
            this.inc("pre", identifier, identifierBase);
            break;
          // If the input is a non-prerelease version, this acts the same as
          // prepatch.
          case "prerelease":
            if (this.prerelease.length === 0) {
              this.inc("patch", identifier, identifierBase);
            }
            this.inc("pre", identifier, identifierBase);
            break;
          case "release":
            if (this.prerelease.length === 0) {
              throw new Error(`version ${this.raw} is not a prerelease`);
            }
            this.prerelease.length = 0;
            break;
          case "major":
            if (this.minor !== 0 || this.patch !== 0 || this.prerelease.length === 0) {
              this.major++;
            }
            this.minor = 0;
            this.patch = 0;
            this.prerelease = [];
            break;
          case "minor":
            if (this.patch !== 0 || this.prerelease.length === 0) {
              this.minor++;
            }
            this.patch = 0;
            this.prerelease = [];
            break;
          case "patch":
            if (this.prerelease.length === 0) {
              this.patch++;
            }
            this.prerelease = [];
            break;
          // This probably shouldn't be used publicly.
          // 1.0.0 'pre' would become 1.0.0-0 which is the wrong direction.
          case "pre": {
            const base = Number(identifierBase) ? 1 : 0;
            if (this.prerelease.length === 0) {
              this.prerelease = [base];
            } else {
              let i = this.prerelease.length;
              while (--i >= 0) {
                if (typeof this.prerelease[i] === "number") {
                  this.prerelease[i]++;
                  i = -2;
                }
              }
              if (i === -1) {
                if (identifier === this.prerelease.join(".") && identifierBase === false) {
                  throw new Error("invalid increment argument: identifier already exists");
                }
                this.prerelease.push(base);
              }
            }
            if (identifier) {
              let prerelease = [identifier, base];
              if (identifierBase === false) {
                prerelease = [identifier];
              }
              if (isPrereleaseIdentifier(this.prerelease, identifier)) {
                const prereleaseBase = this.prerelease[identifier.split(".").length];
                if (isNaN(prereleaseBase)) {
                  this.prerelease = prerelease;
                }
              } else {
                this.prerelease = prerelease;
              }
            }
            break;
          }
          default:
            throw new Error(`invalid increment argument: ${release}`);
        }
        this.raw = this.format();
        if (this.build.length) {
          this.raw += `+${this.build.join(".")}`;
        }
        return this;
      }
    };
    module2.exports = SemVer;
  }
});

// node_modules/semver/functions/parse.js
var require_parse = __commonJS({
  "node_modules/semver/functions/parse.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var parse = (version, options, throwErrors = false) => {
      if (version instanceof SemVer) {
        return version;
      }
      try {
        return new SemVer(version, options);
      } catch (er) {
        if (!throwErrors) {
          return null;
        }
        throw er;
      }
    };
    module2.exports = parse;
  }
});

// node_modules/semver/functions/valid.js
var require_valid = __commonJS({
  "node_modules/semver/functions/valid.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var valid = (version, options) => {
      const v = parse(version, options);
      return v ? v.version : null;
    };
    module2.exports = valid;
  }
});

// node_modules/semver/functions/clean.js
var require_clean = __commonJS({
  "node_modules/semver/functions/clean.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var clean = (version, options) => {
      const s = parse(version.trim().replace(/^[=v]+/, ""), options);
      return s ? s.version : null;
    };
    module2.exports = clean;
  }
});

// node_modules/semver/functions/inc.js
var require_inc = __commonJS({
  "node_modules/semver/functions/inc.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var inc = (version, release, options, identifier, identifierBase) => {
      if (typeof options === "string") {
        identifierBase = identifier;
        identifier = options;
        options = void 0;
      }
      try {
        return new SemVer(
          version instanceof SemVer ? version.version : version,
          options
        ).inc(release, identifier, identifierBase).version;
      } catch (er) {
        return null;
      }
    };
    module2.exports = inc;
  }
});

// node_modules/semver/functions/diff.js
var require_diff = __commonJS({
  "node_modules/semver/functions/diff.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var diff = (version1, version2) => {
      const v1 = parse(version1, null, true);
      const v2 = parse(version2, null, true);
      const comparison = v1.compare(v2);
      if (comparison === 0) {
        return null;
      }
      const v1Higher = comparison > 0;
      const highVersion = v1Higher ? v1 : v2;
      const lowVersion = v1Higher ? v2 : v1;
      const highHasPre = !!highVersion.prerelease.length;
      const lowHasPre = !!lowVersion.prerelease.length;
      if (lowHasPre && !highHasPre) {
        if (!lowVersion.patch && !lowVersion.minor) {
          return "major";
        }
        if (lowVersion.compareMain(highVersion) === 0) {
          if (lowVersion.minor && !lowVersion.patch) {
            return "minor";
          }
          return "patch";
        }
      }
      const prefix = highHasPre ? "pre" : "";
      if (v1.major !== v2.major) {
        return prefix + "major";
      }
      if (v1.minor !== v2.minor) {
        return prefix + "minor";
      }
      if (v1.patch !== v2.patch) {
        return prefix + "patch";
      }
      return "prerelease";
    };
    module2.exports = diff;
  }
});

// node_modules/semver/functions/major.js
var require_major = __commonJS({
  "node_modules/semver/functions/major.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var major = (a, loose) => new SemVer(a, loose).major;
    module2.exports = major;
  }
});

// node_modules/semver/functions/minor.js
var require_minor = __commonJS({
  "node_modules/semver/functions/minor.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var minor = (a, loose) => new SemVer(a, loose).minor;
    module2.exports = minor;
  }
});

// node_modules/semver/functions/patch.js
var require_patch = __commonJS({
  "node_modules/semver/functions/patch.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var patch = (a, loose) => new SemVer(a, loose).patch;
    module2.exports = patch;
  }
});

// node_modules/semver/functions/prerelease.js
var require_prerelease = __commonJS({
  "node_modules/semver/functions/prerelease.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var prerelease = (version, options) => {
      const parsed = parse(version, options);
      return parsed && parsed.prerelease.length ? parsed.prerelease : null;
    };
    module2.exports = prerelease;
  }
});

// node_modules/semver/functions/compare.js
var require_compare = __commonJS({
  "node_modules/semver/functions/compare.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var compare = (a, b, loose) => new SemVer(a, loose).compare(new SemVer(b, loose));
    module2.exports = compare;
  }
});

// node_modules/semver/functions/rcompare.js
var require_rcompare = __commonJS({
  "node_modules/semver/functions/rcompare.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var rcompare = (a, b, loose) => compare(b, a, loose);
    module2.exports = rcompare;
  }
});

// node_modules/semver/functions/compare-loose.js
var require_compare_loose = __commonJS({
  "node_modules/semver/functions/compare-loose.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var compareLoose = (a, b) => compare(a, b, true);
    module2.exports = compareLoose;
  }
});

// node_modules/semver/functions/compare-build.js
var require_compare_build = __commonJS({
  "node_modules/semver/functions/compare-build.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var compareBuild = (a, b, loose) => {
      const versionA = new SemVer(a, loose);
      const versionB = new SemVer(b, loose);
      return versionA.compare(versionB) || versionA.compareBuild(versionB);
    };
    module2.exports = compareBuild;
  }
});

// node_modules/semver/functions/sort.js
var require_sort = __commonJS({
  "node_modules/semver/functions/sort.js"(exports2, module2) {
    "use strict";
    var compareBuild = require_compare_build();
    var sort = (list, loose) => list.sort((a, b) => compareBuild(a, b, loose));
    module2.exports = sort;
  }
});

// node_modules/semver/functions/rsort.js
var require_rsort = __commonJS({
  "node_modules/semver/functions/rsort.js"(exports2, module2) {
    "use strict";
    var compareBuild = require_compare_build();
    var rsort = (list, loose) => list.sort((a, b) => compareBuild(b, a, loose));
    module2.exports = rsort;
  }
});

// node_modules/semver/functions/gt.js
var require_gt = __commonJS({
  "node_modules/semver/functions/gt.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var gt = (a, b, loose) => compare(a, b, loose) > 0;
    module2.exports = gt;
  }
});

// node_modules/semver/functions/lt.js
var require_lt = __commonJS({
  "node_modules/semver/functions/lt.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var lt = (a, b, loose) => compare(a, b, loose) < 0;
    module2.exports = lt;
  }
});

// node_modules/semver/functions/eq.js
var require_eq = __commonJS({
  "node_modules/semver/functions/eq.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var eq = (a, b, loose) => compare(a, b, loose) === 0;
    module2.exports = eq;
  }
});

// node_modules/semver/functions/neq.js
var require_neq = __commonJS({
  "node_modules/semver/functions/neq.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var neq = (a, b, loose) => compare(a, b, loose) !== 0;
    module2.exports = neq;
  }
});

// node_modules/semver/functions/gte.js
var require_gte = __commonJS({
  "node_modules/semver/functions/gte.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var gte = (a, b, loose) => compare(a, b, loose) >= 0;
    module2.exports = gte;
  }
});

// node_modules/semver/functions/lte.js
var require_lte = __commonJS({
  "node_modules/semver/functions/lte.js"(exports2, module2) {
    "use strict";
    var compare = require_compare();
    var lte = (a, b, loose) => compare(a, b, loose) <= 0;
    module2.exports = lte;
  }
});

// node_modules/semver/functions/cmp.js
var require_cmp = __commonJS({
  "node_modules/semver/functions/cmp.js"(exports2, module2) {
    "use strict";
    var eq = require_eq();
    var neq = require_neq();
    var gt = require_gt();
    var gte = require_gte();
    var lt = require_lt();
    var lte = require_lte();
    var cmp = (a, op, b, loose) => {
      switch (op) {
        case "===":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b === "object") {
            b = b.version;
          }
          return a === b;
        case "!==":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b === "object") {
            b = b.version;
          }
          return a !== b;
        case "":
        case "=":
        case "==":
          return eq(a, b, loose);
        case "!=":
          return neq(a, b, loose);
        case ">":
          return gt(a, b, loose);
        case ">=":
          return gte(a, b, loose);
        case "<":
          return lt(a, b, loose);
        case "<=":
          return lte(a, b, loose);
        default:
          throw new TypeError(`Invalid operator: ${op}`);
      }
    };
    module2.exports = cmp;
  }
});

// node_modules/semver/functions/coerce.js
var require_coerce = __commonJS({
  "node_modules/semver/functions/coerce.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var parse = require_parse();
    var { safeRe: re, t } = require_re();
    var coerce = (version, options) => {
      if (version instanceof SemVer) {
        return version;
      }
      if (typeof version === "number") {
        version = String(version);
      }
      if (typeof version !== "string") {
        return null;
      }
      options = options || {};
      let match = null;
      if (!options.rtl) {
        match = version.match(options.includePrerelease ? re[t.COERCEFULL] : re[t.COERCE]);
      } else {
        const coerceRtlRegex = options.includePrerelease ? re[t.COERCERTLFULL] : re[t.COERCERTL];
        let next;
        while ((next = coerceRtlRegex.exec(version)) && (!match || match.index + match[0].length !== version.length)) {
          if (!match || next.index + next[0].length !== match.index + match[0].length) {
            match = next;
          }
          coerceRtlRegex.lastIndex = next.index + next[1].length + next[2].length;
        }
        coerceRtlRegex.lastIndex = -1;
      }
      if (match === null) {
        return null;
      }
      const major = match[2];
      const minor = match[3] || "0";
      const patch = match[4] || "0";
      const prerelease = options.includePrerelease && match[5] ? `-${match[5]}` : "";
      const build = options.includePrerelease && match[6] ? `+${match[6]}` : "";
      return parse(`${major}.${minor}.${patch}${prerelease}${build}`, options);
    };
    module2.exports = coerce;
  }
});

// node_modules/semver/functions/truncate.js
var require_truncate = __commonJS({
  "node_modules/semver/functions/truncate.js"(exports2, module2) {
    "use strict";
    var parse = require_parse();
    var constants = require_constants();
    var SemVer = require_semver();
    var truncate = (version, truncation, options) => {
      if (!constants.RELEASE_TYPES.includes(truncation)) {
        return null;
      }
      const clonedVersion = cloneInputVersion(version, options);
      return clonedVersion && doTruncation(clonedVersion, truncation);
    };
    var cloneInputVersion = (version, options) => {
      const versionStringToParse = version instanceof SemVer ? version.version : version;
      return parse(versionStringToParse, options);
    };
    var doTruncation = (version, truncation) => {
      if (isPrerelease(truncation)) {
        return version.version;
      }
      version.prerelease = [];
      switch (truncation) {
        case "major":
          version.minor = 0;
          version.patch = 0;
          break;
        case "minor":
          version.patch = 0;
          break;
      }
      return version.format();
    };
    var isPrerelease = (type) => {
      return type.startsWith("pre");
    };
    module2.exports = truncate;
  }
});

// node_modules/semver/internal/lrucache.js
var require_lrucache = __commonJS({
  "node_modules/semver/internal/lrucache.js"(exports2, module2) {
    "use strict";
    var LRUCache = class {
      constructor() {
        this.max = 1e3;
        this.map = /* @__PURE__ */ new Map();
      }
      get(key) {
        const value = this.map.get(key);
        if (value === void 0) {
          return void 0;
        } else {
          this.map.delete(key);
          this.map.set(key, value);
          return value;
        }
      }
      delete(key) {
        return this.map.delete(key);
      }
      set(key, value) {
        const deleted = this.delete(key);
        if (!deleted && value !== void 0) {
          if (this.map.size >= this.max) {
            const firstKey = this.map.keys().next().value;
            this.delete(firstKey);
          }
          this.map.set(key, value);
        }
        return this;
      }
    };
    module2.exports = LRUCache;
  }
});

// node_modules/semver/internal/trim-comparator-whitespace.js
var require_trim_comparator_whitespace = __commonJS({
  "node_modules/semver/internal/trim-comparator-whitespace.js"(exports2, module2) {
    "use strict";
    var {
      MAX_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      WHITESPACE_CHARACTERS
    } = require_constants();
    var whitespace = new Uint8Array(65536);
    for (const char of WHITESPACE_CHARACTERS) {
      whitespace[char.charCodeAt(0)] = 1;
    }
    var isWhitespace = (char) => char !== void 0 && whitespace[char.charCodeAt(0)] === 1;
    var isVersionPrefix = (char) => char === "v" || char === "=" || isWhitespace(char);
    var isDigit = (char) => char !== void 0 && char >= "0" && char <= "9";
    var isLetter = (char) => char !== void 0 && (char >= "a" && char <= "z" || char >= "A" && char <= "Z");
    var isIdentifierCharacter = (char) => isDigit(char) || isLetter(char) || char === "-";
    var isVersionStart = (char) => isDigit(char) || char === "x" || char === "X" || char === "*";
    var findDigitsEndIndex = (range, start, limit, digitRuns) => {
      if (!isDigit(range[start])) {
        return start;
      }
      if (start >= digitRuns.start && start < digitRuns.end) {
        return Math.min(start + limit, digitRuns.end);
      }
      if (start >= digitRuns.previousStart && start < digitRuns.previousEnd) {
        return Math.min(start + limit, digitRuns.previousEnd);
      }
      let end = start + 1;
      while (isDigit(range[end])) {
        end++;
      }
      digitRuns.previousStart = digitRuns.start;
      digitRuns.previousEnd = digitRuns.end;
      digitRuns.start = start;
      digitRuns.end = end;
      return Math.min(start + limit, end);
    };
    var findVersionNumberEndIndex = (range, start, loose, digitRuns) => {
      if (!loose && range[start] === "0") {
        return start + 1;
      }
      return findDigitsEndIndex(range, start, loose ? MAX_LENGTH : MAX_LENGTH + 1, digitRuns);
    };
    var findPrereleaseIdentifierEndIndex = (range, start, loose, digitRuns) => {
      const digitsEnd = findDigitsEndIndex(range, start, MAX_LENGTH, digitRuns);
      if (isLetter(range[digitsEnd]) || range[digitsEnd] === "-") {
        let end = digitsEnd + 1;
        const limit = end + MAX_SAFE_BUILD_LENGTH;
        while (end < limit && isIdentifierCharacter(range[end])) {
          end++;
        }
        return end;
      }
      return findVersionNumberEndIndex(range, start, loose, digitRuns);
    };
    var findPrereleaseEndIndex = (range, start, loose, digitRuns) => {
      const hyphen = range[start] === "-";
      if (!loose && !hyphen) {
        return start;
      }
      const identifierStart = start + (hyphen ? 1 : 0);
      let end = findPrereleaseIdentifierEndIndex(range, identifierStart, loose, digitRuns);
      if (end === identifierStart) {
        if (!loose || !hyphen) {
          return start;
        }
        end = findPrereleaseIdentifierEndIndex(range, start, loose, digitRuns);
      }
      while (range[end] === ".") {
        const next = findPrereleaseIdentifierEndIndex(range, end + 1, loose, digitRuns);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findBuildIdentifierEndIndex = (range, start) => {
      let end = start;
      while (end - start < MAX_SAFE_BUILD_LENGTH && isIdentifierCharacter(range[end])) {
        end++;
      }
      return end;
    };
    var findBuildEndIndex = (range, start) => {
      if (range[start] !== "+") {
        return start;
      }
      let end = findBuildIdentifierEndIndex(range, start + 1);
      if (end === start + 1) {
        return start;
      }
      while (range[end] === ".") {
        const next = findBuildIdentifierEndIndex(range, end + 1);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findLooseFullVersionEndIndex = (range, start, digitRuns) => {
      let end = start;
      for (let component = 0; component < 3; component++) {
        const next = findVersionNumberEndIndex(range, end, true, digitRuns);
        if (next === end) {
          return start;
        }
        end = next;
        if (component < 2) {
          if (range[end] !== ".") {
            return start;
          }
          end++;
        }
      }
      const prereleaseEnd = findPrereleaseEndIndex(range, end, true, digitRuns);
      return findBuildEndIndex(range, prereleaseEnd);
    };
    var findPartialVersionComponentEndIndex = (range, start, digitRuns) => {
      if (isDigit(range[start])) {
        return findVersionNumberEndIndex(range, start, false, digitRuns);
      }
      return isVersionStart(range[start]) ? start + 1 : start;
    };
    var findPartialVersionEndIndex = (range, start, digitRuns) => {
      let end = findPartialVersionComponentEndIndex(range, start, digitRuns);
      for (let component = 0; component < 2; component++) {
        if (range[end] !== ".") {
          return end;
        }
        const next = findPartialVersionComponentEndIndex(range, end + 1, digitRuns);
        if (next === end + 1) {
          return end;
        }
        end = next;
      }
      const prereleaseEnd = findPrereleaseEndIndex(range, end, false, digitRuns);
      return findBuildEndIndex(range, prereleaseEnd);
    };
    var findVersionEndIndex = (range, start, digitRuns) => {
      const fullVersionEnd = findLooseFullVersionEndIndex(range, start, digitRuns);
      return fullVersionEnd !== start ? fullVersionEnd : findPartialVersionEndIndex(range, start, digitRuns);
    };
    var findRemovableWhitespaceIndex = (range, matchStart) => {
      let position = matchStart;
      if (isWhitespace(range[position])) {
        position++;
      }
      if (range[position] === "<" || range[position] === ">") {
        position++;
      }
      if (range[position] === "=") {
        position++;
      }
      return isWhitespace(range[position]) ? position : -1;
    };
    var trimComparatorWhitespace = (range) => {
      let result = "";
      let copyFrom = 0;
      let cursor = 0;
      const digitRuns = { start: -1, end: -1, previousStart: -1, previousEnd: -1 };
      while (cursor < range.length) {
        const matchStart = cursor;
        if (range[cursor] === "<" || range[cursor] === ">") {
          cursor++;
        } else if (!isVersionPrefix(range[cursor]) && !isVersionStart(range[cursor])) {
          cursor++;
          continue;
        }
        while (cursor < range.length && isVersionPrefix(range[cursor])) {
          cursor++;
        }
        if (!isVersionStart(range[cursor])) {
          continue;
        }
        const whitespacePosition = findRemovableWhitespaceIndex(range, matchStart);
        if (whitespacePosition !== -1) {
          result += range.slice(copyFrom, whitespacePosition);
          copyFrom = whitespacePosition + 1;
        }
        cursor = findVersionEndIndex(range, cursor, digitRuns);
      }
      return result + range.slice(copyFrom);
    };
    module2.exports = trimComparatorWhitespace;
  }
});

// node_modules/semver/classes/range.js
var require_range = __commonJS({
  "node_modules/semver/classes/range.js"(exports2, module2) {
    "use strict";
    var SPACE_CHARACTERS = /\s+/g;
    var Range = class _Range {
      constructor(range, options) {
        options = parseOptions(options);
        if (range instanceof _Range) {
          if (range.loose === !!options.loose && range.includePrerelease === !!options.includePrerelease) {
            return range;
          } else {
            return new _Range(range.raw, options);
          }
        }
        if (range instanceof Comparator) {
          this.raw = range.value;
          this.set = [[range]];
          this.formatted = void 0;
          return this;
        }
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        this.raw = range.trim().replace(SPACE_CHARACTERS, " ");
        this.set = this.raw.split("||").map((r) => this.parseRange(r.trim())).filter((c) => c.length);
        if (!this.set.length) {
          throw new TypeError(`Invalid SemVer Range: ${this.raw}`);
        }
        if (this.set.length > 1) {
          const first = this.set[0];
          this.set = this.set.filter((c) => !isNullSet(c[0]));
          if (this.set.length === 0) {
            this.set = [first];
          } else if (this.set.length > 1) {
            for (const c of this.set) {
              if (c.length === 1 && isAny(c[0])) {
                this.set = [c];
                break;
              }
            }
          }
        }
        this.formatted = void 0;
      }
      get range() {
        if (this.formatted === void 0) {
          this.formatted = "";
          for (let i = 0; i < this.set.length; i++) {
            if (i > 0) {
              this.formatted += "||";
            }
            const comps = this.set[i];
            for (let k = 0; k < comps.length; k++) {
              if (k > 0) {
                this.formatted += " ";
              }
              this.formatted += comps[k].toString().trim();
            }
          }
        }
        return this.formatted;
      }
      format() {
        return this.range;
      }
      toString() {
        return this.range;
      }
      parseRange(range) {
        range = range.replace(BUILDSTRIPRE, "");
        const memoOpts = (this.options.includePrerelease && FLAG_INCLUDE_PRERELEASE) | (this.options.loose && FLAG_LOOSE);
        const memoKey = memoOpts + ":" + range;
        const cached = cache.get(memoKey);
        if (cached) {
          return cached;
        }
        const loose = this.options.loose;
        const hr = loose ? re[t.HYPHENRANGELOOSE] : re[t.HYPHENRANGE];
        range = range.replace(hr, hyphenReplace(this.options.includePrerelease));
        debug("hyphen replace", range);
        range = trimComparatorWhitespace(range);
        debug("comparator trim", range);
        range = range.replace(re[t.TILDETRIM], tildeTrimReplace);
        debug("tilde trim", range);
        range = range.replace(re[t.CARETTRIM], caretTrimReplace);
        debug("caret trim", range);
        let rangeList = range.split(" ").map((comp) => parseComparator(comp, this.options)).join(" ").split(/\s+/).map((comp) => replaceGTE0(comp, this.options));
        if (loose) {
          rangeList = rangeList.filter((comp) => {
            debug("loose invalid filter", comp, this.options);
            return !!comp.match(re[t.COMPARATORLOOSE]);
          });
        }
        debug("range list", rangeList);
        const rangeMap = /* @__PURE__ */ new Map();
        const comparators = rangeList.map((comp) => new Comparator(comp, this.options));
        for (const comp of comparators) {
          if (isNullSet(comp)) {
            return [comp];
          }
          rangeMap.set(comp.value, comp);
        }
        if (rangeMap.size > 1 && rangeMap.has("")) {
          rangeMap.delete("");
        }
        const result = [...rangeMap.values()];
        cache.set(memoKey, result);
        return result;
      }
      intersects(range, options) {
        if (!(range instanceof _Range)) {
          throw new TypeError("a Range is required");
        }
        return this.set.some((thisComparators) => {
          return isSatisfiable(thisComparators, options) && range.set.some((rangeComparators) => {
            return isSatisfiable(rangeComparators, options) && thisComparators.every((thisComparator) => {
              return rangeComparators.every((rangeComparator) => {
                return thisComparator.intersects(rangeComparator, options);
              });
            });
          });
        });
      }
      // if ANY of the sets match ALL of its comparators, then pass
      test(version) {
        if (!version) {
          return false;
        }
        if (typeof version === "string") {
          try {
            version = new SemVer(version, this.options);
          } catch (er) {
            return false;
          }
        }
        for (let i = 0; i < this.set.length; i++) {
          if (testSet(this.set[i], version, this.options)) {
            return true;
          }
        }
        return false;
      }
    };
    module2.exports = Range;
    var LRU = require_lrucache();
    var cache = new LRU();
    var parseOptions = require_parse_options();
    var Comparator = require_comparator();
    var debug = require_debug();
    var SemVer = require_semver();
    var trimComparatorWhitespace = require_trim_comparator_whitespace();
    var {
      safeRe: re,
      src,
      t,
      tildeTrimReplace,
      caretTrimReplace
    } = require_re();
    var { FLAG_INCLUDE_PRERELEASE, FLAG_LOOSE } = require_constants();
    var BUILDSTRIPRE = new RegExp(src[t.BUILD], "g");
    var isNullSet = (c) => c.value === "<0.0.0-0";
    var isAny = (c) => c.value === "";
    var isSatisfiable = (comparators, options) => {
      let result = true;
      const remainingComparators = comparators.slice();
      let testComparator = remainingComparators.pop();
      while (result && remainingComparators.length) {
        result = remainingComparators.every((otherComparator) => {
          return testComparator.intersects(otherComparator, options);
        });
        testComparator = remainingComparators.pop();
      }
      return result;
    };
    var parseComparator = (comp, options) => {
      comp = comp.replace(re[t.BUILD], "");
      debug("comp", comp, options);
      comp = replaceCarets(comp, options);
      debug("caret", comp);
      comp = replaceTildes(comp, options);
      debug("tildes", comp);
      comp = replaceXRanges(comp, options);
      debug("xrange", comp);
      comp = replaceStars(comp, options);
      debug("stars", comp);
      return comp;
    };
    var isX = (id) => !id || id.toLowerCase() === "x" || id === "*";
    var invalidXRangeOrder = (M, m, p) => isX(M) && !isX(m) || isX(m) && p && !isX(p);
    var replaceTildes = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceTilde(c, options)).join(" ");
    };
    var replaceTilde = (comp, options) => {
      const r = options.loose ? re[t.TILDELOOSE] : re[t.TILDE];
      const z = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_, M, m, p, pr) => {
        debug("tilde", comp, _, M, m, p, pr);
        let ret;
        if (isX(M)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
        } else if (isX(p)) {
          ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
        } else if (pr) {
          debug("replaceTilde pr", pr);
          ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
        } else {
          ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
        }
        debug("tilde return", ret);
        return ret;
      });
    };
    var replaceCarets = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceCaret(c, options)).join(" ");
    };
    var replaceCaret = (comp, options) => {
      debug("caret", comp, options);
      const r = options.loose ? re[t.CARETLOOSE] : re[t.CARET];
      const z = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_, M, m, p, pr) => {
        debug("caret", comp, _, M, m, p, pr);
        let ret;
        if (isX(M)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
        } else if (isX(p)) {
          if (M === "0") {
            ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
          } else {
            ret = `>=${M}.${m}.0${z} <${+M + 1}.0.0-0`;
          }
        } else if (pr) {
          debug("replaceCaret pr", pr);
          if (M === "0") {
            if (m === "0") {
              ret = `>=${M}.${m}.${p}-${pr} <${M}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M}.${m}.${p}-${pr} <${+M + 1}.0.0-0`;
          }
        } else {
          debug("no pr");
          if (M === "0") {
            if (m === "0") {
              ret = `>=${M}.${m}.${p} <${M}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M}.${m}.${p} <${+M + 1}.0.0-0`;
          }
        }
        debug("caret return", ret);
        return ret;
      });
    };
    var replaceXRanges = (comp, options) => {
      debug("replaceXRanges", comp, options);
      return comp.split(/\s+/).map((c) => replaceXRange(c, options)).join(" ");
    };
    var replaceXRange = (comp, options) => {
      comp = comp.trim();
      const r = options.loose ? re[t.XRANGELOOSE] : re[t.XRANGE];
      return comp.replace(r, (ret, gtlt, M, m, p, pr) => {
        debug("xRange", comp, ret, gtlt, M, m, p, pr);
        if (invalidXRangeOrder(M, m, p)) {
          return comp;
        }
        const xM = isX(M);
        const xm = xM || isX(m);
        const xp = xm || isX(p);
        const anyX = xp;
        if (gtlt === "=" && anyX) {
          gtlt = "";
        }
        pr = options.includePrerelease ? "-0" : "";
        if (xM) {
          if (gtlt === ">" || gtlt === "<") {
            ret = "<0.0.0-0";
          } else {
            ret = "*";
          }
        } else if (gtlt && anyX) {
          if (xm) {
            m = 0;
          }
          p = 0;
          if (gtlt === ">") {
            gtlt = ">=";
            if (xm) {
              M = +M + 1;
              m = 0;
              p = 0;
            } else {
              m = +m + 1;
              p = 0;
            }
          } else if (gtlt === "<=") {
            gtlt = "<";
            if (xm) {
              M = +M + 1;
            } else {
              m = +m + 1;
            }
          }
          if (gtlt === "<") {
            pr = "-0";
          }
          ret = `${gtlt + M}.${m}.${p}${pr}`;
        } else if (xm) {
          ret = `>=${M}.0.0${pr} <${+M + 1}.0.0-0`;
        } else if (xp) {
          ret = `>=${M}.${m}.0${pr} <${M}.${+m + 1}.0-0`;
        }
        debug("xRange return", ret);
        return ret;
      });
    };
    var replaceStars = (comp, options) => {
      debug("replaceStars", comp, options);
      return comp.trim().replace(re[t.STAR], "");
    };
    var replaceGTE0 = (comp, options) => {
      debug("replaceGTE0", comp, options);
      return comp.trim().replace(re[options.includePrerelease ? t.GTE0PRE : t.GTE0], "");
    };
    var hyphenReplace = (incPr) => ($0, from, fM, fm, fp, fpr, fb, to, tM, tm, tp, tpr) => {
      if (isX(fM)) {
        from = "";
      } else if (isX(fm)) {
        from = `>=${fM}.0.0${incPr ? "-0" : ""}`;
      } else if (isX(fp)) {
        from = `>=${fM}.${fm}.0${incPr ? "-0" : ""}`;
      } else if (fpr) {
        from = `>=${from}`;
      } else {
        from = `>=${from}${incPr ? "-0" : ""}`;
      }
      if (isX(tM)) {
        to = "";
      } else if (isX(tm)) {
        to = `<${+tM + 1}.0.0-0`;
      } else if (isX(tp)) {
        to = `<${tM}.${+tm + 1}.0-0`;
      } else if (tpr) {
        to = `<=${tM}.${tm}.${tp}-${tpr}`;
      } else if (incPr) {
        to = `<${tM}.${tm}.${+tp + 1}-0`;
      } else {
        to = `<=${to}`;
      }
      return `${from} ${to}`.trim();
    };
    var testSet = (set, version, options) => {
      for (let i = 0; i < set.length; i++) {
        if (!set[i].test(version)) {
          return false;
        }
      }
      if (version.prerelease.length && !options.includePrerelease) {
        for (let i = 0; i < set.length; i++) {
          debug(set[i].semver);
          if (set[i].semver === Comparator.ANY) {
            continue;
          }
          if (set[i].semver.prerelease.length > 0) {
            const allowed = set[i].semver;
            if (allowed.major === version.major && allowed.minor === version.minor && allowed.patch === version.patch) {
              return true;
            }
          }
        }
        return false;
      }
      return true;
    };
  }
});

// node_modules/semver/classes/comparator.js
var require_comparator = __commonJS({
  "node_modules/semver/classes/comparator.js"(exports2, module2) {
    "use strict";
    var ANY = /* @__PURE__ */ Symbol("SemVer ANY");
    var Comparator = class _Comparator {
      static get ANY() {
        return ANY;
      }
      constructor(comp, options) {
        options = parseOptions(options);
        if (comp instanceof _Comparator) {
          if (comp.loose === !!options.loose) {
            return comp;
          } else {
            comp = comp.value;
          }
        }
        comp = comp.trim().split(/\s+/).join(" ");
        debug("comparator", comp, options);
        this.options = options;
        this.loose = !!options.loose;
        this.parse(comp);
        if (this.semver === ANY) {
          this.value = "";
        } else {
          this.value = this.operator + this.semver.version;
        }
        debug("comp", this);
      }
      parse(comp) {
        const r = this.options.loose ? re[t.COMPARATORLOOSE] : re[t.COMPARATOR];
        const m = comp.match(r);
        if (!m) {
          throw new TypeError(`Invalid comparator: ${comp}`);
        }
        this.operator = m[1] !== void 0 ? m[1] : "";
        if (this.operator === "=") {
          this.operator = "";
        }
        if (!m[2]) {
          this.semver = ANY;
        } else {
          this.semver = new SemVer(m[2], this.options.loose);
        }
      }
      toString() {
        return this.value;
      }
      test(version) {
        debug("Comparator.test", version, this.options.loose);
        if (this.semver === ANY || version === ANY) {
          return true;
        }
        if (typeof version === "string") {
          try {
            version = new SemVer(version, this.options);
          } catch (er) {
            return false;
          }
        }
        return cmp(version, this.operator, this.semver, this.options);
      }
      intersects(comp, options) {
        if (!(comp instanceof _Comparator)) {
          throw new TypeError("a Comparator is required");
        }
        if (this.operator === "") {
          if (this.value === "") {
            return true;
          }
          return new Range(comp.value, options).test(this.value);
        } else if (comp.operator === "") {
          if (comp.value === "") {
            return true;
          }
          return new Range(this.value, options).test(comp.semver);
        }
        options = parseOptions(options);
        if (options.includePrerelease && (this.value === "<0.0.0-0" || comp.value === "<0.0.0-0")) {
          return false;
        }
        if (!options.includePrerelease && (this.value.startsWith("<0.0.0") || comp.value.startsWith("<0.0.0"))) {
          return false;
        }
        if (this.operator.startsWith(">") && comp.operator.startsWith(">")) {
          return true;
        }
        if (this.operator.startsWith("<") && comp.operator.startsWith("<")) {
          return true;
        }
        if (this.semver.version === comp.semver.version && this.operator.includes("=") && comp.operator.includes("=")) {
          return true;
        }
        if (cmp(this.semver, "<", comp.semver, options) && this.operator.startsWith(">") && comp.operator.startsWith("<")) {
          return true;
        }
        if (cmp(this.semver, ">", comp.semver, options) && this.operator.startsWith("<") && comp.operator.startsWith(">")) {
          return true;
        }
        return false;
      }
    };
    module2.exports = Comparator;
    var parseOptions = require_parse_options();
    var { safeRe: re, t } = require_re();
    var cmp = require_cmp();
    var debug = require_debug();
    var SemVer = require_semver();
    var Range = require_range();
  }
});

// node_modules/semver/functions/satisfies.js
var require_satisfies = __commonJS({
  "node_modules/semver/functions/satisfies.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var satisfies = (version, range, options) => {
      try {
        range = new Range(range, options);
      } catch (er) {
        return false;
      }
      return range.test(version);
    };
    module2.exports = satisfies;
  }
});

// node_modules/semver/ranges/to-comparators.js
var require_to_comparators = __commonJS({
  "node_modules/semver/ranges/to-comparators.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var toComparators = (range, options) => new Range(range, options).set.map((comp) => comp.map((c) => c.value).join(" ").trim().split(" "));
    module2.exports = toComparators;
  }
});

// node_modules/semver/ranges/max-satisfying.js
var require_max_satisfying = __commonJS({
  "node_modules/semver/ranges/max-satisfying.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var maxSatisfying = (versions, range, options) => {
      let max = null;
      let maxSV = null;
      let rangeObj = null;
      try {
        rangeObj = new Range(range, options);
      } catch (er) {
        return null;
      }
      versions.forEach((v) => {
        if (rangeObj.test(v)) {
          if (!max || maxSV.compare(v) === -1) {
            max = v;
            maxSV = new SemVer(max, options);
          }
        }
      });
      return max;
    };
    module2.exports = maxSatisfying;
  }
});

// node_modules/semver/ranges/min-satisfying.js
var require_min_satisfying = __commonJS({
  "node_modules/semver/ranges/min-satisfying.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var minSatisfying = (versions, range, options) => {
      let min = null;
      let minSV = null;
      let rangeObj = null;
      try {
        rangeObj = new Range(range, options);
      } catch (er) {
        return null;
      }
      versions.forEach((v) => {
        if (rangeObj.test(v)) {
          if (!min || minSV.compare(v) === 1) {
            min = v;
            minSV = new SemVer(min, options);
          }
        }
      });
      return min;
    };
    module2.exports = minSatisfying;
  }
});

// node_modules/semver/ranges/min-version.js
var require_min_version = __commonJS({
  "node_modules/semver/ranges/min-version.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var gt = require_gt();
    var minVersion = (range, loose) => {
      range = new Range(range, loose);
      let minver = new SemVer("0.0.0");
      if (range.test(minver)) {
        return minver;
      }
      minver = new SemVer("0.0.0-0");
      if (range.test(minver)) {
        return minver;
      }
      minver = null;
      for (let i = 0; i < range.set.length; ++i) {
        const comparators = range.set[i];
        let setMin = null;
        comparators.forEach((comparator) => {
          const compver = new SemVer(comparator.semver.version);
          switch (comparator.operator) {
            case ">":
              if (compver.prerelease.length === 0) {
                compver.patch++;
              } else {
                compver.prerelease.push(0);
              }
              compver.raw = compver.format();
            /* fallthrough */
            case "":
            case ">=":
              if (!setMin || gt(compver, setMin)) {
                setMin = compver;
              }
              break;
            case "<":
            case "<=":
              break;
            /* istanbul ignore next */
            default:
              throw new Error(`Unexpected operation: ${comparator.operator}`);
          }
        });
        if (setMin && (!minver || gt(minver, setMin))) {
          minver = setMin;
        }
      }
      if (minver && range.test(minver)) {
        return minver;
      }
      return null;
    };
    module2.exports = minVersion;
  }
});

// node_modules/semver/ranges/valid.js
var require_valid2 = __commonJS({
  "node_modules/semver/ranges/valid.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var validRange = (range, options) => {
      try {
        return new Range(range, options).range || "*";
      } catch (er) {
        return null;
      }
    };
    module2.exports = validRange;
  }
});

// node_modules/semver/ranges/outside.js
var require_outside = __commonJS({
  "node_modules/semver/ranges/outside.js"(exports2, module2) {
    "use strict";
    var SemVer = require_semver();
    var Comparator = require_comparator();
    var { ANY } = Comparator;
    var Range = require_range();
    var satisfies = require_satisfies();
    var gt = require_gt();
    var lt = require_lt();
    var lte = require_lte();
    var gte = require_gte();
    var outside = (version, range, hilo, options) => {
      version = new SemVer(version, options);
      range = new Range(range, options);
      let gtfn, ltefn, ltfn, comp, ecomp;
      switch (hilo) {
        case ">":
          gtfn = gt;
          ltefn = lte;
          ltfn = lt;
          comp = ">";
          ecomp = ">=";
          break;
        case "<":
          gtfn = lt;
          ltefn = gte;
          ltfn = gt;
          comp = "<";
          ecomp = "<=";
          break;
        default:
          throw new TypeError('Must provide a hilo val of "<" or ">"');
      }
      if (satisfies(version, range, options)) {
        return false;
      }
      for (let i = 0; i < range.set.length; ++i) {
        const comparators = range.set[i];
        let high = null;
        let low = null;
        comparators.forEach((comparator) => {
          if (comparator.semver === ANY) {
            comparator = new Comparator(">=0.0.0");
          }
          high = high || comparator;
          low = low || comparator;
          if (gtfn(comparator.semver, high.semver, options)) {
            high = comparator;
          } else if (ltfn(comparator.semver, low.semver, options)) {
            low = comparator;
          }
        });
        if (high.operator === comp || high.operator === ecomp) {
          return false;
        }
        if ((!low.operator || low.operator === comp) && ltefn(version, low.semver)) {
          return false;
        } else if (low.operator === ecomp && ltfn(version, low.semver)) {
          return false;
        }
      }
      return true;
    };
    module2.exports = outside;
  }
});

// node_modules/semver/ranges/gtr.js
var require_gtr = __commonJS({
  "node_modules/semver/ranges/gtr.js"(exports2, module2) {
    "use strict";
    var outside = require_outside();
    var gtr = (version, range, options) => outside(version, range, ">", options);
    module2.exports = gtr;
  }
});

// node_modules/semver/ranges/ltr.js
var require_ltr = __commonJS({
  "node_modules/semver/ranges/ltr.js"(exports2, module2) {
    "use strict";
    var outside = require_outside();
    var ltr = (version, range, options) => outside(version, range, "<", options);
    module2.exports = ltr;
  }
});

// node_modules/semver/ranges/intersects.js
var require_intersects = __commonJS({
  "node_modules/semver/ranges/intersects.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var intersects = (r1, r2, options) => {
      r1 = new Range(r1, options);
      r2 = new Range(r2, options);
      return r1.intersects(r2, options);
    };
    module2.exports = intersects;
  }
});

// node_modules/semver/ranges/simplify.js
var require_simplify = __commonJS({
  "node_modules/semver/ranges/simplify.js"(exports2, module2) {
    "use strict";
    var satisfies = require_satisfies();
    var compare = require_compare();
    module2.exports = (versions, range, options) => {
      const set = [];
      let first = null;
      let prev = null;
      const v = versions.sort((a, b) => compare(a, b, options));
      for (const version of v) {
        const included = satisfies(version, range, options);
        if (included) {
          prev = version;
          if (!first) {
            first = version;
          }
        } else {
          if (prev) {
            set.push([first, prev]);
          }
          prev = null;
          first = null;
        }
      }
      if (first) {
        set.push([first, null]);
      }
      const ranges = [];
      for (const [min, max] of set) {
        if (min === max) {
          ranges.push(min);
        } else if (!max && min === v[0]) {
          ranges.push("*");
        } else if (!max) {
          ranges.push(`>=${min}`);
        } else if (min === v[0]) {
          ranges.push(`<=${max}`);
        } else {
          ranges.push(`${min} - ${max}`);
        }
      }
      const simplified = ranges.join(" || ");
      const original = typeof range.raw === "string" ? range.raw : String(range);
      return simplified.length < original.length ? simplified : range;
    };
  }
});

// node_modules/semver/ranges/subset.js
var require_subset = __commonJS({
  "node_modules/semver/ranges/subset.js"(exports2, module2) {
    "use strict";
    var Range = require_range();
    var Comparator = require_comparator();
    var { ANY } = Comparator;
    var satisfies = require_satisfies();
    var compare = require_compare();
    var subset = (sub, dom, options = {}) => {
      if (sub === dom) {
        return true;
      }
      sub = new Range(sub, options);
      dom = new Range(dom, options);
      let sawNonNull = false;
      OUTER: for (const simpleSub of sub.set) {
        for (const simpleDom of dom.set) {
          const isSub = simpleSubset(simpleSub, simpleDom, options);
          sawNonNull = sawNonNull || isSub !== null;
          if (isSub) {
            continue OUTER;
          }
        }
        if (sawNonNull) {
          return false;
        }
      }
      return true;
    };
    var minimumVersionWithPreRelease = [new Comparator(">=0.0.0-0")];
    var minimumVersion = [new Comparator(">=0.0.0")];
    var simpleSubset = (sub, dom, options) => {
      if (sub === dom) {
        return true;
      }
      if (sub.length === 1 && sub[0].semver === ANY) {
        if (dom.length === 1 && dom[0].semver === ANY) {
          return true;
        } else if (options.includePrerelease) {
          sub = minimumVersionWithPreRelease;
        } else {
          sub = minimumVersion;
        }
      }
      if (dom.length === 1 && dom[0].semver === ANY) {
        if (options.includePrerelease) {
          return true;
        } else {
          dom = minimumVersion;
        }
      }
      const eqSet = /* @__PURE__ */ new Set();
      let gt, lt;
      for (const c of sub) {
        if (c.operator === ">" || c.operator === ">=") {
          gt = higherGT(gt, c, options);
        } else if (c.operator === "<" || c.operator === "<=") {
          lt = lowerLT(lt, c, options);
        } else {
          eqSet.add(c.semver);
        }
      }
      if (eqSet.size > 1) {
        return null;
      }
      let gtltComp;
      if (gt && lt) {
        gtltComp = compare(gt.semver, lt.semver, options);
        if (gtltComp > 0) {
          return null;
        } else if (gtltComp === 0 && (gt.operator !== ">=" || lt.operator !== "<=")) {
          return null;
        }
      }
      for (const eq of eqSet) {
        if (gt && !satisfies(eq, String(gt), options)) {
          return null;
        }
        if (lt && !satisfies(eq, String(lt), options)) {
          return null;
        }
        for (const c of dom) {
          if (!satisfies(eq, String(c), options)) {
            return false;
          }
        }
        return true;
      }
      let higher, lower;
      let hasDomLT, hasDomGT;
      let needDomLTPre = lt && !options.includePrerelease && lt.semver.prerelease.length ? lt.semver : false;
      let needDomGTPre = gt && !options.includePrerelease && gt.semver.prerelease.length ? gt.semver : false;
      if (needDomLTPre && needDomLTPre.prerelease.length === 1 && lt.operator === "<" && needDomLTPre.prerelease[0] === 0) {
        needDomLTPre = false;
      }
      for (const c of dom) {
        hasDomGT = hasDomGT || c.operator === ">" || c.operator === ">=";
        hasDomLT = hasDomLT || c.operator === "<" || c.operator === "<=";
        if (gt) {
          if (needDomGTPre) {
            if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomGTPre.major && c.semver.minor === needDomGTPre.minor && c.semver.patch === needDomGTPre.patch) {
              needDomGTPre = false;
            }
          }
          if (c.operator === ">" || c.operator === ">=") {
            higher = higherGT(gt, c, options);
            if (higher === c && higher !== gt) {
              return false;
            }
          } else if (gt.operator === ">=" && !c.test(gt.semver)) {
            return false;
          }
        }
        if (lt) {
          if (needDomLTPre) {
            if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomLTPre.major && c.semver.minor === needDomLTPre.minor && c.semver.patch === needDomLTPre.patch) {
              needDomLTPre = false;
            }
          }
          if (c.operator === "<" || c.operator === "<=") {
            lower = lowerLT(lt, c, options);
            if (lower === c && lower !== lt) {
              return false;
            }
          } else if (lt.operator === "<=" && !c.test(lt.semver)) {
            return false;
          }
        }
        if (!c.operator && (lt || gt) && gtltComp !== 0) {
          return false;
        }
      }
      if (gt && hasDomLT && !lt && gtltComp !== 0) {
        return false;
      }
      if (lt && hasDomGT && !gt && gtltComp !== 0) {
        return false;
      }
      if (needDomGTPre || needDomLTPre) {
        return false;
      }
      return true;
    };
    var higherGT = (a, b, options) => {
      if (!a) {
        return b;
      }
      const comp = compare(a.semver, b.semver, options);
      return comp > 0 ? a : comp < 0 ? b : b.operator === ">" && a.operator === ">=" ? b : a;
    };
    var lowerLT = (a, b, options) => {
      if (!a) {
        return b;
      }
      const comp = compare(a.semver, b.semver, options);
      return comp < 0 ? a : comp > 0 ? b : b.operator === "<" && a.operator === "<=" ? b : a;
    };
    module2.exports = subset;
  }
});

// node_modules/semver/index.js
var require_semver2 = __commonJS({
  "node_modules/semver/index.js"(exports2, module2) {
    "use strict";
    var internalRe = require_re();
    var constants = require_constants();
    var SemVer = require_semver();
    var identifiers = require_identifiers();
    var parse = require_parse();
    var valid = require_valid();
    var clean = require_clean();
    var inc = require_inc();
    var diff = require_diff();
    var major = require_major();
    var minor = require_minor();
    var patch = require_patch();
    var prerelease = require_prerelease();
    var compare = require_compare();
    var rcompare = require_rcompare();
    var compareLoose = require_compare_loose();
    var compareBuild = require_compare_build();
    var sort = require_sort();
    var rsort = require_rsort();
    var gt = require_gt();
    var lt = require_lt();
    var eq = require_eq();
    var neq = require_neq();
    var gte = require_gte();
    var lte = require_lte();
    var cmp = require_cmp();
    var coerce = require_coerce();
    var truncate = require_truncate();
    var Comparator = require_comparator();
    var Range = require_range();
    var satisfies = require_satisfies();
    var toComparators = require_to_comparators();
    var maxSatisfying = require_max_satisfying();
    var minSatisfying = require_min_satisfying();
    var minVersion = require_min_version();
    var validRange = require_valid2();
    var outside = require_outside();
    var gtr = require_gtr();
    var ltr = require_ltr();
    var intersects = require_intersects();
    var simplifyRange = require_simplify();
    var subset = require_subset();
    module2.exports = {
      parse,
      valid,
      clean,
      inc,
      diff,
      major,
      minor,
      patch,
      prerelease,
      compare,
      rcompare,
      compareLoose,
      compareBuild,
      sort,
      rsort,
      gt,
      lt,
      eq,
      neq,
      gte,
      lte,
      cmp,
      coerce,
      truncate,
      Comparator,
      Range,
      satisfies,
      toComparators,
      maxSatisfying,
      minSatisfying,
      minVersion,
      validRange,
      outside,
      gtr,
      ltr,
      intersects,
      simplifyRange,
      subset,
      SemVer,
      re: internalRe.re,
      src: internalRe.src,
      tokens: internalRe.t,
      SEMVER_SPEC_VERSION: constants.SEMVER_SPEC_VERSION,
      RELEASE_TYPES: constants.RELEASE_TYPES,
      compareIdentifiers: identifiers.compareIdentifiers,
      rcompareIdentifiers: identifiers.rcompareIdentifiers
    };
  }
});

// src/db.json
var require_db = __commonJS({
  "src/db.json"(exports2, module2) {
    module2.exports = {
      generatedAt: "2027-01-01",
      packages: {
        "@vue/language-tools": {
          reason: "TypeScript 7.0 lacked a programmatic Compiler API; TypeScript 7.1 restores modular APIs (typescript/sync, typescript/async, typescript/fs, typescript/ast) and content mappers, while @vue/language-tools still wraps the legacy Compiler API.",
          fix: "Adopt @vue/content-mapper with tsconfig `contentMappers` on TypeScript 7.1+ (`tsc --noEmit --runExternalCode`), use @typescript/typescript6 side-by-side, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/vuejs/language-tools/releases",
          checkedAt: "2027-01-01"
        },
        volar: {
          reason: "Same as @vue/language-tools (predecessor package built on the legacy TypeScript Compiler API)",
          fix: "Migrate to @vue/content-mapper on TypeScript 7.1+, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://www.npmjs.com/package/volar",
          checkedAt: "2027-01-01"
        },
        "@volar/typescript": {
          reason: "Uses the legacy TypeScript Compiler API (absent in 7.0; replaced by modular typescript/sync, typescript/async, typescript/fs, typescript/ast APIs and contentMappers in 7.1), with peer range <7",
          fix: "Upgrade frameworks to TypeScript 7.1 content mappers where available, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/volarjs/volar.js/releases",
          checkedAt: "2027-01-01"
        },
        "@astrojs/language-server": {
          reason: "Uses the legacy TypeScript Compiler API for Astro template type-checking (lacked in 7.0; TS 7.1 restores modular APIs and content mappers)",
          fix: "Pin typescript to ^6.x, or use @typescript/typescript6 side-by-side until Astro adopts TypeScript 7.1 content mappers",
          ts7Status: "none",
          source: "https://github.com/withastro/language-tools/releases",
          checkedAt: "2027-01-01"
        },
        "svelte-language-server": {
          reason: "Uses the legacy TypeScript Compiler API for Svelte template type-checking; v0.19.3 peer range (^5.9.2 || ^6.0.2) excludes TypeScript 7.x",
          fix: "Pin typescript to ^6.x until svelte-language-server adopts TypeScript 7.1 modular APIs or content mappers",
          ts7Status: "none",
          source: "https://github.com/sveltejs/language-tools/releases",
          checkedAt: "2027-01-01"
        },
        "@angular/compiler-cli": {
          reason: "Uses the legacy TypeScript Compiler API for Angular template type-checking; v22.3.4 peer range (>=6.0 <6.1) excludes TypeScript 7.x",
          fix: "Pin typescript to ^6.x until Angular supports TypeScript 7.1 modular APIs",
          ts7Status: "none",
          source: "https://github.com/angular/angular/releases",
          checkedAt: "2027-01-01"
        },
        "ts-node": {
          reason: "Wraps the legacy TypeScript Compiler API for runtime transpilation (absent in 7.0; TypeScript 7.1 restores modular typescript/sync, typescript/async, typescript/fs, typescript/ast APIs)",
          fix: "Use tsx or swc-node as replacements, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/TypeStrong/ts-node/releases",
          checkedAt: "2027-01-01"
        },
        "ts-morph": {
          reason: "Built entirely on the legacy TypeScript Compiler API, which TypeScript 7.0 lacked and TypeScript 7.1 replaces with modular entry points (typescript/sync, typescript/async, typescript/fs, typescript/ast). Latest v29.1.1 declares no typescript peerDependency.",
          fix: "Wait for ts-morph to adopt TypeScript 7.1's modular APIs, use @typescript/typescript6 side-by-side, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/dsherret/ts-morph/releases",
          checkedAt: "2027-01-01"
        },
        "@mdx-js/mdx": {
          reason: "MDX type-checking embeds the legacy TypeScript Compiler API, which TypeScript 7.0 lacked and TypeScript 7.1 replaces with modular APIs (typescript/sync, typescript/async, typescript/fs, typescript/ast) and content mappers",
          fix: "Pin typescript to ^6.x or adopt a TypeScript 7.1 content mapper when available",
          ts7Status: "none",
          source: "https://github.com/mdx-js/mdx/releases",
          checkedAt: "2027-01-01"
        },
        "typescript-eslint": {
          reason: "typescript-eslint reads types via the TypeScript Compiler API, which TypeScript 7.0 lacked; TypeScript 7.1 restores modular APIs (typescript/sync, typescript/async, typescript/fs, typescript/ast). v8.65.0 added a TS 7 warning and v8.73.0 added projectService.EXPERIMENTAL_backend for TS 7.1 IPC, but v8.79.0 still declares peer range >=4.8.4 <6.1.0.",
          fix: "Run typescript-eslint against @typescript/typescript6 side-by-side, or pin typescript to ^6.x until full TS 7.1+ support ships",
          ts7Status: "none",
          source: "https://github.com/typescript-eslint/typescript-eslint/releases",
          checkedAt: "2027-01-01"
        },
        "@typescript-eslint/typescript-estree": {
          reason: "Parses and type-resolves via the TypeScript Compiler API (lacked in 7.0; restored as modular typescript/sync, typescript/async, typescript/fs, typescript/ast APIs in 7.1). v8.73.0 added projectService.EXPERIMENTAL_backend for TS 7.1 IPC, while v8.79.0 still peers >=4.8.4 <6.1.0.",
          fix: "Install @typescript/typescript6 side-by-side, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/typescript-eslint/typescript-eslint/releases",
          checkedAt: "2027-01-01"
        },
        "vue-tsc": {
          reason: "Wraps the legacy TypeScript Compiler API (via Volar) to type-check Vue SFC templates; TypeScript 7.0 lacked a Compiler API, while TypeScript 7.1 restores modular APIs (typescript/sync, typescript/async, typescript/fs, typescript/ast) and introduces native contentMappers.",
          fix: "Migrate to `@vue/content-mapper` with `contentMappers` in tsconfig.json on TypeScript 7.1+ (`tsc --noEmit --runExternalCode`), or pin typescript to ^6.x / use @typescript/typescript6 with tsc6",
          ts7Status: "none",
          source: "https://github.com/vuejs/language-tools/releases",
          checkedAt: "2027-01-01"
        },
        "svelte-check": {
          reason: 'Uses TypeScript 7.1 content mappers experimentally starting in v4.8.0 (latest v4.8.2; bounded peer range "^5.0.0 || ^6.0.0 || ^7.1.0" via @sveltejs/ts-content-mapper). TypeScript 7.0.x remains excluded.',
          fix: "Upgrade to svelte-check >=4.8.0 with @sveltejs/ts-content-mapper and tsconfig `contentMappers` on TypeScript 7.1+, or pin typescript to ^6.x",
          ts7Ready: ">=4.8.0",
          ts7Status: "supported",
          source: "https://registry.npmjs.org/svelte-check",
          checkedAt: "2027-01-01"
        },
        "@astrojs/check": {
          reason: "Astro's type-check CLI drives the legacy TypeScript Compiler API (via @astrojs/language-server); v0.9.12 peer range excludes TypeScript 7.x",
          fix: "Pin typescript to ^6.x until @astrojs/check adopts TypeScript 7.1 content mappers or modular APIs",
          ts7Status: "none",
          source: "https://github.com/withastro/language-tools/releases",
          checkedAt: "2027-01-01"
        },
        "@typescript-eslint/parser": {
          reason: "Parses and type-resolves via the TypeScript Compiler API (lacked in 7.0; restored as modular typescript/sync, typescript/async, typescript/fs, typescript/ast APIs in 7.1). v8.79.0 still peers >=4.8.4 <6.1.0.",
          fix: "Run against @typescript/typescript6 side-by-side, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/typescript-eslint/typescript-eslint/releases",
          checkedAt: "2027-01-01"
        },
        "ts-loader": {
          reason: 'webpack loader that calls the TypeScript Compiler API. v10.0.0+ (latest v10.0.1) adopts typescript/sync with peer range ">=7.1.2 || >=7.2.0-0" (unbounded above, manual check; legacy options removed), while v9 and earlier wrap the pre-7.0 Compiler API.',
          fix: "Upgrade to ts-loader@^10 with TypeScript >=7.1.2 (remove legacy options such as getCustomTransformers), switch to esbuild-loader/swc-loader, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/TypeStrong/ts-loader/releases",
          checkedAt: "2027-01-01"
        },
        "fork-ts-checker-webpack-plugin": {
          reason: "Runs a full TypeScript type-check via the legacy Compiler API in a worker process (absent in 7.0; modular APIs restored in 7.1)",
          fix: "Pin typescript to ^6.x until the plugin targets TypeScript 7.1's modular APIs (typescript/sync, typescript/async)",
          ts7Status: "none",
          source: "https://github.com/TypeStrong/fork-ts-checker-webpack-plugin/releases",
          checkedAt: "2027-01-01"
        },
        "rollup-plugin-typescript2": {
          reason: "Rollup plugin built on the legacy TypeScript Compiler API (language service) for compile + type-check",
          fix: "Use @rollup/plugin-typescript in transpile-only mode with esbuild/swc, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/ezolenko/rollup-plugin-typescript2/releases",
          checkedAt: "2027-01-01"
        },
        "@rollup/plugin-typescript": {
          reason: "Invokes the legacy TypeScript Compiler API to emit and type-check during Rollup builds",
          fix: "Switch emit to esbuild/swc and type-check separately, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/rollup/plugins/releases",
          checkedAt: "2027-01-01"
        },
        "ts-jest": {
          reason: "Compiles and type-checks test files through the legacy TypeScript Compiler API; v29.4.16 peer range (>=4.3 <7) excludes TypeScript 7.x",
          fix: "Use @swc/jest or babel-jest for transform, or pin typescript to ^6.x",
          ts7Status: "none",
          source: "https://github.com/kulshekhar/ts-jest/releases",
          checkedAt: "2027-01-01"
        },
        "@microsoft/api-extractor": {
          reason: "Analyzes .d.ts rollups via the legacy TypeScript Compiler API (absent in 7.0; replaced by modular typescript/sync, typescript/async, typescript/fs, typescript/ast APIs in 7.1)",
          fix: "Pin typescript to ^6.x until api-extractor supports TypeScript 7.1's modular APIs",
          ts7Status: "none",
          source: "https://github.com/microsoft/rushstack/releases",
          checkedAt: "2027-01-01"
        },
        typedoc: {
          reason: "Reads program symbols and types via the legacy TypeScript Compiler API; v0.28.20 peer range still excludes TypeScript 7.x",
          fix: "Pin typescript to ^6.x until TypeDoc supports TypeScript 7.1's modular APIs",
          ts7Status: "none",
          source: "https://github.com/TypeStrong/typedoc/releases",
          checkedAt: "2027-01-01"
        },
        "dts-bundle-generator": {
          reason: "Builds bundled type declarations via the legacy TypeScript Compiler API",
          fix: "Pin typescript to ^6.x until it targets TypeScript 7.1's modular APIs",
          ts7Status: "none",
          source: "https://github.com/timocov/dts-bundle-generator/releases",
          checkedAt: "2027-01-01"
        },
        tsd: {
          reason: "Runs type assertions by driving the legacy TypeScript Compiler API",
          fix: "Pin typescript to ^6.x until tsd adopts TypeScript 7.1's modular APIs",
          ts7Status: "none",
          source: "https://github.com/tsdjs/tsd/releases",
          checkedAt: "2027-01-01"
        },
        tsup: {
          reason: 'Generates .d.ts through the legacy TypeScript Compiler API (lacked in 7.0; replaced by modular typescript/sync, typescript/async, typescript/fs, typescript/ast APIs in 7.1); its declaration step crashes on 7.0 with "Cannot read properties of undefined (reading useCaseSensitiveFileNames)".',
          fix: "Build with `--dts false` and emit declarations via tsc, use @typescript/typescript6 side-by-side, or pin typescript to ^6.x until tsup adopts TypeScript 7.1's modular APIs",
          ts7Status: "none",
          source: "https://github.com/egoist/tsup/releases",
          checkedAt: "2027-01-01"
        }
      }
    };
  }
});

// src/tsconfig.js
var require_tsconfig = __commonJS({
  "src/tsconfig.js"(exports2, module2) {
    "use strict";
    var fs2 = require("node:fs");
    var path2 = require("node:path");
    var semver = require_semver2();
    var HELP_URI = "https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/";
    var TS71_HELP = "https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/";
    var DECORATORS_URI = "https://github.com/microsoft/typescript-go/discussions/741";
    var sinceFiveFive = (v) => v && String(v).toLowerCase() !== "remove" ? "5.5" : "7.0";
    var REMOVED_OPTIONS = [
      {
        id: "target-es5",
        key: "target",
        test: (o) => {
          const v = typeof o.target === "string" ? o.target.toLowerCase() : null;
          return v === "es5" || v === "es3" ? o.target : null;
        },
        removedIn: (v) => String(v).toLowerCase() === "es3" ? "5.5" : "7.0",
        title: 'target "ES5"/"ES3" removed',
        reason: 'TypeScript 7.0 drops down-level emit below ES2015; `target: "es5"` is no longer supported (`"es3"` already went in 5.5).',
        fix: "Raise `target` to `es2015` or later (e.g. `es2022`). Down-level to ES5 with a separate tool (esbuild/swc/Babel) if you still need it."
      },
      {
        id: "downlevel-iteration",
        key: "downlevelIteration",
        test: (o) => o.downlevelIteration != null ? o.downlevelIteration : null,
        title: "downlevelIteration removed",
        reason: "`downlevelIteration` only applied to pre-ES2015 targets, which TypeScript 7.0 no longer supports, so the option is removed. Setting it to `false` is rejected too.",
        fix: "Remove `downlevelIteration` and target `es2015`+ (native iteration)."
      },
      {
        id: "module-legacy",
        key: "module",
        test: (o) => {
          const v = typeof o.module === "string" ? o.module.toLowerCase() : null;
          return v === "amd" || v === "umd" || v === "system" || v === "systemjs" || v === "none" ? o.module : null;
        },
        title: "legacy module format removed",
        reason: "The `amd`, `umd`, `system` and `none` module formats are removed in TypeScript 7.0.",
        fix: "Use `esnext` (or `preserve`) and let a bundler produce the legacy format if you still need one."
      },
      {
        id: "module-resolution-legacy",
        key: "moduleResolution",
        test: (o) => {
          const v = typeof o.moduleResolution === "string" ? o.moduleResolution.toLowerCase() : null;
          return v === "node" || v === "node10" || v === "classic" ? o.moduleResolution : null;
        },
        title: 'moduleResolution "node"/"node10"/"classic" removed',
        reason: "The legacy `node` (a.k.a. `node10`) and `classic` resolution modes are removed in TypeScript 7.0.",
        fix: 'Use `moduleResolution: "bundler"` (apps/bundlers) or `"nodenext"` (Node ESM/CJS).'
      },
      {
        id: "base-url",
        key: "baseUrl",
        test: (o) => o.baseUrl != null ? o.baseUrl : null,
        title: "baseUrl removed",
        reason: "`baseUrl` is removed in TypeScript 7.0; path mapping is now resolved relative to the tsconfig.json location.",
        fix: 'Delete `baseUrl` and rewrite `paths` entries relative to the config file (e.g. `"@/*": ["./src/*"]`).'
      },
      {
        id: "es-module-interop-false",
        key: "esModuleInterop",
        test: (o) => o.esModuleInterop === false ? false : null,
        title: "esModuleInterop cannot be disabled",
        reason: "TypeScript 7.0 assumes `esModuleInterop: true`; explicitly setting it to `false` is no longer allowed.",
        fix: 'Remove `"esModuleInterop": false` (the default is now `true`).'
      },
      {
        id: "allow-synthetic-default-imports-false",
        key: "allowSyntheticDefaultImports",
        test: (o) => o.allowSyntheticDefaultImports === false ? false : null,
        title: "allowSyntheticDefaultImports cannot be disabled",
        reason: "`allowSyntheticDefaultImports` is implied by the new interop model and can no longer be set to `false`.",
        fix: 'Remove `"allowSyntheticDefaultImports": false`.'
      },
      {
        id: "always-strict-false",
        key: "alwaysStrict",
        test: (o) => o.alwaysStrict === false ? false : null,
        title: "alwaysStrict cannot be disabled",
        reason: "Emitted modules are always in strict mode in TypeScript 7.0; `alwaysStrict: false` is rejected.",
        fix: 'Remove `"alwaysStrict": false`.'
      },
      {
        id: "out",
        key: "out",
        test: (o) => o.out != null ? o.out : null,
        removedIn: sinceFiveFive,
        title: "out removed",
        reason: "The legacy `out` option was removed in TypeScript 5.5. Its successor `outFile` is itself removed in 7.0.",
        fix: "Remove `out` and produce a single-file bundle with a bundler."
      },
      {
        id: "out-file",
        key: "outFile",
        test: (o) => o.outFile != null ? o.outFile : null,
        title: "outFile removed",
        reason: "`outFile` (concatenating the program into one script) is removed in TypeScript 7.0.",
        fix: "Remove `outFile` and produce a single-file bundle with a bundler."
      },
      {
        id: "imports-not-used-as-values",
        key: "importsNotUsedAsValues",
        test: (o) => o.importsNotUsedAsValues != null ? o.importsNotUsedAsValues : null,
        removedIn: sinceFiveFive,
        title: "importsNotUsedAsValues removed",
        reason: "`importsNotUsedAsValues` was deprecated in favour of `verbatimModuleSyntax` and was removed in TypeScript 5.5.",
        fix: 'Remove it and set `"verbatimModuleSyntax": true` if you need explicit type-only import elision.'
      },
      {
        id: "preserve-value-imports",
        key: "preserveValueImports",
        test: (o) => o.preserveValueImports != null ? o.preserveValueImports : null,
        removedIn: sinceFiveFive,
        title: "preserveValueImports removed",
        reason: "`preserveValueImports` was folded into `verbatimModuleSyntax` and removed in TypeScript 5.5.",
        fix: 'Remove it and use `"verbatimModuleSyntax": true`.'
      },
      {
        id: "keyof-strings-only",
        key: "keyofStringsOnly",
        test: (o) => o.keyofStringsOnly != null ? o.keyofStringsOnly : null,
        removedIn: sinceFiveFive,
        title: "keyofStringsOnly removed",
        reason: "`keyofStringsOnly` (a legacy TypeScript 2.9 flag) was removed in TypeScript 5.5.",
        fix: "Remove `keyofStringsOnly`."
      },
      {
        id: "no-implicit-use-strict",
        key: "noImplicitUseStrict",
        test: (o) => o.noImplicitUseStrict != null ? o.noImplicitUseStrict : null,
        removedIn: sinceFiveFive,
        title: "noImplicitUseStrict removed",
        reason: "`noImplicitUseStrict` was removed in TypeScript 5.5.",
        fix: "Remove `noImplicitUseStrict`."
      },
      {
        id: "no-strict-generic-checks",
        key: "noStrictGenericChecks",
        test: (o) => o.noStrictGenericChecks != null ? o.noStrictGenericChecks : null,
        removedIn: sinceFiveFive,
        title: "noStrictGenericChecks removed",
        reason: "`noStrictGenericChecks` was removed in TypeScript 5.5.",
        fix: "Remove `noStrictGenericChecks` and fix any generic variance errors it was masking."
      },
      {
        id: "charset",
        key: "charset",
        test: (o) => o.charset != null ? o.charset : null,
        removedIn: sinceFiveFive,
        title: "charset removed",
        reason: "`charset` had been a no-op since TypeScript 1.8 and was removed in TypeScript 5.5.",
        fix: "Remove `charset` (source files are read as UTF-8)."
      },
      {
        id: "suppress-excess-property-errors",
        key: "suppressExcessPropertyErrors",
        test: (o) => o.suppressExcessPropertyErrors != null ? o.suppressExcessPropertyErrors : null,
        removedIn: sinceFiveFive,
        title: "suppressExcessPropertyErrors removed",
        reason: "`suppressExcessPropertyErrors` was removed in TypeScript 5.5.",
        fix: "Remove it and fix the excess-property errors it was hiding."
      },
      {
        id: "suppress-implicit-any-index-errors",
        key: "suppressImplicitAnyIndexErrors",
        test: (o) => o.suppressImplicitAnyIndexErrors != null ? o.suppressImplicitAnyIndexErrors : null,
        removedIn: sinceFiveFive,
        title: "suppressImplicitAnyIndexErrors removed",
        reason: "`suppressImplicitAnyIndexErrors` was removed in TypeScript 5.5.",
        fix: "Remove it and type the index accesses it was hiding (an index signature, or `Record<string, T>`)."
      }
    ];
    var ADVISORY_RULES = [
      {
        id: "strict-default",
        key: "strict",
        applies: ({ options, optionsSet }) => !optionsSet.has("strict") || options.strict === false,
        title: "strict is now on by default",
        reason: "TypeScript 7.0 enables `strict` by default. Your tsconfig does not enable it, so the upgrade will turn on all strict-family checks at once \u2014 expect new type errors (nulls, implicit any, etc.).",
        fix: 'Set `"strict": true` now and fix the errors incrementally before upgrading, rather than all at once on the jump to 7.0.'
      },
      {
        id: "emit-decorator-metadata",
        key: "emitDecoratorMetadata",
        applies: ({ options }) => options.emitDecoratorMetadata === true,
        title: "emitDecoratorMetadata support on tsgo is unconfirmed",
        reason: "You rely on `emitDecoratorMetadata` (reflect-metadata DI \u2014 NestJS, TypeORM, Angular, class-transformer). The native Go compiler's design-time metadata emit is still unresolved upstream (typescript-go#741); do not assume runtime parity on 7.0.",
        fix: "Verify your DI/ORM works against the native compiler before upgrading; keep `typescript` on 6.x for the metadata-emitting build until parity is confirmed.",
        helpUri: DECORATORS_URI
      },
      {
        id: "implicit-types-inclusion",
        key: "types",
        applies: ({ optionsSet, deps }) => !optionsSet.has("types") && Object.keys(deps || {}).some((d) => d.startsWith("@types/")),
        title: 'no explicit "types" \u2014 @types packages may not be included on 7.0',
        reason: "You depend on @types/* packages but your tsconfig has no `types` field, so inclusion relies on TypeScript scanning node_modules/@types automatically. On the native compiler that did not happen in practice: a project with @types/node and no `types` field failed to build with TS2591 \"Cannot find name 'process'\" and TS2584 \"Cannot find name 'console'\" \u2014 tsgo's own error text tells you to add 'node' to the types field.",
        fix: 'Add an explicit `"types": ["node", \u2026]` listing the @types packages this project actually needs. It is a no-op on TypeScript 5/6 \u2014 it pins what was already being inferred \u2014 and it unblocks the 7.0 upgrade.'
      },
      {
        id: "ignore-deprecations",
        key: "ignoreDeprecations",
        applies: ({ optionsSet }) => optionsSet.has("ignoreDeprecations"),
        title: "ignoreDeprecations no longer rescues removed options",
        reason: "`ignoreDeprecations` silenced these options in TypeScript 6.x. In 7.0 the options are *removed*, not deprecated, so the escape hatch stops working and any options it was covering become hard errors.",
        fix: "Remove `ignoreDeprecations` and migrate the options it was suppressing (see the other tsconfig findings)."
      }
    ];
    var DECORATOR_FRAMEWORKS = [
      "@nestjs/core",
      "@nestjs/common",
      "typeorm",
      "@mikro-orm/core",
      "class-transformer",
      "class-validator",
      "reflect-metadata",
      "@angular/core"
    ];
    function stripComments(text) {
      let out = "";
      let i = 0;
      const n = text.length;
      let inStr = false;
      let quote = "";
      let inLine = false;
      let inBlock = false;
      while (i < n) {
        const c = text[i];
        const next = i + 1 < n ? text[i + 1] : "";
        if (inLine) {
          if (c === "\n") {
            inLine = false;
            out += c;
          }
          i++;
          continue;
        }
        if (inBlock) {
          if (c === "*" && next === "/") {
            inBlock = false;
            i += 2;
          } else {
            if (c === "\n") out += c;
            i++;
          }
          continue;
        }
        if (inStr) {
          out += c;
          if (c === "\\") {
            out += next;
            i += 2;
            continue;
          }
          if (c === quote) inStr = false;
          i++;
          continue;
        }
        if (c === '"' || c === "'") {
          inStr = true;
          quote = c;
          out += c;
          i++;
          continue;
        }
        if (c === "/" && next === "/") {
          inLine = true;
          i += 2;
          continue;
        }
        if (c === "/" && next === "*") {
          inBlock = true;
          i += 2;
          continue;
        }
        out += c;
        i++;
      }
      return out;
    }
    function removeTrailingCommas(text) {
      let out = "";
      let i = 0;
      const n = text.length;
      let inStr = false;
      let quote = "";
      while (i < n) {
        const c = text[i];
        if (inStr) {
          out += c;
          if (c === "\\") {
            out += i + 1 < n ? text[i + 1] : "";
            i += 2;
            continue;
          }
          if (c === quote) inStr = false;
          i++;
          continue;
        }
        if (c === '"' || c === "'") {
          inStr = true;
          quote = c;
          out += c;
          i++;
          continue;
        }
        if (c === ",") {
          let j = i + 1;
          while (j < n && /\s/.test(text[j])) j++;
          if (j < n && (text[j] === "}" || text[j] === "]")) {
            i++;
            continue;
          }
        }
        out += c;
        i++;
      }
      return out;
    }
    function parseJsonc(text) {
      return JSON.parse(removeTrailingCommas(stripComments(text)));
    }
    function locateKey(raw, key) {
      if (!raw || !key) return { line: 1, column: 1 };
      const needle = '"' + key + '"';
      const idx = raw.indexOf(needle);
      if (idx === -1) return { line: 1, column: 1 };
      let line = 1;
      let last = -1;
      for (let i = 0; i < idx; i++) {
        if (raw[i] === "\n") {
          line++;
          last = i;
        }
      }
      return { line, column: idx - last };
    }
    function findTsconfig(dir) {
      const p = path2.join(dir, "tsconfig.json");
      return fs2.existsSync(p) ? p : null;
    }
    function readTsconfig(tsconfigPath) {
      const seen = /* @__PURE__ */ new Set();
      const unresolvedExtends = [];
      let leafRaw = "";
      function load(p, depth) {
        if (depth > 8 || seen.has(p)) return { options: {}, references: [], contentMappers: null };
        seen.add(p);
        let text;
        try {
          text = fs2.readFileSync(p, "utf8");
          if (text.charCodeAt(0) === 65279) text = text.slice(1);
        } catch (e) {
          throw Object.assign(new Error(`Could not read ${p}: ${e.message}`), { code: "EREADTSCONFIG" });
        }
        if (depth === 0) leafRaw = text;
        let json;
        try {
          json = parseJsonc(text);
        } catch (e) {
          throw Object.assign(new Error(`Invalid JSON in ${p}: ${e.message}`), { code: "EBADTSCONFIG" });
        }
        let base = { options: {}, references: [], contentMappers: null };
        const ext = json.extends;
        const extList = Array.isArray(ext) ? ext : ext != null ? [ext] : [];
        for (const e of extList) {
          if (typeof e === "string" && (e.startsWith("./") || e.startsWith("../") || e.startsWith("/"))) {
            let resolved = path2.resolve(path2.dirname(p), e);
            if (!/\.json$/i.test(resolved)) resolved += ".json";
            if (fs2.existsSync(resolved)) {
              const parent = load(resolved, depth + 1);
              base = {
                options: Object.assign({}, base.options, parent.options),
                references: parent.references,
                contentMappers: parent.contentMappers !== null ? parent.contentMappers : base.contentMappers
              };
            } else {
              unresolvedExtends.push(e);
            }
          } else if (e != null) {
            unresolvedExtends.push(String(e));
          }
        }
        const options = Object.assign({}, base.options, json.compilerOptions || {});
        const references = Array.isArray(json.references) ? json.references : base.references;
        const contentMappers = Array.isArray(json.contentMappers) ? json.contentMappers : base.contentMappers;
        return { options, references, contentMappers };
      }
      try {
        const { options, references, contentMappers } = load(tsconfigPath, 0);
        return {
          path: tsconfigPath,
          raw: leafRaw,
          options,
          references,
          contentMappers: contentMappers || [],
          unresolvedExtends,
          parseError: null
        };
      } catch (e) {
        return {
          path: tsconfigPath,
          raw: leafRaw,
          options: {},
          references: [],
          contentMappers: [],
          unresolvedExtends,
          parseError: e.message
        };
      }
    }
    function evaluateTsconfig(parsed, ctx = {}) {
      const tsVersion = ctx.tsVersion ? semver.coerce(ctx.tsVersion) : null;
      const ts71 = ctx.ts71 != null ? Boolean(ctx.ts71) : !!tsVersion && (tsVersion.major > 7 || tsVersion.major === 7 && tsVersion.minor >= 1);
      const ts7 = ctx.ts7 != null ? !!ctx.ts7 : !!tsVersion && tsVersion.major >= 7 || ts71;
      const rejectedBy = (since) => ts7 || !!tsVersion && semver.gte(tsVersion, `${since}.0`);
      const options = parsed.options || {};
      const optionsSet = new Set(Object.keys(options));
      const findings = [];
      const advisories = [];
      const raw = parsed.raw || "";
      const rel = parsed.relPath || "tsconfig.json";
      for (const rule of REMOVED_OPTIONS) {
        const hit = rule.test(options);
        if (hit === null || hit === void 0) continue;
        const loc = locateKey(raw, rule.key);
        const since = typeof rule.removedIn === "function" ? rule.removedIn(hit) : rule.removedIn || "7.0";
        findings.push({
          category: "tsconfig",
          id: rule.id,
          option: rule.key,
          value: hit,
          title: rule.title,
          reason: rule.reason,
          fix: rule.fix,
          severity: rejectedBy(since) ? "conflict" : "warning",
          file: rel,
          line: loc.line,
          column: loc.column,
          helpUri: HELP_URI
        });
      }
      if (Array.isArray(parsed.references) && parsed.references.some((r) => r && r.prepend)) {
        const loc = locateKey(raw, "prepend");
        findings.push({
          category: "tsconfig",
          id: "references-prepend",
          option: "references[].prepend",
          value: true,
          title: "project-reference prepend removed",
          reason: ts7 ? "`prepend` on project references was removed in TypeScript 5.5. TypeScript 7.0 no longer rejects the key but ignores it, and `outFile`, which it concatenated into, is gone." : "`prepend` on project references (concatenated `outFile` output) was removed in TypeScript 5.5.",
          fix: "Drop `prepend` and concatenate build output with a bundler if needed.",
          severity: !ts7 && rejectedBy("5.5") ? "conflict" : "warning",
          file: rel,
          line: loc.line,
          column: loc.column,
          helpUri: HELP_URI
        });
      }
      const pushTs71Finding = (id, option, value, title, reason, fix, severity) => {
        const loc = locateKey(raw, option);
        findings.push({
          category: "tsconfig",
          id,
          option,
          value,
          title,
          reason,
          fix,
          severity,
          warningNote: "",
          file: rel,
          line: loc.line,
          column: loc.column,
          helpUri: TS71_HELP
        });
      };
      const targetEs2026 = typeof options.target === "string" && options.target.trim().toLowerCase() === "es2026";
      const libEs2026 = Array.isArray(options.lib) ? options.lib.find((l) => typeof l === "string" && /^es2026(\.|$)/i.test(l.trim())) : null;
      if (!ts71 && (targetEs2026 || libEs2026)) {
        const key = targetEs2026 ? "target" : "lib";
        pushTs71Finding(
          "es2026",
          key,
          targetEs2026 ? options.target : libEs2026,
          `${key} "es2026" requires TypeScript 7.1+`,
          'TypeScript 7.1 added stable `"es2026"` target and lib support. TypeScript 7.0.x and earlier reject `"es2026"` with TS6046.',
          'Upgrade `typescript` to `>=7.1.0-beta` (e.g. `7.1.2`), or use `"es2025"` / `"esnext"` until you move past 7.0.x.',
          ts7 || tsVersion ? "conflict" : "warning"
        );
      }
      if (!ts71 && options.disableDynamicImportExtensionRewriting != null) {
        pushTs71Finding(
          "disable-dynamic-import-extension-rewriting",
          "disableDynamicImportExtensionRewriting",
          options.disableDynamicImportExtensionRewriting,
          "disableDynamicImportExtensionRewriting requires TypeScript 7.1+",
          "TypeScript 7.1 added `disableDynamicImportExtensionRewriting` to opt out of runtime extension rewriting for dynamic `import()` and `require()` calls. TypeScript 7.0.x and earlier reject it as an unknown compiler option.",
          "Upgrade `typescript` to `>=7.1.0-beta` (e.g. `7.1.2`), or remove `disableDynamicImportExtensionRewriting` until you move past 7.0.x.",
          ts7 || tsVersion ? "conflict" : "warning"
        );
      }
      if (Array.isArray(parsed.contentMappers) && parsed.contentMappers.length > 0) {
        if (ts71) {
          const loc = locateKey(raw, "contentMappers");
          advisories.push({
            category: "risk",
            id: "content-mappers-run-external-code",
            option: "contentMappers",
            title: "contentMappers requires --runExternalCode on the tsc CLI",
            reason: "TypeScript 7.1 CLI `tsc` rejects or ignores `contentMappers` unless invoked with `--runExternalCode` (`tsc --noEmit --runExternalCode`), because content mappers execute external code (TS18068). Editors use workspace trust instead.",
            fix: "Invoke `tsc --noEmit --runExternalCode` in package scripts and CI when using `contentMappers`.",
            severity: "advisory",
            file: rel,
            line: loc.line,
            column: loc.column,
            helpUri: TS71_HELP
          });
        } else {
          pushTs71Finding(
            "content-mappers",
            "contentMappers",
            parsed.contentMappers,
            "contentMappers requires TypeScript 7.1+",
            ts7 ? "`contentMappers` requires TypeScript 7.1+ (with `tsc --runExternalCode`); TypeScript 7.0 ignores top-level `contentMappers` and rejects `--runExternalCode`." : "`contentMappers` requires TypeScript 7.1+ (with `tsc --runExternalCode`); TypeScript <7.0 ignores top-level `contentMappers`.",
            "Upgrade `typescript` to `>=7.1.0-beta` (e.g. `7.1.2`) and run `tsc --noEmit --runExternalCode`, or keep your framework checker until you upgrade.",
            ts7 ? "conflict" : "warning"
          );
        }
      }
      const deps = ctx.deps || {};
      for (const rule of ADVISORY_RULES) {
        if (!rule.applies({ options, optionsSet, deps })) continue;
        let reason = rule.reason;
        if (rule.id === "emit-decorator-metadata") {
          const present = DECORATOR_FRAMEWORKS.filter(
            (f) => Object.prototype.hasOwnProperty.call(deps, f)
          );
          if (present.length) {
            reason += ` Detected in your dependencies: ${present.join(", ")}.`;
          }
        }
        const loc = locateKey(raw, rule.key);
        advisories.push({
          category: "risk",
          id: rule.id,
          option: rule.key,
          title: rule.title,
          reason,
          fix: rule.fix,
          severity: "advisory",
          file: rel,
          line: loc.line,
          column: loc.column,
          helpUri: rule.helpUri || HELP_URI
        });
      }
      return { findings, advisories };
    }
    function analyzeTsconfigDir(dir, ctx = {}) {
      const tsconfigPath = findTsconfig(dir);
      if (!tsconfigPath) {
        return { present: false, path: null, absPath: null, findings: [], advisories: [], parseError: null, unresolvedExtends: [] };
      }
      const parsed = readTsconfig(tsconfigPath);
      const root = ctx.root || dir;
      parsed.relPath = toPosix(path2.relative(root, tsconfigPath)) || "tsconfig.json";
      if (parsed.parseError) {
        return {
          present: true,
          path: parsed.relPath,
          absPath: tsconfigPath,
          findings: [],
          advisories: [],
          parseError: parsed.parseError,
          unresolvedExtends: parsed.unresolvedExtends
        };
      }
      const { findings, advisories } = evaluateTsconfig(parsed, ctx);
      return {
        present: true,
        path: parsed.relPath,
        absPath: tsconfigPath,
        findings,
        advisories,
        parseError: null,
        unresolvedExtends: parsed.unresolvedExtends
      };
    }
    function toPosix(p) {
      return p.split(path2.sep).join("/");
    }
    function skipJsoncTrivia(text, idx) {
      const n = text.length;
      let i = idx;
      while (i < n) {
        const c = text[i];
        if (c === " " || c === "	" || c === "\r" || c === "\n") {
          i++;
          continue;
        }
        if (c === "/" && text[i + 1] === "/") {
          i += 2;
          while (i < n && text[i] !== "\n") i++;
          continue;
        }
        if (c === "/" && text[i + 1] === "*") {
          i += 2;
          while (i < n && !(text[i] === "*" && text[i + 1] === "/")) i++;
          if (i >= n) throw new SyntaxError("Unterminated block comment in JSONC");
          i += 2;
          continue;
        }
        break;
      }
      return i;
    }
    function readJsoncString(text, start) {
      const quote = text[start];
      const n = text.length;
      let i = start + 1;
      while (i < n) {
        const c = text[i];
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (c === quote) {
          const end = i + 1;
          const raw = text.slice(start, end);
          let value;
          if (quote === '"') {
            value = JSON.parse(raw);
          } else {
            const inner = raw.slice(1, -1).replace(/\\'/g, "'").replace(/(^|[^\\])"/g, '$1\\"');
            value = JSON.parse('"' + inner + '"');
          }
          return { type: "string", start, end, value };
        }
        i++;
      }
      throw new SyntaxError("Unterminated string literal in JSONC");
    }
    function readJsoncValue(text, idx) {
      const i = skipJsoncTrivia(text, idx);
      if (i >= text.length) throw new SyntaxError("Unexpected end of JSONC input");
      const c = text[i];
      if (c === "{") return readJsoncObject(text, i);
      if (c === "[") return readJsoncArray(text, i);
      if (c === '"' || c === "'") return readJsoncString(text, i);
      let end = i;
      while (end < text.length && !/[\s,}\]/]/.test(text[end])) end++;
      const raw = text.slice(i, end);
      return { type: "primitive", start: i, end, value: JSON.parse(raw) };
    }
    function readJsoncObject(text, start) {
      const properties = [];
      let i = start + 1;
      while (true) {
        i = skipJsoncTrivia(text, i);
        if (i >= text.length) throw new SyntaxError("Unterminated object in JSONC");
        if (text[i] === "}") return { type: "object", start, end: i + 1, properties };
        if (text[i] !== '"' && text[i] !== "'") {
          throw new SyntaxError(`Expected string key at offset ${i}`);
        }
        const keyNode = readJsoncString(text, i);
        i = skipJsoncTrivia(text, keyNode.end);
        if (text[i] !== ":") throw new SyntaxError(`Expected ":" after key "${keyNode.value}"`);
        const colonIdx = i;
        const valueNode = readJsoncValue(text, colonIdx + 1);
        i = skipJsoncTrivia(text, valueNode.end);
        let commaIdx = -1;
        if (text[i] === ",") {
          commaIdx = i;
          i++;
        } else if (text[i] !== "}") {
          throw new SyntaxError(`Expected "," or "}" after property "${keyNode.value}"`);
        }
        properties.push({
          key: keyNode.value,
          keyStart: keyNode.start,
          keyEnd: keyNode.end,
          colonIdx,
          value: valueNode,
          commaIdx
        });
      }
    }
    function readJsoncArray(text, start) {
      const elements = [];
      let i = start + 1;
      while (true) {
        i = skipJsoncTrivia(text, i);
        if (i >= text.length) throw new SyntaxError("Unterminated array in JSONC");
        if (text[i] === "]") return { type: "array", start, end: i + 1, elements };
        const elem = readJsoncValue(text, i);
        elements.push(elem);
        i = skipJsoncTrivia(text, elem.end);
        if (text[i] === ",") {
          i++;
        } else if (text[i] !== "]") {
          throw new SyntaxError(`Expected "," or "]" in array at offset ${i}`);
        }
      }
    }
    function parseJsoncAst(text) {
      const root = readJsoncValue(text, 0);
      const rest = skipJsoncTrivia(text, root.end);
      if (rest !== text.length) throw new SyntaxError(`Unexpected trailing token at offset ${rest}`);
      return root;
    }
    function rebasePathEntry(baseUrl, target) {
      if (typeof target !== "string") return target;
      const normTarget = target.replace(/\\/g, "/");
      if (normTarget.startsWith("${configDir}") || normTarget.startsWith("/") || /^[a-zA-Z]:\//.test(normTarget)) {
        return target;
      }
      const normBase = String(baseUrl).replace(/\\/g, "/").trim();
      const joined = path2.posix.join(normBase || ".", normTarget);
      if (joined === ".") return "./";
      if (joined.startsWith("${configDir}") || joined.startsWith("./") || joined.startsWith("../") || joined.startsWith("/")) {
        return joined;
      }
      return "./" + joined;
    }
    function lineStartOf(text, pos) {
      const nl = text.lastIndexOf("\n", pos - 1);
      return nl === -1 ? 0 : nl + 1;
    }
    function lineEndOf(text, pos) {
      const nl = text.indexOf("\n", pos);
      return nl === -1 ? text.length : nl + 1;
    }
    function buildPropertyRemovalEdits(text, props, idx) {
      const prop = props[idx];
      const lStart = lineStartOf(text, prop.keyStart);
      const endToken = prop.commaIdx !== -1 ? prop.commaIdx + 1 : prop.value.end;
      const lEnd = lineEndOf(text, endToken);
      const beforeOnLine = text.slice(lStart, prop.keyStart);
      const afterOnLine = text.slice(endToken, lEnd);
      const standaloneLine = /^[ \t]*$/.test(beforeOnLine) && /^[ \t]*(?:\/\/[^\r\n]*)?\r?\n?$/.test(afterOnLine);
      if (standaloneLine) {
        if (prop.commaIdx !== -1) {
          return [{ start: lStart, end: lEnd, replacement: "" }];
        }
        const edits = [];
        if (idx > 0 && props[idx - 1].commaIdx !== -1) {
          const prevComma = props[idx - 1].commaIdx;
          edits.push({ start: prevComma, end: prevComma + 1, replacement: "" });
        }
        edits.push({ start: lStart, end: lEnd, replacement: "" });
        return edits;
      }
      if (prop.commaIdx !== -1) {
        let delEnd = prop.commaIdx + 1;
        while (delEnd < text.length && (text[delEnd] === " " || text[delEnd] === "	")) delEnd++;
        return [{ start: prop.keyStart, end: delEnd, replacement: "" }];
      }
      if (idx > 0 && props[idx - 1].commaIdx !== -1) {
        const prevComma = props[idx - 1].commaIdx;
        const between = text.slice(prevComma + 1, prop.keyStart);
        if (/^\s*$/.test(between)) {
          return [{ start: prevComma, end: prop.value.end, replacement: "" }];
        }
        return [
          { start: prevComma, end: prevComma + 1, replacement: "" },
          { start: prop.keyStart, end: prop.value.end, replacement: "" }
        ];
      }
      return [{ start: prop.keyStart, end: prop.value.end, replacement: "" }];
    }
    function applySpanEdits(text, edits) {
      const sorted = edits.slice().sort((a, b) => b.start - a.start || b.end - a.end);
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].end > sorted[i - 1].start) {
          throw new Error("Overlapping JSONC span edits detected");
        }
      }
      let out = text;
      for (const e of sorted) {
        out = out.slice(0, e.start) + e.replacement + out.slice(e.end);
      }
      return out;
    }
    function canonicalResolvePath(base, target) {
      const normBase = String(base || ".").replace(/\\/g, "/").replace(/^\$\{configDir\}/, "/__cfg__");
      const normTarget = String(target).replace(/\\/g, "/").replace(/^\$\{configDir\}/, "/__cfg__");
      return path2.posix.resolve("/__root__", normBase, normTarget);
    }
    function isAnchoredOrRelative(p) {
      const s = String(p).replace(/\\/g, "/");
      return s.startsWith("./") || s.startsWith("../") || s.startsWith("/") || s.startsWith("${configDir}") || /^[a-zA-Z]:\//.test(s);
    }
    function deepEqualJson(a, b) {
      if (a === b) return true;
      if (a == null || b == null || typeof a !== typeof b) return false;
      if (Array.isArray(a)) {
        if (!Array.isArray(b) || a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
          if (!deepEqualJson(a[i], b[i])) return false;
        }
        return true;
      }
      if (typeof a === "object") {
        const ka = Object.keys(a).sort();
        const kb = Object.keys(b).sort();
        if (ka.length !== kb.length) return false;
        for (let i = 0; i < ka.length; i++) {
          if (ka[i] !== kb[i] || !deepEqualJson(a[ka[i]], b[kb[i]])) return false;
        }
        return true;
      }
      return false;
    }
    function verifyTsconfigFix(beforeText, afterText, baseUrlValue, opts = {}) {
      let beforeJson;
      let afterJson;
      try {
        beforeJson = parseJsonc(beforeText);
      } catch (e) {
        return { ok: false, reason: `original tsconfig failed JSONC parse: ${e.message}` };
      }
      try {
        afterJson = parseJsonc(afterText);
      } catch (e) {
        return { ok: false, reason: `rewritten tsconfig failed JSONC syntax check: ${e.message}` };
      }
      const beforeOpts = beforeJson && beforeJson.compilerOptions || {};
      const afterOpts = afterJson && afterJson.compilerOptions || {};
      if (Object.prototype.hasOwnProperty.call(afterOpts, "baseUrl")) {
        return { ok: false, reason: "baseUrl is still present in rewritten compilerOptions" };
      }
      const inheritedOpts = opts.inheritedOptions || {};
      const evalCtx = Object.assign({ ts7: true, ts71: true, tsVersion: "7.1.2" }, opts.ctx || {});
      const beforeEval = evaluateTsconfig(
        {
          options: Object.assign({}, inheritedOpts, beforeOpts),
          references: Array.isArray(beforeJson.references) ? beforeJson.references : [],
          contentMappers: Array.isArray(beforeJson.contentMappers) ? beforeJson.contentMappers : [],
          raw: beforeText
        },
        evalCtx
      );
      const afterEval = evaluateTsconfig(
        {
          options: Object.assign({}, inheritedOpts, afterOpts),
          references: Array.isArray(afterJson.references) ? afterJson.references : [],
          contentMappers: Array.isArray(afterJson.contentMappers) ? afterJson.contentMappers : [],
          raw: afterText
        },
        evalCtx
      );
      if (afterEval.findings.some((f) => f.id === "base-url")) {
        return {
          ok: false,
          reason: "re-scan still reports base-url finding (likely inherited from an extended config)"
        };
      }
      const beforeIds = new Set(beforeEval.findings.map((f) => f.id));
      const introduced = afterEval.findings.filter((f) => !beforeIds.has(f.id));
      if (introduced.length > 0) {
        return {
          ok: false,
          reason: `rewritten tsconfig introduced unexpected finding(s): ${introduced.map((f) => f.id).join(", ")}`
        };
      }
      const beforePaths = beforeOpts.paths;
      const afterPaths = afterOpts.paths;
      if (beforePaths != null) {
        if (!afterPaths || typeof afterPaths !== "object" || Array.isArray(afterPaths)) {
          return { ok: false, reason: "rewritten tsconfig lost compilerOptions.paths" };
        }
        const beforeKeys = Object.keys(beforePaths).sort();
        const afterKeys = Object.keys(afterPaths).sort();
        if (!deepEqualJson(beforeKeys, afterKeys)) {
          return { ok: false, reason: "rewritten compilerOptions.paths keys differ from original" };
        }
        for (const alias of beforeKeys) {
          const bArr = beforePaths[alias];
          const aArr = afterPaths[alias];
          if (!Array.isArray(bArr) || !Array.isArray(aArr) || bArr.length !== aArr.length) {
            return { ok: false, reason: `rewritten paths["${alias}"] length mismatch` };
          }
          for (let i = 0; i < bArr.length; i++) {
            const bt = bArr[i];
            const at = aArr[i];
            if (typeof bt !== "string" || typeof at !== "string") {
              if (bt !== at) return { ok: false, reason: `non-string paths["${alias}"][${i}] mutated` };
              continue;
            }
            if (!isAnchoredOrRelative(at)) {
              return {
                ok: false,
                reason: `stale non-relative path "${at}" left in paths["${alias}"] after removing baseUrl`
              };
            }
            if (canonicalResolvePath(baseUrlValue, bt) !== canonicalResolvePath(".", at)) {
              return {
                ok: false,
                reason: `paths["${alias}"][${i}] resolution drift: "${bt}" with baseUrl "${baseUrlValue}" != "${at}"`
              };
            }
          }
        }
      } else if (afterPaths != null) {
        return { ok: false, reason: "unexpected compilerOptions.paths introduced during fix" };
      }
      const stripTarget = (obj) => {
        const clone = JSON.parse(JSON.stringify(obj));
        if (clone && clone.compilerOptions && typeof clone.compilerOptions === "object") {
          delete clone.compilerOptions.baseUrl;
          delete clone.compilerOptions.paths;
        }
        return clone;
      };
      if (!deepEqualJson(stripTarget(beforeJson), stripTarget(afterJson))) {
        return { ok: false, reason: "rewritten tsconfig modified unrelated fields" };
      }
      return { ok: true, beforeFindings: beforeEval.findings.length, afterFindings: afterEval.findings.length };
    }
    function fixTsconfigText(rawText, opts = {}) {
      const hasBom = rawText.charCodeAt(0) === 65279;
      const text = hasBom ? rawText.slice(1) : rawText;
      let ast;
      try {
        ast = parseJsoncAst(text);
      } catch (e) {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: `Could not parse JSONC: ${e.message}`
        };
      }
      if (ast.type !== "object") {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: "tsconfig root must be a JSON object"
        };
      }
      const coProps = ast.properties.filter((p) => p.key === "compilerOptions");
      if (coProps.length > 1) {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: "Duplicate compilerOptions keys found; fix manually"
        };
      }
      const coProp = coProps[0];
      if (!coProp || coProp.value.type !== "object") {
        return {
          changed: false,
          verified: true,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          skipped: true,
          reason: "No compilerOptions.baseUrl present"
        };
      }
      const props = coProp.value.properties;
      const baseIndices = [];
      for (let i = 0; i < props.length; i++) {
        if (props[i].key === "baseUrl") baseIndices.push(i);
      }
      if (baseIndices.length === 0) {
        const inheritedBase = opts.inheritedOptions && Object.prototype.hasOwnProperty.call(opts.inheritedOptions, "baseUrl");
        return {
          changed: false,
          verified: true,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          skipped: true,
          reason: inheritedBase ? "baseUrl is inherited via extends; fix the extended base tsconfig directly" : "No compilerOptions.baseUrl present"
        };
      }
      if (baseIndices.length > 1) {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: "Duplicate baseUrl keys in compilerOptions; fix manually"
        };
      }
      const baseIdx = baseIndices[0];
      const baseProp = props[baseIdx];
      if (baseProp.value.type !== "string") {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: "compilerOptions.baseUrl is not a string; cannot safely rebase paths"
        };
      }
      const baseUrlValue = baseProp.value.value;
      const edits = buildPropertyRemovalEdits(text, props, baseIdx);
      const rebasedPaths = [];
      const pathsProp = props.find((p) => p.key === "paths");
      if (pathsProp) {
        if (pathsProp.value.type !== "object") {
          return {
            changed: false,
            verified: false,
            removedBaseUrl: null,
            rebasedPaths: [],
            text: rawText,
            error: "compilerOptions.paths is not an object; cannot safely rebase"
          };
        }
        for (const aliasProp of pathsProp.value.properties) {
          if (aliasProp.value.type !== "array") {
            return {
              changed: false,
              verified: false,
              removedBaseUrl: null,
              rebasedPaths: [],
              text: rawText,
              error: `compilerOptions.paths["${aliasProp.key}"] is not an array; cannot safely rebase`
            };
          }
          for (const el of aliasProp.value.elements) {
            if (el.type !== "string") continue;
            const rebased = rebasePathEntry(baseUrlValue, el.value);
            if (rebased !== el.value) {
              edits.push({ start: el.start, end: el.end, replacement: JSON.stringify(rebased) });
              rebasedPaths.push({ alias: aliasProp.key, from: el.value, to: rebased });
            }
          }
        }
      } else if (opts.inheritedOptions && opts.inheritedOptions.paths) {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: "compilerOptions.paths is inherited via extends while baseUrl is local; rebase paths in the extended config manually"
        };
      }
      let candidate;
      try {
        candidate = applySpanEdits(text, edits);
      } catch (e) {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: e.message
        };
      }
      const verification = verifyTsconfigFix(text, candidate, baseUrlValue, opts);
      if (!verification.ok) {
        return {
          changed: false,
          verified: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          text: rawText,
          error: `Closed-loop verification rejected fix: ${verification.reason}`
        };
      }
      return {
        changed: true,
        verified: true,
        removedBaseUrl: baseUrlValue,
        rebasedPaths,
        text: (hasBom ? "\uFEFF" : "") + candidate,
        error: null
      };
    }
    function readInheritedOptions(tsconfigPath, leafJson) {
      const ext = leafJson && leafJson.extends;
      const extList = Array.isArray(ext) ? ext : ext != null ? [ext] : [];
      let inherited = {};
      for (const e of extList) {
        if (typeof e === "string" && (e.startsWith("./") || e.startsWith("../") || e.startsWith("/"))) {
          let resolved = path2.resolve(path2.dirname(tsconfigPath), e);
          if (!/\.json$/i.test(resolved)) resolved += ".json";
          if (fs2.existsSync(resolved)) {
            const parent = readTsconfig(resolved);
            if (!parent.parseError) inherited = Object.assign({}, inherited, parent.options);
          }
        }
      }
      return inherited;
    }
    function fixTsconfigFile(tsconfigPath, opts = {}) {
      let raw;
      try {
        raw = fs2.readFileSync(tsconfigPath, "utf8");
      } catch (e) {
        return {
          path: tsconfigPath,
          changed: false,
          verified: false,
          wrote: false,
          removedBaseUrl: null,
          rebasedPaths: [],
          error: `Could not read ${tsconfigPath}: ${e.message}`
        };
      }
      let inheritedOptions = {};
      try {
        const leafJson = parseJsonc(raw.charCodeAt(0) === 65279 ? raw.slice(1) : raw);
        inheritedOptions = readInheritedOptions(tsconfigPath, leafJson);
      } catch (_) {
      }
      const res = fixTsconfigText(raw, Object.assign({}, opts, { inheritedOptions }));
      let wrote = false;
      if (res.changed && res.verified && opts.write !== false) {
        fs2.writeFileSync(tsconfigPath, res.text, "utf8");
        wrote = true;
      }
      return Object.assign({ path: tsconfigPath, wrote }, res);
    }
    module2.exports = {
      REMOVED_OPTIONS,
      ADVISORY_RULES,
      DECORATOR_FRAMEWORKS,
      stripComments,
      removeTrailingCommas,
      parseJsonc,
      parseJsoncAst,
      rebasePathEntry,
      verifyTsconfigFix,
      fixTsconfigText,
      fixTsconfigFile,
      locateKey,
      findTsconfig,
      readTsconfig,
      evaluateTsconfig,
      analyzeTsconfigDir,
      HELP_URI,
      TS71_HELP,
      DECORATORS_URI
    };
  }
});

// src/probe.js
var require_probe = __commonJS({
  "src/probe.js"(exports2, module2) {
    "use strict";
    var cp = require("node:child_process");
    var fs2 = require("node:fs");
    var { createRequire } = require("node:module");
    var path2 = require("node:path");
    var semver = require_semver2();
    var { findTsconfig } = require_tsconfig();
    var DEFAULT_TIMEOUT_MS = 6e4;
    var VERSION_TIMEOUT_MS = 5e3;
    function isTs7Semver(v) {
      if (!v || !semver.valid(v)) return false;
      return semver.satisfies(v, ">=7.0.0", { includePrerelease: true }) || semver.major(v) >= 7;
    }
    function toPosix(p) {
      return String(p).split(path2.sep).join("/");
    }
    function normalizeDiagFile(file, baseDir) {
      if (!file) return null;
      const trimmed = String(file).trim();
      if (!trimmed) return null;
      if (baseDir) {
        const abs = path2.isAbsolute(trimmed) ? trimmed : path2.resolve(baseDir, trimmed);
        const rel = path2.relative(baseDir, abs);
        if (rel && !rel.startsWith("..") && !path2.isAbsolute(rel)) {
          return toPosix(rel);
        }
      }
      return toPosix(trimmed);
    }
    function parseDiagnosticLine(rawLine, baseDir) {
      const line = rawLine.trimEnd();
      if (!line) return null;
      const tagRe = /(error|warning|message) TS(\d+):/;
      const tagMatch = tagRe.exec(line);
      if (!tagMatch) return null;
      const category = tagMatch[1];
      const code = `TS${tagMatch[2]}`;
      const message = line.slice(tagMatch.index + tagMatch[0].length).trim();
      const prefix = line.slice(0, tagMatch.index).trimEnd();
      if (!prefix) {
        return { file: null, line: 1, column: 1, category, code, message };
      }
      if (prefix.endsWith("):")) {
        const open = prefix.lastIndexOf("(");
        if (open > 0) {
          const coords = prefix.slice(open + 1, -2).split(",");
          if (coords.length === 2 && /^\d+$/.test(coords[0]) && /^\d+$/.test(coords[1])) {
            return {
              file: normalizeDiagFile(prefix.slice(0, open), baseDir),
              line: Number(coords[0]),
              column: Number(coords[1]),
              category,
              code,
              message
            };
          }
        }
      }
      if (prefix.endsWith("-")) {
        const loc = prefix.slice(0, -1).trimEnd();
        const lastColon = loc.lastIndexOf(":");
        const prevColon = lastColon > 0 ? loc.lastIndexOf(":", lastColon - 1) : -1;
        if (prevColon > 0) {
          const ln = loc.slice(prevColon + 1, lastColon);
          const col = loc.slice(lastColon + 1);
          if (/^\d+$/.test(ln) && /^\d+$/.test(col)) {
            return {
              file: normalizeDiagFile(loc.slice(0, prevColon), baseDir),
              line: Number(ln),
              column: Number(col),
              category,
              code,
              message
            };
          }
        }
      }
      return null;
    }
    function parseTscDiagnostics(output, baseDir) {
      if (!output) return [];
      const diagnostics = [];
      const lines = String(output).split(/\r?\n/);
      for (const rawLine of lines) {
        const parsed = parseDiagnosticLine(rawLine, baseDir);
        if (parsed) diagnostics.push(parsed);
      }
      return diagnostics;
    }
    function diagnosticFingerprint(d) {
      return `${d.file || ""}|${d.line || 0}|${d.column || 0}|${d.category || "error"}|${d.code || ""}|${d.message || ""}`;
    }
    function diffDiagnostics(baseline, target) {
      const baseCounts = /* @__PURE__ */ new Map();
      for (const d of baseline || []) {
        const fp = diagnosticFingerprint(d);
        baseCounts.set(fp, (baseCounts.get(fp) || 0) + 1);
      }
      const added = [];
      const unchanged = [];
      for (const d of target || []) {
        const fp = diagnosticFingerprint(d);
        const n = baseCounts.get(fp) || 0;
        if (n > 0) {
          baseCounts.set(fp, n - 1);
          unchanged.push(d);
        } else {
          added.push(d);
        }
      }
      const targetCounts = /* @__PURE__ */ new Map();
      for (const d of target || []) {
        const fp = diagnosticFingerprint(d);
        targetCounts.set(fp, (targetCounts.get(fp) || 0) + 1);
      }
      const resolved = [];
      for (const d of baseline || []) {
        const fp = diagnosticFingerprint(d);
        const n = targetCounts.get(fp) || 0;
        if (n > 0) {
          targetCounts.set(fp, n - 1);
        } else {
          resolved.push(d);
        }
      }
      return { added, resolved, unchanged };
    }
    function isJsScript(filePath) {
      return /\.(?:[cm]?js)$/i.test(String(filePath || ""));
    }
    function resolveWindowsCmdShim(cmdPath) {
      try {
        const text = fs2.readFileSync(cmdPath, "utf8");
        const marker = "%dp0%\\";
        let idx = text.indexOf(marker);
        while (idx !== -1) {
          const start = idx + marker.length;
          let end = start;
          while (end < text.length && !/[\r\n"\s]/.test(text[end])) end++;
          const rel = text.slice(start, end);
          if (/\.(?:[cm]?js|exe)$/i.test(rel)) {
            const target = path2.resolve(path2.dirname(cmdPath), rel);
            if (fs2.existsSync(target)) return target;
          }
          idx = text.indexOf(marker, end);
        }
      } catch (_) {
      }
      return null;
    }
    function spawnCommand(command, args, opts = {}) {
      const spawnOpts = {
        cwd: opts.cwd,
        encoding: "utf8",
        timeout: opts.timeoutMs || DEFAULT_TIMEOUT_MS,
        windowsHide: true,
        shell: false
      };
      let target = command;
      if (process.platform === "win32" && /\.(?:cmd|bat)$/i.test(target)) {
        const unwrapped = resolveWindowsCmdShim(target);
        if (unwrapped) target = unwrapped;
      }
      if (isJsScript(target)) {
        return cp.spawnSync(process.execPath, [target, ...args], spawnOpts);
      }
      return cp.spawnSync(target, args, spawnOpts);
    }
    function probeBinaryVersion(command, cwd) {
      const run = spawnCommand(command, ["--version"], { cwd, timeoutMs: VERSION_TIMEOUT_MS });
      if (run.error) return { ok: false, version: null, error: run.error.message };
      const text = `${run.stdout || ""}
${run.stderr || ""}`.trim();
      const m = text.match(/Version\s+([0-9]+\.[0-9]+\.[0-9]+[^\s,]*)/i) || text.match(/\b([0-9]+\.[0-9]+\.[0-9]+[^\s,]*)\b/);
      return {
        ok: run.status === 0,
        version: m ? m[1] : null,
        raw: text,
        error: run.status === 0 ? null : text || `exit code ${run.status}`
      };
    }
    function readInstalledPkg(pkgDir) {
      try {
        const p = path2.join(pkgDir, "package.json");
        if (!fs2.existsSync(p)) return null;
        const doc = JSON.parse(fs2.readFileSync(p, "utf8"));
        return doc && typeof doc === "object" ? doc : null;
      } catch (_) {
        return null;
      }
    }
    function resolveBinFromPkg(pkgDir, pkg, preferredNames) {
      if (!pkg || !pkg.bin) return null;
      let rel = null;
      if (typeof pkg.bin === "string") {
        rel = pkg.bin;
      } else if (typeof pkg.bin === "object") {
        for (const name of preferredNames) {
          if (typeof pkg.bin[name] === "string") {
            rel = pkg.bin[name];
            break;
          }
        }
      }
      if (!rel) return null;
      const full = path2.resolve(pkgDir, rel);
      return fs2.existsSync(full) ? full : null;
    }
    function localBinCandidates(dir, binName) {
      const binDir = path2.join(dir, "node_modules", ".bin");
      const names = process.platform === "win32" ? [`${binName}.cmd`, `${binName}.exe`, binName] : [binName];
      return names.map((n) => path2.join(binDir, n)).filter((p) => fs2.existsSync(p));
    }
    function isRunnableSyncModule(mod) {
      if (!mod || typeof mod !== "object") return false;
      if (typeof mod.checkProject === "function") return true;
      return typeof mod.createProgram === "function" && typeof mod.getPreEmitDiagnostics === "function" && typeof mod.readConfigFile === "function" && typeof mod.parseJsonConfigFileContent === "function";
    }
    function uniqueDirs(dir, root) {
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      for (const d of [dir, root]) {
        if (!d) continue;
        const abs = path2.resolve(d);
        if (!seen.has(abs)) {
          seen.add(abs);
          out.push(abs);
        }
      }
      return out;
    }
    function detectProbeRuntime(dir, opts = {}) {
      const dirs = uniqueDirs(dir, opts.root);
      if (opts.probeModule) {
        if (isRunnableSyncModule(opts.probeModule)) {
          return {
            available: true,
            kind: "typescript-sync",
            mod: opts.probeModule,
            source: "injected",
            version: opts.probeModule.version || null
          };
        }
        return {
          available: false,
          explicit: true,
          error: "Provided probeModule does not expose a runnable typescript/sync zero-emit API."
        };
      }
      if (opts.probeBin) {
        const binPath = String(opts.probeBin).trim();
        const isPathLike = binPath.includes("/") || binPath.includes("\\") || binPath.startsWith(".");
        const resolved = isPathLike ? path2.resolve(dir || process.cwd(), binPath) : binPath;
        if (isPathLike && !fs2.existsSync(resolved)) {
          return {
            available: false,
            explicit: true,
            error: `Configured probe binary not found: ${resolved}`
          };
        }
        const ver = probeBinaryVersion(resolved, dir);
        if (!ver.ok && ver.error) {
          return {
            available: false,
            explicit: true,
            error: `Could not execute probe binary "${resolved}": ${ver.error}`
          };
        }
        return {
          available: true,
          kind: "binary",
          name: path2.basename(resolved),
          command: resolved,
          version: ver.version
        };
      }
      if (opts.disableSyncApi !== true) {
        for (const d of dirs) {
          try {
            const localReq = createRequire(path2.join(d, "package.json"));
            const resolved = localReq.resolve("typescript/sync");
            const mod = localReq(resolved);
            if (isRunnableSyncModule(mod)) {
              const tsPkg = readInstalledPkg(path2.join(d, "node_modules", "typescript"));
              return {
                available: true,
                kind: "typescript-sync",
                mod,
                source: resolved,
                version: mod.version || tsPkg && tsPkg.version || null
              };
            }
          } catch (_) {
          }
        }
      }
      for (const d of dirs) {
        const bins = localBinCandidates(d, "tsgo");
        if (bins.length > 0) {
          const ver = probeBinaryVersion(bins[0], d);
          if (ver.ok) {
            return { available: true, kind: "binary", name: "tsgo", command: bins[0], version: ver.version };
          }
        }
        const previewDir = path2.join(d, "node_modules", "@typescript", "native-preview");
        const previewPkg = readInstalledPkg(previewDir);
        const previewBin = resolveBinFromPkg(previewDir, previewPkg, ["tsgo"]);
        if (previewBin) {
          const ver = probeBinaryVersion(previewBin, d);
          if (ver.ok) {
            return {
              available: true,
              kind: "binary",
              name: "tsgo",
              command: previewBin,
              version: ver.version || previewPkg && previewPkg.version || null
            };
          }
        }
      }
      for (const d of dirs) {
        const candidates = [
          path2.join(d, "node_modules", "typescript"),
          path2.join(d, "node_modules", "@typescript", "native")
        ];
        for (const pkgDir of candidates) {
          const pkg = readInstalledPkg(pkgDir);
          if (!pkg || pkg.name !== "typescript" || !isTs7Semver(pkg.version)) continue;
          const bin = resolveBinFromPkg(pkgDir, pkg, ["tsc", "tsgo"]);
          if (bin) {
            return {
              available: true,
              kind: "binary",
              name: path2.basename(bin),
              command: bin,
              version: pkg.version
            };
          }
        }
      }
      if (opts.searchPath !== false) {
        const tsgoVer = probeBinaryVersion("tsgo", dir);
        if (tsgoVer.ok) {
          return { available: true, kind: "binary", name: "tsgo", command: "tsgo", version: tsgoVer.version };
        }
        const tscVer = probeBinaryVersion("tsc", dir);
        if (tscVer.ok && isTs7Semver(tscVer.version)) {
          return { available: true, kind: "binary", name: "tsc", command: "tsc", version: tscVer.version };
        }
      }
      return {
        available: false,
        explicit: false,
        error: "Native TypeScript 7 compiler (typescript/sync, tsgo, or typescript >= 7.0) not found. Install @typescript/native-preview or typescript@^7.1.2, or pass --probe-bin <path>."
      };
    }
    function detectBaselineRuntime(dir, opts = {}) {
      if (opts.baselineBin) {
        const binPath = String(opts.baselineBin).trim();
        const isPathLike = binPath.includes("/") || binPath.includes("\\") || binPath.startsWith(".");
        const resolved = isPathLike ? path2.resolve(dir || process.cwd(), binPath) : binPath;
        if (isPathLike && !fs2.existsSync(resolved)) return null;
        const ver = probeBinaryVersion(resolved, dir);
        return ver.ok ? { kind: "binary", name: path2.basename(resolved), command: resolved, version: ver.version } : null;
      }
      const dirs = uniqueDirs(dir, opts.root);
      for (const d of dirs) {
        const tsDir = path2.join(d, "node_modules", "typescript");
        const pkg = readInstalledPkg(tsDir);
        if (pkg && pkg.version && semver.valid(pkg.version) && !isTs7Semver(pkg.version)) {
          const bin = resolveBinFromPkg(tsDir, pkg, ["tsc"]);
          if (bin) {
            return { kind: "binary", name: "tsc", command: bin, version: pkg.version };
          }
        }
        const shimDir = path2.join(d, "node_modules", "@typescript", "typescript6");
        const shimPkg = readInstalledPkg(shimDir);
        if (shimPkg) {
          const bin = resolveBinFromPkg(shimDir, shimPkg, ["tsc"]);
          if (bin) {
            return { kind: "binary", name: "tsc", command: bin, version: shimPkg.version || null };
          }
        }
      }
      return null;
    }
    function diagCategoryName(cat) {
      if (typeof cat === "string") return cat.toLowerCase();
      if (cat === 0) return "warning";
      if (cat === 1) return "error";
      return "message";
    }
    function flattenSyncMessage(mod, messageText) {
      if (typeof messageText === "string") return messageText;
      if (typeof mod.flattenDiagnosticMessageText === "function") {
        return mod.flattenDiagnosticMessageText(messageText, "\n");
      }
      if (messageText && typeof messageText.messageText === "string") return messageText.messageText;
      return String(messageText || "");
    }
    function normalizeSyncDiagnostic(mod, d, baseDir) {
      let file = null;
      let line = 1;
      let column = 1;
      if (d && d.file && typeof d.file.fileName === "string") {
        file = normalizeDiagFile(d.file.fileName, baseDir);
        if (typeof d.start === "number" && typeof d.file.getLineAndCharacterOfPosition === "function") {
          const lc = d.file.getLineAndCharacterOfPosition(d.start);
          line = lc.line + 1;
          column = lc.character + 1;
        }
      } else if (d && typeof d.file === "string") {
        file = normalizeDiagFile(d.file, baseDir);
        if (typeof d.line === "number") line = d.line;
        if (typeof d.column === "number") column = d.column;
      }
      const codeVal = typeof d.code === "string" && d.code.startsWith("TS") ? d.code : `TS${d.code}`;
      return {
        file,
        line,
        column,
        category: diagCategoryName(d.category),
        code: codeVal,
        message: flattenSyncMessage(mod, d.messageText != null ? d.messageText : d.message).trim()
      };
    }
    function runCompilerProbe(runtime, tsconfigPath, opts = {}) {
      const baseDir = path2.dirname(tsconfigPath);
      if (runtime.kind === "typescript-sync") {
        const mod = runtime.mod;
        try {
          let rawDiags;
          if (typeof mod.checkProject === "function") {
            const res = mod.checkProject(tsconfigPath, { noEmit: true });
            rawDiags = Array.isArray(res) ? res : res && res.diagnostics || [];
          } else {
            const readRes = mod.readConfigFile(tsconfigPath, (p) => fs2.readFileSync(p, "utf8"));
            if (readRes && readRes.error) {
              rawDiags = [readRes.error];
            } else {
              const parsed = mod.parseJsonConfigFileContent(
                readRes.config,
                mod.sys || {
                  useCaseSensitiveFileNames: process.platform !== "win32",
                  readDirectory: () => [],
                  fileExists: (p) => fs2.existsSync(p),
                  readFile: (p) => fs2.readFileSync(p, "utf8")
                },
                baseDir
              );
              const program = mod.createProgram({
                rootNames: parsed.fileNames || [],
                options: Object.assign({}, parsed.options || {}, { noEmit: true })
              });
              rawDiags = (parsed.errors || []).concat(mod.getPreEmitDiagnostics(program) || []);
            }
          }
          const diagnostics2 = rawDiags.map((d) => normalizeSyncDiagnostic(mod, d, baseDir));
          const hasError = diagnostics2.some((d) => d.category === "error");
          return {
            ok: !hasError,
            exitCode: hasError ? 1 : 0,
            diagnostics: diagnostics2,
            version: runtime.version || null,
            error: null
          };
        } catch (e) {
          return {
            ok: false,
            exitCode: 2,
            diagnostics: [],
            version: runtime.version || null,
            error: `typescript/sync probe failed: ${e.message}`
          };
        }
      }
      const args = ["--noEmit", "--pretty", "false", "-p", tsconfigPath];
      const run = spawnCommand(runtime.command, args, {
        cwd: baseDir,
        timeoutMs: opts.timeoutMs || DEFAULT_TIMEOUT_MS
      });
      if (run.error) {
        return {
          ok: false,
          exitCode: null,
          diagnostics: [],
          version: runtime.version || null,
          error: `Failed to spawn ${runtime.command}: ${run.error.message}`
        };
      }
      const combined = `${run.stdout || ""}
${run.stderr || ""}`;
      const diagnostics = parseTscDiagnostics(combined, baseDir);
      return {
        ok: run.status === 0,
        exitCode: run.status,
        diagnostics,
        version: runtime.version || null,
        error: run.status !== 0 && diagnostics.length === 0 ? combined.trim() || `${runtime.command} exited with status ${run.status}` : null
      };
    }
    function probeProject(dir, opts = {}) {
      const tsconfigPath = opts.tsconfigPath || findTsconfig(dir);
      if (!tsconfigPath || !fs2.existsSync(tsconfigPath)) {
        return {
          requested: true,
          ran: false,
          available: false,
          explicitError: false,
          engine: null,
          command: null,
          version: null,
          exitCode: null,
          deltaMode: null,
          diagnostics: [],
          deltaDiagnostics: [],
          resolvedDiagnostics: [],
          unchangedCount: 0,
          baseline: { ran: false, version: null, diagnosticCount: 0 },
          error: "No tsconfig.json found to probe."
        };
      }
      const runtime = detectProbeRuntime(dir, opts);
      if (!runtime.available) {
        return {
          requested: true,
          ran: false,
          available: false,
          explicitError: !!runtime.explicit,
          engine: null,
          command: null,
          version: null,
          exitCode: null,
          deltaMode: null,
          diagnostics: [],
          deltaDiagnostics: [],
          resolvedDiagnostics: [],
          unchangedCount: 0,
          baseline: { ran: false, version: null, diagnosticCount: 0 },
          error: runtime.error
        };
      }
      const targetRun = runCompilerProbe(runtime, tsconfigPath, opts);
      const baselineRuntime = opts.noBaseline ? null : detectBaselineRuntime(dir, opts);
      const sameCommand = baselineRuntime && runtime.command && path2.resolve(baselineRuntime.command) === path2.resolve(runtime.command);
      if (baselineRuntime && !sameCommand) {
        const baseRun = runCompilerProbe(baselineRuntime, tsconfigPath, opts);
        if (!baseRun.error) {
          const diff = diffDiagnostics(baseRun.diagnostics, targetRun.diagnostics);
          return {
            requested: true,
            ran: true,
            available: true,
            explicitError: false,
            engine: runtime.kind,
            command: runtime.command || runtime.source,
            version: runtime.version || targetRun.version,
            exitCode: targetRun.exitCode,
            deltaMode: "differential",
            diagnostics: targetRun.diagnostics,
            deltaDiagnostics: diff.added,
            resolvedDiagnostics: diff.resolved,
            unchangedCount: diff.unchanged.length,
            baseline: {
              ran: true,
              version: baselineRuntime.version || baseRun.version,
              diagnosticCount: baseRun.diagnostics.length
            },
            error: targetRun.error
          };
        }
      }
      return {
        requested: true,
        ran: true,
        available: true,
        explicitError: false,
        engine: runtime.kind,
        command: runtime.command || runtime.source,
        version: runtime.version || targetRun.version,
        exitCode: targetRun.exitCode,
        deltaMode: "target-only",
        diagnostics: targetRun.diagnostics,
        deltaDiagnostics: targetRun.diagnostics,
        resolvedDiagnostics: [],
        unchangedCount: 0,
        baseline: { ran: false, version: null, diagnosticCount: 0 },
        error: targetRun.error
      };
    }
    module2.exports = {
      parseTscDiagnostics,
      diagnosticFingerprint,
      diffDiagnostics,
      detectProbeRuntime,
      detectBaselineRuntime,
      runCompilerProbe,
      probeProject
    };
  }
});

// src/core.js
var require_core = __commonJS({
  "src/core.js"(exports2, module2) {
    "use strict";
    var fs2 = require("node:fs");
    var path2 = require("node:path");
    var semver = require_semver2();
    var dbDoc = require_db();
    var tsconfig = require_tsconfig();
    var probe = require_probe();
    function normalizeDb(doc) {
      if (doc && typeof doc === "object" && doc.packages && typeof doc.packages === "object") {
        return { packages: doc.packages, generatedAt: doc.generatedAt || null };
      }
      return { packages: doc || {}, generatedAt: null };
    }
    var builtinDb = dbDoc.packages;
    var SHIM_PACKAGE = "@typescript/typescript6";
    var SHIM_HELP_URI = "https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/";
    var STALE_DB_DAYS = 60;
    var DEFAULT_TS_TARGET = "7.1.2";
    var UNBOUNDED_PROBE = "9999.9999.9999";
    var PEER_SCAN_MAX_DEPTH = 6;
    var DEP_FIELDS = [
      "dependencies",
      "devDependencies",
      "optionalDependencies",
      "peerDependencies"
    ];
    var OVERRIDE_SOURCES = /* @__PURE__ */ new Set(["overrides", "resolutions", "pnpm.overrides"]);
    function analyzeTypescriptVersion(raw) {
      if (raw == null) return { ts7: false, resolved: null, raw: null, satisfiable: false };
      let spec = String(raw).trim();
      let aliasTarget = null;
      const npmAlias = spec.match(/^npm:(@?[^@]+)@(.+)$/);
      if (npmAlias) {
        aliasTarget = npmAlias[1].trim();
        spec = npmAlias[2].trim();
      } else if (spec.startsWith("npm:")) {
        aliasTarget = spec.slice(4).trim();
        spec = "";
      }
      spec = spec.replace(/^workspace:/, "").trim();
      if (spec === "" || spec === "*") {
        return { ts7: false, resolved: null, raw: String(raw), satisfiable: false, aliasTarget };
      }
      let min = null;
      try {
        min = semver.minVersion(spec);
      } catch (_) {
        min = null;
      }
      if (!min) {
        const coerced = semver.coerce(spec);
        if (coerced) min = coerced;
      }
      if (!min) {
        return { ts7: false, resolved: null, raw: String(raw), satisfiable: false, aliasTarget };
      }
      const resolved = min.version;
      const ts7 = (semver.satisfies(resolved, ">=7.0.0", { includePrerelease: true }) || min.major >= 7) && // Aliased to a package that is not `typescript` (e.g. the TS6 shim) — the
      // range describes THAT package's versions, never TypeScript 7.
      (aliasTarget == null || aliasTarget === "typescript");
      return { ts7, resolved, raw: String(raw), satisfiable: true, aliasTarget };
    }
    function detectShim(deps) {
      for (const [key, value] of Object.entries(deps || {})) {
        if (key === SHIM_PACKAGE) {
          return { present: true, layout: "dependency", key, range: String(value) };
        }
        const m = String(value).match(/^npm:@typescript\/typescript6(?:@(.+))?$/);
        if (m) {
          return { present: true, layout: "alias", key, range: m[1] || null };
        }
      }
      return { present: false, layout: null, key: null, range: null };
    }
    function isTs7Version(v) {
      return semver.satisfies(v, ">=7.0.0", { includePrerelease: true }) || semver.major(v) >= 7;
    }
    function isTs71Version(v) {
      if (!v) return false;
      const p = semver.parse(v, { includePrerelease: true }) || semver.coerce(v, { includePrerelease: true });
      if (!p) return false;
      return semver.satisfies(p.version, ">=7.1.0", { includePrerelease: true }) || p.major > 7 || p.major === 7 && p.minor >= 1;
    }
    function readInstalledTypescript(key, dirs) {
      for (const dir of dirs || []) {
        if (!dir) continue;
        const p = path2.join(dir, "node_modules", ...key.split("/"), "package.json");
        try {
          const m = JSON.parse(fs2.readFileSync(p, "utf8"));
          if (m && typeof m === "object" && m.name === "typescript" && typeof m.version === "string" && semver.valid(m.version)) {
            return { version: m.version };
          }
        } catch (_) {
        }
      }
      return null;
    }
    var LOCKFILES = ["package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock"];
    function nameFromResolved(url) {
      const m = typeof url === "string" ? url.match(/\/(@[^/]+\/[^/]+|[^/@]+)\/-\//) : null;
      return m ? m[1] : null;
    }
    function npmLockTypescript(doc, key) {
      if (doc.packages && typeof doc.packages === "object") {
        const e = doc.packages["node_modules/" + key];
        if (!e || typeof e !== "object" || typeof e.version !== "string") return null;
        const name = e.name || nameFromResolved(e.resolved) || (key === "typescript" ? "typescript" : null);
        return name === "typescript" ? e.version : null;
      }
      if (doc.dependencies && typeof doc.dependencies === "object") {
        const e = doc.dependencies[key];
        if (!e || typeof e !== "object" || typeof e.version !== "string") return null;
        const alias = e.version.match(/^npm:(@?[^@]+)@(.+)$/);
        if (alias) return alias[1] === "typescript" ? alias[2] : null;
        return key === "typescript" ? e.version : null;
      }
      return null;
    }
    function pnpmLockTypescript(text, key) {
      if (key !== "typescript") return null;
      const imp = text.match(/^[ \t]+typescript:[ \t]*\r?\n[ \t]+specifier:.*\r?\n[ \t]+version:[ \t]*([^\s(]+)/m);
      if (imp) return imp[1].replace(/^['"]|['"]$/g, "");
      const seen = /* @__PURE__ */ new Set();
      const re = /^[ \t]{2,}\/?typescript@([0-9][^:\s(]*)/gm;
      let m;
      while (m = re.exec(text)) seen.add(m[1]);
      return seen.size === 1 ? Array.from(seen)[0] : null;
    }
    function yarnLockTypescript(text, key) {
      if (key !== "typescript") return null;
      const lines = text.split(/\r?\n/);
      const seen = /* @__PURE__ */ new Set();
      for (let i = 0; i < lines.length; i++) {
        const head = lines[i];
        if (!head.trim() || /^[ \t#]/.test(head) || !head.trim().endsWith(":")) continue;
        const specs = head.trim().replace(/:$/, "").split(",").map((s) => s.trim().replace(/^["']|["']$/g, ""));
        const isTs = specs.some((s) => /^typescript@/.test(s) && !/^typescript@npm:(?!typescript[@:])/.test(s));
        if (!isTs) continue;
        for (let j = i + 1; j < lines.length && /^[ \t]/.test(lines[j]); j++) {
          const v = lines[j].match(/^[ \t]+version:?[ \t]+["']?([^"'\s]+)["']?[ \t]*$/);
          if (v) {
            seen.add(v[1]);
            break;
          }
        }
      }
      return seen.size === 1 ? Array.from(seen)[0] : null;
    }
    function readLockfileTypescript(key, dirs) {
      for (const dir of dirs || []) {
        if (!dir) continue;
        for (const file of LOCKFILES) {
          let text;
          try {
            text = stripBom(fs2.readFileSync(path2.join(dir, file), "utf8"));
          } catch (_) {
            continue;
          }
          let v = null;
          try {
            if (file === "yarn.lock") v = yarnLockTypescript(text, key);
            else if (file === "pnpm-lock.yaml") v = pnpmLockTypescript(text, key);
            else v = npmLockTypescript(JSON.parse(text), key);
          } catch (_) {
            v = null;
          }
          if (typeof v === "string" && semver.valid(v)) return { version: v, lockfile: file };
        }
      }
      return null;
    }
    function classifyUnresolvableSpec(raw) {
      let s = String(raw == null ? "" : raw).trim();
      const npmAlias = s.match(/^npm:(@?[^@]+)@(.+)$/);
      if (npmAlias) s = npmAlias[2].trim();
      else if (s.startsWith("npm:")) s = "";
      if (/^workspace:/.test(s)) return "workspace protocol spec";
      if (/^catalog:/.test(s)) return "catalog spec";
      if (/^(git|git\+|github:|gitlab:|bitbucket:)/.test(s) || /^https?:/.test(s)) return "git/url spec";
      if (/^(file|link|portal):/.test(s)) return "file spec";
      if (s === "" || s === "*") return "wildcard spec";
      return "dist-tag spec";
    }
    function detectTs7Alias(deps, nmDirs) {
      for (const [key, value] of Object.entries(deps || {})) {
        if (key === "typescript") continue;
        const info = analyzeTypescriptVersion(value);
        if (info.aliasTarget !== "typescript") continue;
        const resolvedAt = readInstalledTypescript(key, nmDirs) || (() => {
          const l = readLockfileTypescript(key, nmDirs);
          return l ? { version: l.version, source: "lockfile" } : null;
        })();
        if (resolvedAt) {
          if (isTs7Version(resolvedAt.version)) {
            return {
              key,
              raw: String(value),
              resolved: resolvedAt.version,
              source: resolvedAt.source || "node_modules"
            };
          }
          continue;
        }
        if (info.ts7) {
          return { key, raw: String(value), resolved: info.resolved, source: "declared" };
        }
      }
      return null;
    }
    function resolveEffectiveVersion(name, declaredSpec, dirs) {
      for (const dir of dirs || []) {
        if (!dir) continue;
        const p = path2.join(dir, "node_modules", ...name.split("/"), "package.json");
        try {
          const v = JSON.parse(fs2.readFileSync(p, "utf8")).version;
          if (typeof v === "string" && semver.valid(v)) {
            return { version: v, source: "node_modules" };
          }
        } catch (_) {
        }
      }
      let spec = String(declaredSpec == null ? "" : declaredSpec).trim();
      const alias = spec.match(/^npm:@?[^@]+@(.+)$/);
      if (alias) spec = alias[1].trim();
      spec = spec.replace(/^workspace:/, "").trim();
      try {
        const min = semver.minVersion(spec);
        if (min) return { version: min.version, source: "declared" };
      } catch (_) {
      }
      return { version: null, source: null };
    }
    function isUnboundedRange(range) {
      try {
        return semver.satisfies(UNBOUNDED_PROBE, range);
      } catch (_) {
        return false;
      }
    }
    function validateTargetTs(targetVersion) {
      const target = String(targetVersion == null ? DEFAULT_TS_TARGET : targetVersion).trim();
      if (!semver.valid(target)) {
        const err = new Error(
          `invalid target TypeScript version "${target}" \u2014 must be an exact semver version like ${DEFAULT_TS_TARGET}`
        );
        err.code = "EBADTARGET";
        throw err;
      }
      return target;
    }
    function scanInstalledPeers(nodeModulesDirs, targetVersion, opts = {}) {
      const target = validateTargetTs(targetVersion);
      const maxDepth = opts.maxDepth == null ? PEER_SCAN_MAX_DEPTH : opts.maxDepth;
      const seen = opts.seen || /* @__PURE__ */ new Set();
      const byKey = /* @__PURE__ */ new Set();
      const findings = [];
      const stats = { treesScanned: 0, packagesInspected: 0, packagesWithTsPeer: 0, skipped: 0 };
      const isDirLike = (e) => e.isDirectory() || e.isSymbolicLink();
      const inspect = (manifest) => {
        const name = typeof manifest.name === "string" && manifest.name ? manifest.name : null;
        if (name === null) return;
        if (name === "typescript" || name === SHIM_PACKAGE) return;
        stats.packagesInspected++;
        const pd = manifest.peerDependencies;
        const range = pd && typeof pd === "object" && typeof pd.typescript === "string" ? pd.typescript : null;
        if (range == null) return;
        stats.packagesWithTsPeer++;
        let excludes;
        try {
          excludes = !semver.satisfies(target, range, { includePrerelease: true });
        } catch (_) {
          return;
        }
        if (!excludes) return;
        if (isUnboundedRange(range)) return;
        const version = typeof manifest.version === "string" && semver.valid(manifest.version) ? manifest.version : null;
        const key = `${name}@${version || "?"}`;
        if (byKey.has(key)) return;
        byKey.add(key);
        const meta = manifest.peerDependenciesMeta;
        const optional = !!(meta && meta.typescript && meta.typescript.optional === true);
        findings.push({ pkg: name, version, range, optional, target });
      };
      const visitPackage = (pkgDir, depth) => {
        let real;
        try {
          real = fs2.realpathSync(pkgDir);
        } catch (_) {
          return;
        }
        if (seen.has(real)) return;
        seen.add(real);
        const manifestPath = path2.join(pkgDir, "package.json");
        if (fs2.existsSync(manifestPath)) {
          try {
            const manifest = JSON.parse(fs2.readFileSync(manifestPath, "utf8"));
            if (manifest && typeof manifest === "object" && !Array.isArray(manifest)) inspect(manifest);
            else stats.skipped++;
          } catch (_) {
            stats.skipped++;
          }
        }
        if (depth < maxDepth) walkNodeModules(path2.join(pkgDir, "node_modules"), depth + 1);
      };
      function walkNodeModules(nmDir, depth) {
        let entries;
        try {
          entries = fs2.readdirSync(nmDir, { withFileTypes: true });
        } catch (_) {
          return;
        }
        for (const e of entries) {
          if (!isDirLike(e)) continue;
          if (e.name === ".pnpm") {
            if (depth >= maxDepth) continue;
            let stores;
            try {
              stores = fs2.readdirSync(path2.join(nmDir, ".pnpm"), { withFileTypes: true });
            } catch (_) {
              continue;
            }
            for (const s of stores) {
              if (isDirLike(s)) walkNodeModules(path2.join(nmDir, ".pnpm", s.name, "node_modules"), depth + 1);
            }
            continue;
          }
          if (e.name.startsWith(".")) continue;
          if (e.name.startsWith("@")) {
            let scoped;
            try {
              scoped = fs2.readdirSync(path2.join(nmDir, e.name), { withFileTypes: true });
            } catch (_) {
              continue;
            }
            for (const s of scoped) {
              if (isDirLike(s)) visitPackage(path2.join(nmDir, e.name, s.name), depth);
            }
          } else {
            visitPackage(path2.join(nmDir, e.name), depth);
          }
        }
      }
      let ran = false;
      for (const dir of nodeModulesDirs || []) {
        if (!dir) continue;
        const nm = path2.join(dir, "node_modules");
        let st;
        try {
          st = fs2.statSync(nm);
        } catch (_) {
          continue;
        }
        if (!st.isDirectory()) continue;
        ran = true;
        stats.treesScanned++;
        walkNodeModules(nm, 0);
      }
      findings.sort(
        (a, b) => a.pkg.localeCompare(b.pkg) || String(a.version).localeCompare(String(b.version))
      );
      return Object.assign({ ran, target, findings }, stats);
    }
    function readOverrideTypescript(pkg) {
      const sources = [
        ["overrides", pkg.overrides],
        ["resolutions", pkg.resolutions],
        ["pnpm.overrides", pkg.pnpm && pkg.pnpm.overrides]
      ];
      for (const [name, obj] of sources) {
        if (obj && typeof obj === "object" && typeof obj.typescript === "string") {
          return { raw: obj.typescript, source: name };
        }
      }
      return null;
    }
    function getTypescriptSpec(pkg) {
      const override = readOverrideTypescript(pkg);
      if (override) return override;
      for (const field of DEP_FIELDS) {
        const deps = pkg[field];
        if (deps && typeof deps === "object" && typeof deps.typescript === "string") {
          return { raw: deps.typescript, source: field };
        }
      }
      return { raw: null, source: null };
    }
    function mergeDeps(pkg) {
      return Object.assign(
        {},
        pkg.peerDependencies || {},
        pkg.optionalDependencies || {},
        pkg.devDependencies || {},
        pkg.dependencies || {}
      );
    }
    function stripBom(text) {
      return text.charCodeAt(0) === 65279 ? text.slice(1) : text;
    }
    function readPackageJson(dir) {
      const pkgPath = path2.join(dir, "package.json");
      if (!fs2.existsSync(pkgPath)) {
        const err = new Error(`No package.json found in ${path2.resolve(dir)}`);
        err.code = "ENOPKG";
        throw err;
      }
      let text;
      try {
        text = fs2.readFileSync(pkgPath, "utf8");
      } catch (e) {
        const err = new Error(`Could not read ${pkgPath}: ${e.message}`);
        err.code = "EREADPKG";
        throw err;
      }
      try {
        return { pkg: JSON.parse(stripBom(text)), pkgPath };
      } catch (e) {
        const err = new Error(`Invalid JSON in ${pkgPath}: ${e.message}`);
        err.code = "EBADPKG";
        throw err;
      }
    }
    function loadConfig(dir) {
      const cfgPath = path2.join(dir, ".ts7guardrc.json");
      if (!fs2.existsSync(cfgPath)) return {};
      let cfg;
      try {
        cfg = JSON.parse(stripBom(fs2.readFileSync(cfgPath, "utf8")));
      } catch (e) {
        const err = new Error(`Invalid JSON in ${cfgPath}: ${e.message}`);
        err.code = "EBADCONFIG";
        throw err;
      }
      if (cfg == null || typeof cfg !== "object" || Array.isArray(cfg)) {
        const err = new Error(`${cfgPath} must contain a JSON object`);
        err.code = "EBADCONFIG";
        throw err;
      }
      return cfg;
    }
    function analyze(pkg, opts = {}) {
      const base = normalizeDb(opts.db || dbDoc);
      const database = opts.extraDb ? Object.assign({}, base.packages, opts.extraDb) : base.packages;
      const ignore = new Set(opts.ignore || []);
      const deps = mergeDeps(pkg);
      let tsSpec = getTypescriptSpec(pkg);
      const inheritedSpec = tsSpec.raw == null && opts.rootSpec && opts.rootSpec.raw != null ? opts.rootSpec : null;
      if (inheritedSpec) tsSpec = { raw: inheritedSpec.raw, source: inheritedSpec.source };
      const tsInfo = analyzeTypescriptVersion(tsSpec.raw);
      const nmDirs = opts.nodeModulesDirs || [];
      const shim = detectShim(deps);
      const ts7Alias = detectTs7Alias(deps, nmDirs);
      const tsIsShimAlias = tsInfo.aliasTarget === SHIM_PACKAGE;
      let tsEffective = { version: null, source: null };
      let tsUndetermined = null;
      const tsKeyIsTypescript = tsInfo.aliasTarget == null || tsInfo.aliasTarget === "typescript";
      let tsLockfile = null;
      if (!tsIsShimAlias) {
        const installed = readInstalledTypescript("typescript", nmDirs);
        const locked = installed ? null : readLockfileTypescript("typescript", nmDirs);
        if (installed) {
          tsEffective = { version: installed.version, source: "node_modules" };
        } else if (locked) {
          tsEffective = { version: locked.version, source: "lockfile" };
          tsLockfile = locked.lockfile;
        } else if (tsKeyIsTypescript && tsInfo.satisfiable) {
          tsEffective = {
            version: tsInfo.resolved,
            source: OVERRIDE_SOURCES.has(tsSpec.source) ? "override" : "declared"
          };
        } else if (tsKeyIsTypescript && tsSpec.raw != null) {
          tsUndetermined = {
            spec: String(tsSpec.raw),
            reason: `${classifyUnresolvableSpec(tsSpec.raw)} and no installed typescript`
          };
        }
      }
      const tsEffectiveTs7 = tsEffective.version != null && isTs7Version(tsEffective.version);
      const tsEffectiveTs71 = tsEffective.version != null && isTs71Version(tsEffective.version);
      const ts7 = tsEffectiveTs7 || !!ts7Alias;
      const ts71 = tsEffectiveTs71 || !!ts7Alias && isTs71Version(ts7Alias.resolved);
      const assumedTs7 = !ts7 && !!tsUndetermined && opts.strictUndetermined === true;
      const conflicts = [];
      const notices = [];
      const ignored = [];
      for (const key of Object.keys(deps)) {
        if (key === "typescript") continue;
        if (key === SHIM_PACKAGE) continue;
        if (ts7Alias && key === ts7Alias.key) continue;
        if (!Object.prototype.hasOwnProperty.call(database, key)) continue;
        const dbe = database[key];
        const eff = resolveEffectiveVersion(key, deps[key], nmDirs);
        const entry = {
          pkg: key,
          version: String(deps[key]),
          effectiveVersion: eff.version,
          effectiveSource: eff.source,
          reason: dbe.reason,
          fix: dbe.fix
        };
        if (ignore.has(key)) {
          ignored.push(entry);
          continue;
        }
        if (dbe.ts7Ready && eff.version && semver.satisfies(eff.version, dbe.ts7Ready, { includePrerelease: true })) {
          let since = null;
          try {
            const m = semver.minVersion(dbe.ts7Ready);
            since = m ? m.version : null;
          } catch (_) {
          }
          notices.push(
            Object.assign({}, entry, {
              severity: "notice",
              ts7Ready: dbe.ts7Ready,
              readySince: since,
              source: dbe.source || null,
              checkedAt: dbe.checkedAt || null
            })
          );
          continue;
        }
        if (dbe.ts7Status === "partial") {
          entry.severity = "warning";
          entry.partial = true;
          entry.source = dbe.source || null;
        } else if (!ts7 && !assumedTs7) {
          entry.severity = "warning";
        } else if (shim.present || tsIsShimAlias) {
          entry.severity = "warning";
          entry.downgradedByShim = true;
        } else {
          entry.severity = "conflict";
        }
        conflicts.push(entry);
      }
      conflicts.sort((a, b) => a.pkg.localeCompare(b.pkg));
      notices.sort((a, b) => a.pkg.localeCompare(b.pkg));
      ignored.sort((a, b) => a.pkg.localeCompare(b.pkg));
      let peerScan = {
        ran: false,
        disabled: opts.peers === false,
        target: null,
        treesScanned: 0,
        packagesInspected: 0,
        packagesWithTsPeer: 0,
        skipped: 0
      };
      const peerFindings = [];
      if (opts.peers !== false) {
        const scan = scanInstalledPeers(nmDirs, opts.targetTs, { seen: opts.peerSeen });
        peerScan = {
          ran: scan.ran,
          disabled: false,
          target: scan.target,
          treesScanned: scan.treesScanned,
          packagesInspected: scan.packagesInspected,
          packagesWithTsPeer: scan.packagesWithTsPeer,
          skipped: scan.skipped
        };
        const curated = new Set(
          conflicts.map((e) => e.pkg).concat(notices.map((e) => e.pkg), ignored.map((e) => e.pkg))
        );
        for (const f of scan.findings) {
          if (curated.has(f.pkg)) continue;
          if (ignore.has(f.pkg)) continue;
          peerFindings.push(
            Object.assign({}, f, {
              // A bounded peer range excluding the target proves an install-time
              // peer conflict, not a runtime crash (pnpm/yarn/--legacy-peer-deps
              // install through it) — warning by default, conflict on --strict-peers.
              severity: opts.strictPeers ? "conflict" : "warning"
            })
          );
        }
      }
      const result = {
        ts7,
        ts71,
        typescript: {
          raw: tsInfo.raw,
          resolved: tsInfo.resolved,
          satisfiable: tsInfo.satisfiable,
          source: tsSpec.source,
          effectiveVersion: tsEffective.version,
          effectiveSource: tsEffective.source,
          effectiveTs7: tsEffectiveTs7,
          effectiveTs71: tsEffectiveTs71,
          lockfile: tsLockfile,
          inherited: !!inheritedSpec,
          undetermined: tsUndetermined,
          assumedTs7,
          aliasTarget: tsInfo.aliasTarget || null,
          shimAlias: tsIsShimAlias,
          ts7Alias: ts7Alias ? {
            key: ts7Alias.key,
            raw: ts7Alias.raw,
            resolved: ts7Alias.resolved,
            source: ts7Alias.source
          } : null
        },
        shim: shim.present || tsIsShimAlias ? {
          present: true,
          layout: shim.present ? shim.layout : "alias",
          key: shim.present ? shim.key : "typescript",
          range: shim.present ? shim.range : tsInfo.resolved,
          helpUri: SHIM_HELP_URI
        } : { present: false, layout: null, key: null, range: null, helpUri: SHIM_HELP_URI },
        dbStale: dbStaleness(base.generatedAt, opts.now),
        conflicts,
        notices,
        ignored,
        peerFindings,
        peerScan,
        name: pkg.name,
        tsconfig: { present: false, path: null, absPath: null, target: null, findings: [], parseError: null, unresolvedExtends: [] },
        risks: []
      };
      return finalize(result);
    }
    function dbStaleness(generatedAt, now) {
      if (!generatedAt) return { stale: false, generatedAt: null, days: null };
      const t = Date.parse(generatedAt);
      if (Number.isNaN(t)) return { stale: false, generatedAt, days: null };
      const days = Math.floor(((now == null ? Date.now() : now) - t) / 864e5);
      return { stale: days > STALE_DB_DAYS, generatedAt, days };
    }
    function finalize(result) {
      const tsFindings = result.tsconfig && result.tsconfig.findings || [];
      const sev = (c) => c.severity || (result.ts7 ? "conflict" : "warning");
      const peers = result.peerFindings || [];
      const activeDep = result.conflicts.filter((c) => sev(c) === "conflict").length;
      const activeTsconfig = tsFindings.filter((f) => f.severity === "conflict").length;
      const activePeer = peers.filter((p) => p.severity === "conflict").length;
      const probeDelta = result.probe && result.probe.ran && result.probe.deltaDiagnostics || [];
      const activeProbe = probeDelta.filter((d) => d.category === "error").length;
      result.probeDeltaCount = probeDelta.length;
      result.activeConflictCount = activeDep + activeTsconfig + activePeer + activeProbe;
      result.hasActiveConflict = result.activeConflictCount > 0;
      result.warningCount = result.conflicts.filter((c) => sev(c) === "warning").length + tsFindings.filter((f) => f.severity === "warning").length + peers.filter((p) => p.severity === "warning").length + probeDelta.filter((d) => d.category === "warning").length;
      result.peerFindingCount = peers.length;
      result.noticeCount = (result.notices || []).length;
      result.advisoryCount = (result.risks || []).length;
      return result;
    }
    function analyzeDir(dir, opts = {}) {
      const { pkg, pkgPath } = readPackageJson(dir);
      const nmDirs = [dir];
      let rootSpec = null;
      if (opts.root && path2.resolve(opts.root) !== path2.resolve(dir)) {
        nmDirs.push(opts.root);
        try {
          rootSpec = getTypescriptSpec(readPackageJson(opts.root).pkg);
        } catch (_) {
        }
      }
      const result = analyze(pkg, Object.assign({ nodeModulesDirs: nmDirs, rootSpec }, opts));
      result.pkgPath = pkgPath;
      result.dir = dir;
      if (opts.tsconfig !== false) {
        const deps = mergeDeps(pkg);
        const resolvedVersion = result.typescript.effectiveVersion || result.typescript.ts7Alias && result.typescript.ts7Alias.resolved || null;
        const explicitTarget = opts.targetTs != null ? validateTargetTs(opts.targetTs) : null;
        const tsVersionForConfig = explicitTarget || resolvedVersion;
        const ts7ForConfig = explicitTarget ? isTs7Version(explicitTarget) : result.ts7 || result.typescript.assumedTs7;
        const ts71ForConfig = tsVersionForConfig ? isTs71Version(tsVersionForConfig) : false;
        const ts = tsconfig.analyzeTsconfigDir(dir, {
          ts7: ts7ForConfig,
          ts71: ts71ForConfig,
          tsVersion: tsVersionForConfig,
          deps,
          root: dir
        });
        result.tsconfig = {
          present: ts.present,
          path: ts.path,
          absPath: ts.absPath,
          target: explicitTarget,
          findings: ts.findings,
          parseError: ts.parseError,
          unresolvedExtends: ts.unresolvedExtends
        };
        result.risks = ts.advisories || [];
      }
      if (opts.probe) {
        result.probe = probe.probeProject(dir, {
          root: opts.root,
          tsconfigPath: result.tsconfig && result.tsconfig.absPath ? result.tsconfig.absPath : void 0,
          probeBin: opts.probeBin,
          baselineBin: opts.baselineBin,
          probeModule: opts.probeModule,
          searchPath: opts.probeSearchPath,
          noBaseline: opts.probeNoBaseline,
          timeoutMs: opts.probeTimeoutMs
        });
      }
      return finalize(result);
    }
    var DEFAULT_SKIP_DIRS = /* @__PURE__ */ new Set([
      "node_modules",
      ".git",
      ".hg",
      ".svn",
      "bower_components",
      ".yarn",
      "dist",
      "build",
      "out",
      "coverage",
      ".next",
      ".nuxt",
      ".svelte-kit"
    ]);
    function findPackageDirs(root, opts = {}) {
      const maxDepth = opts.maxDepth == null ? 8 : opts.maxDepth;
      const skip = opts.skip || DEFAULT_SKIP_DIRS;
      const found = [];
      function walk(dir, depth) {
        let entries;
        try {
          entries = fs2.readdirSync(dir, { withFileTypes: true });
        } catch (_) {
          return;
        }
        if (entries.some((e) => e.isFile() && e.name === "package.json")) {
          found.push(dir);
        }
        if (depth >= maxDepth) return;
        const subdirs = entries.filter((e) => e.isDirectory() && !skip.has(e.name) && !e.name.startsWith(".")).map((e) => e.name).sort();
        for (const name of subdirs) {
          walk(path2.join(dir, name), depth + 1);
        }
      }
      walk(root, 0);
      found.sort();
      return found;
    }
    function analyzeMany(dirs, opts = {}) {
      const results = [];
      if (opts.peers !== false && !opts.peerSeen) {
        opts = Object.assign({}, opts, { peerSeen: /* @__PURE__ */ new Set() });
      }
      for (const dir of dirs) {
        try {
          results.push(analyzeDir(dir, opts));
        } catch (e) {
          results.push({ dir, error: e.message, conflicts: [], ignored: [], ts7: false });
        }
      }
      const tsFindings = (r) => r.tsconfig && r.tsconfig.findings || [];
      const summary = {
        packagesScanned: results.length,
        packagesWithConflicts: results.filter(
          (r) => r.conflicts && r.conflicts.length > 0 || tsFindings(r).length > 0 || r.peerFindings && r.peerFindings.length > 0 || r.probeDeltaCount && r.probeDeltaCount > 0
        ).length,
        activeConflictPackages: results.filter((r) => r.hasActiveConflict).length,
        totalConflicts: results.reduce((n, r) => n + (r.conflicts ? r.conflicts.length : 0), 0),
        totalTsconfigFindings: results.reduce((n, r) => n + tsFindings(r).length, 0),
        totalPeerFindings: results.reduce(
          (n, r) => n + (r.peerFindings && r.peerFindings.length || 0),
          0
        ),
        totalProbeDelta: results.reduce((n, r) => n + (r.probeDeltaCount || 0), 0),
        peerScanRan: results.some((r) => r.peerScan && r.peerScan.ran),
        undeterminedPackages: results.filter((r) => r.typescript && r.typescript.undetermined).length,
        totalAdvisories: results.reduce((n, r) => n + (r.risks && r.risks.length || 0), 0),
        totalNotices: results.reduce((n, r) => n + (r.notices && r.notices.length || 0), 0),
        shimDetected: results.some((r) => r.shim && r.shim.present),
        errors: results.filter((r) => r.error).length
      };
      return { results, summary };
    }
    function exitCodeFor(result, mode) {
      if (mode === "fail" && result.hasActiveConflict) return 1;
      return 0;
    }
    function exitCodeForMany(agg, mode) {
      if (mode === "fail" && agg.summary.activeConflictPackages > 0) return 1;
      return 0;
    }
    module2.exports = {
      db: builtinDb,
      builtinDb,
      dbDoc,
      normalizeDb,
      dbStaleness,
      SHIM_PACKAGE,
      STALE_DB_DAYS,
      tsconfig,
      probe,
      probeProject: probe.probeProject,
      fixTsconfigText: tsconfig.fixTsconfigText,
      fixTsconfigFile: tsconfig.fixTsconfigFile,
      analyze,
      analyzeDir,
      analyzeMany,
      finalize,
      analyzeTypescriptVersion,
      detectShim,
      detectTs7Alias,
      isTs7Version,
      isTs71Version,
      readInstalledTypescript,
      readLockfileTypescript,
      classifyUnresolvableSpec,
      scanInstalledPeers,
      isUnboundedRange,
      DEFAULT_TS_TARGET,
      resolveEffectiveVersion,
      getTypescriptSpec,
      readOverrideTypescript,
      readPackageJson,
      loadConfig,
      mergeDeps,
      findPackageDirs,
      exitCodeFor,
      exitCodeForMany,
      DEFAULT_SKIP_DIRS
    };
  }
});

// src/report.js
var require_report = __commonJS({
  "src/report.js"(exports2, module2) {
    "use strict";
    var semver = require_semver2();
    var TITLE = "=== TypeScript 7.0 / tsgo Readiness ===";
    function majorMinorLabel(version, fallback = "7.0") {
      const p = version ? semver.coerce(version) : null;
      return p ? `${p.major}.${p.minor}` : fallback;
    }
    function statusOf(result) {
      if (result.hasActiveConflict) return "conflict";
      if (result.warningCount > 0) return "warning";
      if (result.advisoryCount > 0) return "advisory";
      if (result.noticeCount > 0) return "notice";
      if (result.typescript && result.typescript.undetermined) return "undetermined";
      return "clean";
    }
    function depSeverity(conf, result) {
      return conf.severity || (result.ts7 ? "conflict" : "warning");
    }
    function peerText2(p) {
      const label = p.severity === "conflict" ? "CONFLICT" : "WARNING";
      const opt = p.optional ? " (optional peer \u2014 lower confidence; an optional peer does not always block an install)" : "";
      return `${label}: ${p.pkg}${p.version ? ` ${p.version}` : ""} \u2014 declares peerDependencies.typescript "${p.range}", which excludes ${p.target}${opt}`;
    }
    var PEER_NOT_RUN = "[installed tree]  not run \u2014 no node_modules found; run npm install for full coverage";
    function tsLabelOf(r) {
      const t = r && r.typescript || {};
      if (t.undetermined) return `${t.raw} \u2014 undetermined`;
      return t.raw || "n/a";
    }
    function noticeText(n) {
      const meta = [];
      if (n.source) meta.push(`source: ${n.source}`);
      if (n.checkedAt) meta.push(`checked ${n.checkedAt}`);
      const suffix = meta.length ? ` (${meta.join(", ")})` : "";
      return `NOTICE: ${n.pkg} ${n.effectiveVersion} \u2014 TS7 supported since ${n.readySince || n.ts7Ready}${suffix}`;
    }
    function humanReport2(result, opts = {}) {
      const c = makeColors(!!opts.color);
      const lines = [];
      lines.push(c.bold(TITLE));
      const ts = result.typescript || {};
      const tsRaw = ts.raw;
      const installed = ts.effectiveSource === "node_modules";
      const fromLock = ts.effectiveSource === "lockfile";
      const srcMeta = [];
      if (installed) srcMeta.push("installed");
      if (fromLock) srcMeta.push(`locked in ${ts.lockfile}`);
      if (ts.source && ts.source !== "dependencies") srcMeta.push(`via ${ts.source}`);
      if (ts.inherited) srcMeta.push("inherited from the repo root");
      const srcNote = srcMeta.length ? c.dim(` (${srcMeta.join(", ")})`) : "";
      const exact = installed || fromLock;
      if (ts.shimAlias) {
        lines.push(
          "  " + c.green(`typescript ${tsRaw} \u2192 TS6 API shim (@typescript/typescript6)`) + c.dim(" \u2014 Compiler-API consumers resolve the TypeScript 6 API") + srcNote
        );
      } else if (ts.undetermined) {
        lines.push(
          "  " + c.yellow(
            `typescript ${tsRaw} \u2192 undetermined: ${ts.undetermined.reason}; run npm install for a definite answer`
          )
        );
        if (ts.assumedTs7) {
          lines.push(
            "    " + c.yellow("--strict-undetermined: treated as TypeScript 7.0, so conflicts fail the build")
          );
        }
      } else if (tsRaw == null && ts.effectiveVersion == null) {
        lines.push(c.dim("  typescript: not a direct dependency"));
      } else if (ts.effectiveTs7) {
        const label = exact ? `TypeScript ${ts.effectiveVersion} detected` : `TypeScript ${majorMinorLabel(ts.effectiveVersion)} detected`;
        lines.push("  " + c.red(`typescript ${tsRaw == null ? "(not declared)" : tsRaw} \u2192 ${label}`) + srcNote);
      } else {
        const label = exact && ts.effectiveVersion ? `TypeScript ${ts.effectiveVersion} (pre-7.0)` : "TypeScript 6.x (pre-7.0)";
        lines.push("  " + c.green(`typescript ${tsRaw == null ? "(not declared)" : tsRaw} \u2192 ${label}`) + srcNote);
      }
      if (ts.ts7Alias) {
        lines.push(
          "  " + c.red(
            `TypeScript ${majorMinorLabel(ts.ts7Alias.resolved)} detected via "${ts.ts7Alias.key}": ${ts.ts7Alias.raw}` + (ts.ts7Alias.source === "node_modules" ? ` (installed ${ts.ts7Alias.resolved})` : "")
          )
        );
      }
      if (result.shim && result.shim.present) {
        lines.push(
          "  " + c.green(
            `\u2713 TS6 API shim present (@typescript/typescript6${result.shim.layout === "alias" ? ", aliased" : ""}) \u2014 Compiler-API conflicts downgraded to warnings`
          )
        );
        lines.push("    " + c.dim(`see ${result.shim.helpUri}`));
      }
      const tsFindings = result.tsconfig && result.tsconfig.findings || [];
      const risks = result.risks || [];
      const notices = result.notices || [];
      const peers = result.peerFindings || [];
      const peerScan = result.peerScan || null;
      const peerNotRun = !!(peerScan && !peerScan.disabled && !peerScan.ran);
      const probeRes = result.probe || null;
      const probeDelta = probeRes && probeRes.ran && probeRes.deltaDiagnostics || [];
      const nothing = result.conflicts.length === 0 && tsFindings.length === 0 && risks.length === 0 && notices.length === 0 && peers.length === 0 && !probeRes && !result.tsconfigFix;
      if (result.tsconfig && result.tsconfig.parseError) {
        lines.push("  " + c.yellow(`tsconfig.json: could not parse (${result.tsconfig.parseError})`));
      }
      if (result.tsconfigFix) {
        appendTsconfigFix(lines, result.tsconfigFix, c);
      }
      if (nothing) {
        lines.push("");
        lines.push(
          ts.undetermined ? c.yellow("  \u2713 No TypeScript 7.0 / tsgo readiness issues found in what could be checked.") : c.green("  \u2713 No TypeScript 7.0 / tsgo readiness issues found.")
        );
        if (peerNotRun) {
          lines.push("  " + c.yellow(PEER_NOT_RUN));
        }
        appendStaleDb(lines, result, c);
        appendIgnored(lines, result, c);
        return lines;
      }
      if (result.conflicts.length > 0 || notices.length > 0) {
        lines.push("");
        lines.push(c.bold("  [dependencies]"));
        for (const conf of result.conflicts) {
          const sev = depSeverity(conf, result);
          if (sev === "conflict") {
            lines.push("  " + c.red(`CONFLICT: ${conf.pkg} \u2014 ${conf.reason}`));
            lines.push("    " + c.yellow(`Fix: ${conf.fix}`));
          } else if (conf.downgradedByShim) {
            lines.push(
              "  " + c.yellow(
                `WARNING: ${conf.pkg} \u2014 ${conf.reason} (downgraded: TS6 API shim present)`
              )
            );
            lines.push("    " + c.dim(`Fix: ${conf.fix}`));
          } else if (conf.partial) {
            lines.push(
              "  " + c.yellow(
                `WARNING: ${conf.pkg}${conf.effectiveVersion ? " " + conf.effectiveVersion : ""} \u2014 partial TypeScript 7 support${conf.source ? ` (source: ${conf.source})` : ""}`
              )
            );
            lines.push("    " + c.dim(`Reason: ${conf.reason}`));
            lines.push("    " + c.dim(`Fix: ${conf.fix}`));
          } else {
            lines.push(
              "  " + c.yellow(
                `WARNING: ${conf.pkg} will break when typescript is upgraded to ^7 \u2014 plan migration now.`
              )
            );
            lines.push("    " + c.dim(`Reason: ${conf.reason}`));
            lines.push("    " + c.dim(`Fix: ${conf.fix}`));
          }
        }
        for (const n of notices) {
          lines.push("  " + c.green(noticeText(n)));
        }
      }
      if (peers.length > 0) {
        lines.push("");
        lines.push(c.bold("  [installed tree]") + c.dim(`  (target: typescript ${peerScan ? peerScan.target : ""})`));
        for (const p of peers) {
          lines.push("  " + (p.severity === "conflict" ? c.red(peerText2(p)) : c.yellow(peerText2(p))));
        }
      } else if (peerNotRun) {
        lines.push("");
        lines.push("  " + c.yellow(PEER_NOT_RUN));
      }
      if (tsFindings.length > 0) {
        lines.push("");
        const tsTargetNote = result.tsconfig && result.tsconfig.target ? c.dim(`  (target: typescript ${result.tsconfig.target})`) : "";
        lines.push(c.bold("  [tsconfig.json]") + tsTargetNote);
        for (const f of tsFindings) {
          const loc = c.dim(` (${f.file}:${f.line})`);
          if (f.severity === "conflict") {
            lines.push("  " + c.red(`CONFLICT: ${f.option} \u2014 ${f.title}`) + loc);
          } else {
            const note = f.warningNote !== void 0 ? f.warningNote : " (breaks on upgrade to ^7)";
            lines.push("  " + c.yellow(`WARNING: ${f.option} \u2014 ${f.title}${note}`) + loc);
          }
          lines.push("    " + c.dim(`Reason: ${f.reason}`));
          lines.push("    " + c.yellow(`Fix: ${f.fix}`));
        }
      }
      if (risks.length > 0) {
        lines.push("");
        lines.push(c.bold("  [advisories]") + c.dim("  (behavioural risks \u2014 do not fail the build)"));
        for (const r of risks) {
          const loc = r.file ? c.dim(` (${r.file}:${r.line})`) : "";
          lines.push("  " + c.cyan(`ADVISORY: ${r.title}`) + loc);
          lines.push("    " + c.dim(`${r.reason}`));
          lines.push("    " + c.dim(`Fix: ${r.fix}`));
        }
      }
      if (probeRes) {
        lines.push("");
        if (!probeRes.ran) {
          lines.push(c.bold("  [tsgo probe]"));
          lines.push("  " + c.yellow(`not run (unavailable): ${probeRes.error}`));
        } else {
          const engineLabel = probeRes.version ? `${probeRes.engine} ${probeRes.version}` : probeRes.engine;
          const modeLabel = probeRes.deltaMode === "differential" && probeRes.baseline && probeRes.baseline.version ? `differential vs tsc ${probeRes.baseline.version}` : probeRes.deltaMode || "target-only";
          lines.push(c.bold("  [tsgo probe]") + c.dim(`  (${engineLabel}, ${modeLabel})`));
          if (probeRes.error) {
            lines.push("  " + c.yellow(`probe warning: ${probeRes.error}`));
          } else if (probeDelta.length === 0) {
            lines.push("  " + c.green("OK: 0 new TS 7.x delta diagnostics (zero-emit check passed)."));
          } else {
            for (const d of probeDelta) {
              const loc = d.file ? `${d.file}:${d.line}:${d.column}` : "tsconfig.json";
              const tag = d.category === "error" ? "CONFLICT" : "WARNING";
              const msg = `${tag}: ${d.code} (${loc}) - ${d.message}`;
              lines.push("  " + (d.category === "error" ? c.red(msg) : c.yellow(msg)));
            }
          }
        }
      }
      lines.push("");
      const parts = [];
      if (result.activeConflictCount > 0) parts.push(`${result.activeConflictCount} conflict(s)`);
      if (result.warningCount > 0) parts.push(`${result.warningCount} warning(s)`);
      if (result.noticeCount > 0) parts.push(`${result.noticeCount} notice(s)`);
      if (result.advisoryCount > 0) parts.push(`${result.advisoryCount} advisory(ies)`);
      if (parts.length === 0) {
        lines.push(
          ts.undetermined ? c.yellow("  \u2713 No TypeScript 7.0 / tsgo readiness issues found in what could be checked.") : c.green("  \u2713 No TypeScript 7.0 / tsgo readiness issues found.")
        );
        appendStaleDb(lines, result, c);
        appendIgnored(lines, result, c);
        return lines;
      }
      const summary = `  ${parts.join(" \xB7 ")}`;
      const peerWarnings = peers.filter((p) => p.severity === "warning").length;
      if (result.hasActiveConflict) {
        lines.push(c.red(summary + " \u2014 type-checking/builds will break under TypeScript 7."));
      } else if (peerWarnings > 0 && result.warningCount === peerWarnings) {
        lines.push(c.yellow(summary + " \u2014 these will not resolve against TypeScript 7."));
      } else if (result.warningCount > 0 && result.shim && result.shim.present) {
        lines.push(
          c.yellow(summary + " \u2014 the TS6 API shim keeps Compiler-API tools working; nothing is build-breaking.")
        );
      } else if (result.warningCount > 0 && result.ts7) {
        lines.push(c.yellow(summary + " \u2014 nothing is build-breaking yet; review the warnings."));
      } else if (result.warningCount > 0 && ts.undetermined) {
        lines.push(
          c.yellow(
            summary + " \u2014 the TypeScript version is undetermined; nothing failed, but these break once TypeScript 7 is installed."
          )
        );
      } else if (result.warningCount > 0) {
        lines.push(
          c.yellow(summary + " \u2014 you are on TypeScript 6.x today, so nothing is broken yet.")
        );
      } else if (result.advisoryCount > 0) {
        lines.push(c.cyan(summary + " \u2014 no build-breaking issues; review advisories before upgrading."));
      } else {
        lines.push(c.green(summary + " \u2014 all flagged dependencies have TypeScript 7 support."));
      }
      appendStaleDb(lines, result, c);
      appendIgnored(lines, result, c);
      return lines;
    }
    function appendTsconfigFix(lines, fix, c) {
      lines.push("");
      lines.push(c.bold("  [tsconfig fix]"));
      if (!fix.verified && fix.error) {
        lines.push("  " + c.red(`REJECTED (${fix.path}): ${fix.error}`));
        return;
      }
      if (!fix.changed) {
        lines.push("  " + c.dim(`unchanged (${fix.path}): ${fix.reason || "no changes needed"}`));
        return;
      }
      const action = fix.dryRun ? "dry-run verified" : "fixed and verified";
      lines.push(
        "  " + c.green(
          `${action} (${fix.path}): removed baseUrl "${fix.removedBaseUrl}", rebased ${fix.rebasedPaths.length} path target(s)`
        )
      );
      for (const p of fix.rebasedPaths) {
        lines.push("    " + c.dim(`${p.alias}: "${p.from}" -> "${p.to}"`));
      }
    }
    function appendStaleDb(lines, result, c) {
      if (result.dbStale && result.dbStale.stale) {
        lines.push("");
        lines.push(
          c.dim(
            `  Note: readiness db generated ${result.dbStale.generatedAt} (${result.dbStale.days} days ago) \u2014 entries may be stale; refresh with \`ts7-compat-guard db --check\`.`
          )
        );
      }
    }
    function appendIgnored(lines, result, c) {
      if (result.ignored && result.ignored.length > 0) {
        lines.push("");
        lines.push(
          c.dim(`  Ignored (${result.ignored.length}): ${result.ignored.map((i) => i.pkg).join(", ")}`)
        );
      }
    }
    function humanReportMany2(agg, opts = {}) {
      const c = makeColors(!!opts.color);
      const path2 = require("node:path");
      const root = opts.root || process.cwd();
      const lines = [];
      lines.push(c.bold("=== TypeScript 7.0 / tsgo Readiness (recursive) ==="));
      lines.push(c.dim(`  scanned ${agg.summary.packagesScanned} package(s) under ${root}`));
      lines.push("");
      for (const r of agg.results) {
        const rel = toPosix(path2.relative(root, r.dir)) || ".";
        if (r.error) {
          lines.push("  " + c.red(`\u2717 ${rel}: ${r.error}`));
          continue;
        }
        const tsFindings = r.tsconfig && r.tsconfig.findings || [];
        const risks = r.risks || [];
        const notices = r.notices || [];
        const shimNote = r.shim && r.shim.present ? c.green("  [TS6 shim]") : "";
        if (r.hasActiveConflict) {
          lines.push("  " + c.red(`\u25CF ${rel}`) + c.dim(`  (typescript ${tsLabelOf(r)})`) + shimNote);
          for (const conf of r.conflicts.filter((x) => depSeverity(x, r) === "conflict")) {
            lines.push("      " + c.red(`CONFLICT: ${conf.pkg} \u2014 ${conf.reason}`));
            lines.push("        " + c.yellow(`Fix: ${conf.fix}`));
          }
          for (const f of tsFindings.filter((x) => x.severity === "conflict")) {
            lines.push("      " + c.red(`CONFLICT: ${f.option} \u2014 ${f.title}`) + c.dim(` (${f.file}:${f.line})`));
            lines.push("        " + c.yellow(`Fix: ${f.fix}`));
          }
          for (const p of (r.peerFindings || []).filter((x) => x.severity === "conflict")) {
            lines.push("      " + c.red(peerText2(p)));
          }
          const probeErrors = (r.probe && r.probe.ran && r.probe.deltaDiagnostics || []).filter(
            (d) => d.category === "error"
          );
          for (const d of probeErrors) {
            const loc = d.file ? `${d.file}:${d.line}:${d.column}` : "tsconfig.json";
            lines.push("      " + c.red(`CONFLICT: ${d.code} (${loc}) - ${d.message}`));
          }
          for (const n of notices) lines.push("      " + c.green(noticeText(n)));
        } else if (r.warningCount > 0) {
          lines.push("  " + c.yellow(`\u25CB ${rel}`) + c.dim(`  (typescript ${tsLabelOf(r)})`) + shimNote);
          for (const conf of r.conflicts) {
            if (conf.downgradedByShim) {
              lines.push("      " + c.yellow(`WARNING: ${conf.pkg} \u2014 ${conf.reason} (downgraded: TS6 API shim present)`));
            } else if (conf.partial) {
              lines.push("      " + c.yellow(`WARNING: ${conf.pkg} \u2014 partial TypeScript 7 support${conf.source ? ` (source: ${conf.source})` : ""}`));
            } else {
              lines.push(
                "      " + c.yellow(`WARNING: ${conf.pkg} will break when typescript is upgraded to ^7.`)
              );
            }
          }
          for (const f of tsFindings.filter((x) => x.severity === "warning")) {
            const note = f.warningNote !== void 0 ? f.warningNote : " (breaks on upgrade).";
            lines.push("      " + c.yellow(`WARNING: ${f.option} \u2014 ${f.title}${note}`));
          }
          for (const p of r.peerFindings || []) {
            lines.push("      " + c.yellow(peerText2(p)));
          }
          for (const n of notices) lines.push("      " + c.green(noticeText(n)));
        } else if (risks.length > 0) {
          lines.push("  " + c.cyan(`\u25CD ${rel}`) + c.dim(`  (${risks.length} advisory(ies))`) + shimNote);
        } else if (notices.length > 0) {
          lines.push("  " + c.green(`\u2713 ${rel}`) + c.dim(`  (${notices.length} TS7-ready dep(s))`) + shimNote);
          for (const n of notices) lines.push("      " + c.green(noticeText(n)));
        } else {
          const und = r.typescript && r.typescript.undetermined;
          lines.push(
            "  " + c.green(`\u2713 ${rel}`) + c.dim(und ? `  (typescript ${tsLabelOf(r)})` : "  (clean)") + shimNote
          );
        }
      }
      lines.push("");
      const s = agg.summary;
      const summaryLine = `  ${s.packagesScanned} scanned \xB7 ${s.activeConflictPackages} with active conflicts \xB7 ${s.packagesWithConflicts - s.activeConflictPackages} with warnings \xB7 ${s.undeterminedPackages || 0} undetermined \xB7 ${s.totalPeerFindings || 0} peer finding(s) \xB7 ${s.totalNotices || 0} notice(s) \xB7 ${s.totalAdvisories} advisory(ies) \xB7 ${s.errors} error(s)`;
      lines.push(s.activeConflictPackages > 0 ? c.red(summaryLine) : c.green(summaryLine));
      const peersEnabled = agg.results.some((r) => r.peerScan && !r.peerScan.disabled);
      if (peersEnabled && !s.peerScanRan) {
        lines.push("  " + c.yellow(PEER_NOT_RUN));
      }
      return lines;
    }
    function jsonReport2(result) {
      const tsFindings = result.tsconfig && result.tsconfig.findings || [];
      const risks = result.risks || [];
      const doc = {
        tool: "ts7-compat-guard",
        ts7: result.ts7,
        typescript: result.typescript,
        shim: result.shim || { present: false },
        dbStale: result.dbStale || { stale: false, generatedAt: null, days: null },
        status: statusOf(result),
        conflictCount: result.activeConflictCount,
        warningCount: result.warningCount,
        noticeCount: result.noticeCount || 0,
        advisoryCount: result.advisoryCount,
        conflicts: result.conflicts.map((conf) => ({
          pkg: conf.pkg,
          version: conf.version,
          effectiveVersion: conf.effectiveVersion || null,
          reason: conf.reason,
          fix: conf.fix,
          severity: depSeverity(conf, result),
          downgradedByShim: !!conf.downgradedByShim,
          partial: !!conf.partial,
          source: conf.source || null
        })),
        notices: (result.notices || []).map((n) => ({
          pkg: n.pkg,
          version: n.version,
          effectiveVersion: n.effectiveVersion,
          ts7Ready: n.ts7Ready,
          readySince: n.readySince,
          source: n.source,
          checkedAt: n.checkedAt,
          severity: "notice"
        })),
        peerFindingCount: result.peerFindingCount || 0,
        peerFindings: (result.peerFindings || []).map((p) => ({
          pkg: p.pkg,
          version: p.version,
          range: p.range,
          target: p.target,
          optional: !!p.optional,
          severity: p.severity
        })),
        peerScan: result.peerScan || {
          ran: false,
          disabled: false,
          target: null,
          treesScanned: 0,
          packagesInspected: 0,
          packagesWithTsPeer: 0,
          skipped: 0
        },
        tsconfig: {
          present: !!(result.tsconfig && result.tsconfig.present),
          path: result.tsconfig ? result.tsconfig.path : null,
          parseError: result.tsconfig ? result.tsconfig.parseError : null,
          findings: tsFindings.map((f) => ({
            id: f.id,
            option: f.option,
            value: f.value,
            title: f.title,
            reason: f.reason,
            fix: f.fix,
            severity: f.severity,
            file: f.file,
            line: f.line,
            column: f.column
          }))
        },
        advisories: risks.map((r) => ({
          id: r.id,
          option: r.option,
          title: r.title,
          reason: r.reason,
          fix: r.fix,
          file: r.file,
          line: r.line
        })),
        ignored: (result.ignored || []).map((i) => i.pkg)
      };
      if (result.tsconfigFix) doc.tsconfigFix = result.tsconfigFix;
      if (result.probe) doc.probe = result.probe;
      return doc;
    }
    function jsonReportMany2(agg, opts = {}) {
      const path2 = require("node:path");
      const root = opts.root || process.cwd();
      return {
        tool: "ts7-compat-guard",
        mode: "recursive",
        root,
        summary: agg.summary,
        packages: agg.results.map((r) => {
          if (r.error) return { dir: toPosix(path2.relative(root, r.dir)) || ".", error: r.error };
          const single = jsonReport2(r);
          return Object.assign({ dir: toPosix(path2.relative(root, r.dir)) || "." }, single);
        })
      };
    }
    function toPosix(p) {
      return require("node:path").sep === "\\" ? p.split("\\").join("/") : p;
    }
    function makeColors(enabled) {
      if (!enabled) {
        const id = (s) => s;
        return { bold: id, dim: id, red: id, green: id, yellow: id, cyan: id };
      }
      const wrap = (open, close) => (s) => `[${open}m${s}[${close}m`;
      return {
        bold: wrap(1, 22),
        dim: wrap(2, 22),
        red: wrap(31, 39),
        green: wrap(32, 39),
        yellow: wrap(33, 39),
        cyan: wrap(36, 39)
      };
    }
    module2.exports = { humanReport: humanReport2, humanReportMany: humanReportMany2, jsonReport: jsonReport2, jsonReportMany: jsonReportMany2, statusOf, peerText: peerText2 };
  }
});

// src/sarif.js
var require_sarif = __commonJS({
  "src/sarif.js"(exports2, module2) {
    "use strict";
    var path2 = require("node:path");
    var SARIF_SCHEMA = "https://json.schemastore.org/sarif-2.1.0.json";
    var VERSION = "2.1.0";
    var DEP_HELP = "https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/";
    function toPosix(p) {
      return p.split(path2.sep).join("/");
    }
    function sanitize(s) {
      return String(s).replace(/[^a-zA-Z0-9]/g, "_");
    }
    function buildSarif2(results, opts = {}) {
      const root = opts.root || process.cwd();
      const version = opts.version || "0.0.0";
      const rulesById = /* @__PURE__ */ new Map();
      const sarifResults = [];
      const ensureRule = (rule) => {
        if (!rulesById.has(rule.id)) rulesById.set(rule.id, rule);
      };
      const location = (uri, line, column) => ({
        physicalLocation: {
          artifactLocation: { uri, uriBaseId: "%SRCROOT%" },
          region: { startLine: line || 1, startColumn: column || 1 }
        }
      });
      for (const r of results) {
        if (!r) continue;
        const pkgPath = r.pkgPath || path2.join(r.dir || root, "package.json");
        const pkgUri = toPosix(path2.relative(root, pkgPath)) || "package.json";
        const und = r.typescript && r.typescript.undetermined;
        if (und) {
          const ruleId = "ts7-compat/ts/undetermined";
          ensureRule({
            id: ruleId,
            name: "TS7VersionUndetermined",
            shortDescription: { text: "The effective TypeScript version could not be determined" },
            fullDescription: {
              text: "The typescript spec cannot be resolved to a version and nothing is installed at node_modules/typescript, so the guard states the gap instead of guessing either way."
            },
            helpUri: DEP_HELP,
            help: { text: "Run npm install for a definite answer." },
            defaultConfiguration: { level: "note" },
            properties: { tags: ["typescript", "typescript-7", "tsgo", "undetermined"] }
          });
          sarifResults.push({
            ruleId,
            level: "note",
            message: {
              text: `typescript "${und.spec}" \u2192 undetermined: ${und.reason}; run npm install for a definite answer`
            },
            locations: [location(pkgUri, 1, 1)],
            partialFingerprints: { ts7CompatGuard: `${pkgUri}::ts::undetermined` }
          });
        }
        for (const conf of r.conflicts || []) {
          const ruleId = `ts7-compat/dep/${conf.pkg}`;
          const severity = conf.severity || (r.ts7 ? "conflict" : "warning");
          const level = severity === "conflict" ? "error" : "warning";
          ensureRule({
            id: ruleId,
            name: `TS7Dep_${sanitize(conf.pkg)}`,
            shortDescription: { text: `${conf.pkg} is incompatible with TypeScript 7` },
            fullDescription: { text: conf.reason },
            helpUri: DEP_HELP,
            help: { text: `Fix: ${conf.fix}` },
            defaultConfiguration: { level: "error" },
            properties: { tags: ["typescript", "typescript-7", "tsgo", "dependency"] }
          });
          let text;
          if (severity === "conflict") {
            text = `CONFLICT: ${conf.pkg} \u2014 ${conf.reason} Fix: ${conf.fix}`;
          } else if (conf.downgradedByShim) {
            text = `WARNING: ${conf.pkg} \u2014 ${conf.reason} (downgraded: TS6 API shim present, see ${DEP_HELP}) Fix: ${conf.fix}`;
          } else if (conf.partial) {
            text = `WARNING: ${conf.pkg} \u2014 partial TypeScript 7 support${conf.source ? ` (source: ${conf.source})` : ""}. ${conf.reason} Fix: ${conf.fix}`;
          } else {
            text = `${conf.pkg} will break when typescript is upgraded to ^7 \u2014 plan migration now. Fix: ${conf.fix}`;
          }
          sarifResults.push({
            ruleId,
            level,
            message: { text },
            locations: [location(pkgUri, 1, 1)],
            partialFingerprints: { ts7CompatGuard: `${pkgUri}::dep::${conf.pkg}` }
          });
        }
        for (const n of r.notices || []) {
          const ruleId = `ts7-compat/ready/${n.pkg}`;
          ensureRule({
            id: ruleId,
            name: `TS7Ready_${sanitize(n.pkg)}`,
            shortDescription: { text: `${n.pkg} supports TypeScript 7` },
            fullDescription: {
              text: `${n.pkg} supports TypeScript 7 since ${n.readySince || n.ts7Ready}.`
            },
            helpUri: n.source || DEP_HELP,
            help: { text: `Supported since ${n.readySince || n.ts7Ready}.` },
            defaultConfiguration: { level: "note" },
            properties: { tags: ["typescript", "typescript-7", "tsgo", "dependency", "ready"] }
          });
          sarifResults.push({
            ruleId,
            level: "note",
            message: {
              text: `NOTICE: ${n.pkg} ${n.effectiveVersion} \u2014 TS7 supported since ${n.readySince || n.ts7Ready}${n.source ? ` (source: ${n.source}${n.checkedAt ? `, checked ${n.checkedAt}` : ""})` : ""}`
            },
            locations: [location(pkgUri, 1, 1)],
            partialFingerprints: { ts7CompatGuard: `${pkgUri}::ready::${n.pkg}` }
          });
        }
        for (const p of r.peerFindings || []) {
          const ruleId = `ts7-compat/peer/${p.pkg}`;
          const level = p.severity === "conflict" ? "error" : "warning";
          ensureRule({
            id: ruleId,
            name: `TS7Peer_${sanitize(p.pkg)}`,
            shortDescription: {
              text: `${p.pkg} declares a typescript peer range that excludes ${p.target}`
            },
            fullDescription: {
              text: `An installed copy of ${p.pkg} declares peerDependencies.typescript "${p.range}", a bounded range that excludes TypeScript ${p.target} \u2014 it will not resolve against TypeScript 7 at install time.`
            },
            helpUri: DEP_HELP,
            help: {
              text: `Upgrade ${p.pkg} to a release whose typescript peer range admits ${p.target}, or keep typescript pinned below 7 until it exists.`
            },
            defaultConfiguration: { level: "warning" },
            properties: { tags: ["typescript", "typescript-7", "tsgo", "peer-dependency", "installed-tree"] }
          });
          sarifResults.push({
            ruleId,
            level,
            message: {
              text: `${p.severity === "conflict" ? "CONFLICT" : "WARNING"}: ${p.pkg}${p.version ? ` ${p.version}` : ""} \u2014 declares peerDependencies.typescript "${p.range}", which excludes ${p.target}${p.optional ? " (optional peer \u2014 lower confidence; an optional peer does not always block an install)" : ""}`
            },
            locations: [location(pkgUri, 1, 1)],
            partialFingerprints: { ts7CompatGuard: `${pkgUri}::peer::${p.pkg}@${p.version || "?"}` }
          });
        }
        const tsFindings = r.tsconfig && r.tsconfig.findings || [];
        const tsUri = r.tsconfig && r.tsconfig.absPath ? toPosix(path2.relative(root, r.tsconfig.absPath)) : toPosix(path2.relative(root, path2.join(r.dir || root, "tsconfig.json")));
        for (const f of tsFindings) {
          const ruleId = `ts7-compat/tsconfig/${f.id}`;
          ensureRule({
            id: ruleId,
            name: `TS7Tsconfig_${sanitize(f.id)}`,
            shortDescription: { text: f.title },
            fullDescription: { text: f.reason },
            helpUri: f.helpUri || DEP_HELP,
            help: { text: `Fix: ${f.fix}` },
            defaultConfiguration: { level: "error" },
            properties: { tags: ["typescript", "typescript-7", "tsgo", "tsconfig"] }
          });
          sarifResults.push({
            ruleId,
            level: f.severity === "conflict" ? "error" : "warning",
            message: { text: `${f.option}: ${f.title}. ${f.reason} Fix: ${f.fix}` },
            locations: [location(tsUri, f.line, f.column)],
            partialFingerprints: { ts7CompatGuard: `${tsUri}::tsconfig::${f.id}` }
          });
        }
        for (const a of r.risks || []) {
          const ruleId = `ts7-compat/risk/${a.id}`;
          ensureRule({
            id: ruleId,
            name: `TS7Risk_${sanitize(a.id)}`,
            shortDescription: { text: a.title },
            fullDescription: { text: a.reason },
            helpUri: a.helpUri || DEP_HELP,
            help: { text: `Fix: ${a.fix}` },
            defaultConfiguration: { level: "note" },
            properties: { tags: ["typescript", "typescript-7", "tsgo", "advisory"] }
          });
          sarifResults.push({
            ruleId,
            level: "note",
            message: { text: `${a.title}. ${a.reason} Fix: ${a.fix}` },
            locations: [location(tsUri, a.line, a.column)],
            partialFingerprints: { ts7CompatGuard: `${tsUri}::risk::${a.id}` }
          });
        }
        const probeDelta = r.probe && r.probe.ran && r.probe.deltaDiagnostics || [];
        for (const d of probeDelta) {
          const ruleId = `ts7-compat/probe/${d.code || "TS"}`;
          const diagUri = d.file ? toPosix(path2.relative(root, path2.resolve(r.dir || root, d.file))) : tsUri;
          ensureRule({
            id: ruleId,
            name: `TS7Probe_${sanitize(d.code || "TS")}`,
            shortDescription: { text: `TypeScript 7.x probe delta diagnostic ${d.code}` },
            fullDescription: {
              text: "Zero-emit TypeScript 7.x compiler probe reported a diagnostic not present in baseline."
            },
            helpUri: DEP_HELP,
            defaultConfiguration: { level: "error" },
            properties: { tags: ["typescript", "typescript-7", "tsgo", "probe"] }
          });
          sarifResults.push({
            ruleId,
            level: d.category === "error" ? "error" : d.category === "warning" ? "warning" : "note",
            message: { text: `${d.code}: ${d.message}` },
            locations: [location(diagUri, d.line, d.column)],
            partialFingerprints: {
              ts7CompatGuard: `${diagUri}::probe::${d.code}::${d.line}:${d.column}`
            }
          });
        }
      }
      return {
        $schema: SARIF_SCHEMA,
        version: VERSION,
        runs: [
          {
            tool: {
              driver: {
                name: "ts7-compat-guard",
                informationUri: "https://www.npmjs.com/package/ts7-compat-guard",
                version,
                rules: Array.from(rulesById.values())
              }
            },
            originalUriBaseIds: {
              "%SRCROOT%": { uri: toPosix(root.endsWith(path2.sep) ? root : root + path2.sep) }
            },
            results: sarifResults
          }
        ]
      };
    }
    module2.exports = { buildSarif: buildSarif2, SARIF_SCHEMA };
  }
});

// src/action.js
var path = require("node:path");
var fs = require("node:fs");
var core = require_core();
var { humanReport, humanReportMany, jsonReport, jsonReportMany, peerText } = require_report();
var { buildSarif } = require_sarif();
function getInput(name, fallback) {
  const keys = ["INPUT_" + name.toUpperCase(), "INPUT_" + name.toUpperCase().replace(/-/g, "_")];
  for (const key of keys) {
    const v = process.env[key];
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return fallback;
}
function getBoolInput(name, fallback) {
  const v = getInput(name, null);
  if (v == null) return fallback;
  return /^(true|1|yes|on)$/i.test(v);
}
function escapeData(s) {
  return String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
function emit(cmd, message) {
  process.stdout.write(`::${cmd}::${escapeData(message)}
`);
}
function setOutput(name, value) {
  const file = process.env.GITHUB_OUTPUT;
  if (file) {
    const delim = `ghadelimiter_${name}_${Buffer.byteLength(String(value))}`;
    fs.appendFileSync(file, `${name}<<${delim}
${value}
${delim}
`);
  } else {
    process.stdout.write(`::set-output name=${name}::${escapeData(value)}
`);
  }
}
function appendSummary(md) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) {
    try {
      fs.appendFileSync(file, md + "\n");
    } catch (_) {
    }
  }
}
function summarizeProbe(results, probeEnabled) {
  if (!probeEnabled) {
    return { status: "disabled", added: 0, resolved: 0, hasExplicitError: false, firstError: null };
  }
  let ran = false;
  let hasError = false;
  let hasExplicitError = false;
  let firstError = null;
  let added = 0;
  let resolved = 0;
  for (const r of results) {
    const p = r && r.probe;
    if (!p) continue;
    if (p.ran) {
      ran = true;
      added += p.deltaDiagnostics && p.deltaDiagnostics.length || 0;
      resolved += p.resolvedDiagnostics && p.resolvedDiagnostics.length || 0;
    }
    if (p.explicitError) {
      hasExplicitError = true;
      hasError = true;
      if (!firstError) firstError = p.error;
    } else if (p.ran && p.error) {
      hasError = true;
      if (!firstError) firstError = p.error;
    }
  }
  const status = hasError ? "error" : ran ? "ran" : "unavailable";
  return { status, added, resolved, hasExplicitError, firstError };
}
function writeProbeOutputs(probeStats) {
  setOutput("probe-status", probeStats.status);
  setOutput("probe-added-count", String(probeStats.added));
  setOutput("probe-resolved-count", String(probeStats.resolved));
}
function probeSummarySuffix(probeStats) {
  if (probeStats.status === "disabled") return "";
  if (probeStats.status === "ran") {
    return `

Probe: **ran** (${probeStats.added} added, ${probeStats.resolved} resolved).`;
  }
  if (probeStats.status === "unavailable") {
    return "\n\nProbe: **unavailable** (no native TypeScript 7 compiler found).";
  }
  return `

Probe: **error** (${probeStats.firstError || "see error annotation above"}).`;
}
function emitProbeNotices(results) {
  for (const r of results) {
    const p = r && r.probe;
    if (!p) continue;
    if (p.explicitError || p.ran && p.error) {
      emit("error", `ts7-compat-guard probe: ${p.error}`);
    } else if (!p.ran) {
      emit("notice", `ts7-compat-guard probe not run (unavailable): ${p.error}`);
    }
  }
}
function annotateConflicts(result, mode) {
  for (const conf of result.conflicts) {
    const severity = conf.severity || (result.ts7 ? "conflict" : "warning");
    if (severity === "conflict") {
      emit("error", `CONFLICT: ${conf.pkg} \u2014 ${conf.reason} Fix: ${conf.fix}`);
    } else if (conf.downgradedByShim) {
      emit(
        "warning",
        `${conf.pkg} \u2014 ${conf.reason} (downgraded: TS6 API shim present) Fix: ${conf.fix}`
      );
    } else if (conf.partial) {
      emit(
        "warning",
        `${conf.pkg} \u2014 partial TypeScript 7 support${conf.source ? ` (source: ${conf.source})` : ""}. ${conf.reason} Fix: ${conf.fix}`
      );
    } else {
      emit(
        "warning",
        `${conf.pkg} will break when typescript is upgraded to ^7 \u2014 plan migration now. Fix: ${conf.fix}`
      );
    }
  }
  for (const p of result.peerFindings || []) {
    emit(p.severity === "conflict" ? "error" : "warning", peerText(p));
  }
  for (const n of result.notices || []) {
    emit(
      "notice",
      `NOTICE: ${n.pkg} ${n.effectiveVersion} \u2014 TS7 supported since ${n.readySince || n.ts7Ready}${n.source ? ` (source: ${n.source}${n.checkedAt ? `, checked ${n.checkedAt}` : ""})` : ""}`
    );
  }
  if (result.shim && result.shim.present) {
    emit(
      "notice",
      `TS6 API shim present (@typescript/typescript6) \u2014 Compiler-API conflicts downgraded to warnings. See ${result.shim.helpUri}`
    );
  }
  const tsFindings = result.tsconfig && result.tsconfig.findings || [];
  const tsFile = result.tsconfig && result.tsconfig.absPath ? path.relative(process.cwd(), result.tsconfig.absPath).split(path.sep).join("/") : result.tsconfig && result.tsconfig.path;
  for (const f of tsFindings) {
    const loc = tsFile ? `file=${tsFile},line=${f.line},col=${f.column}` : "";
    const cmd = f.severity === "conflict" ? "error" : "warning";
    const prefix = f.severity === "conflict" ? "CONFLICT" : "WARNING";
    emit(
      loc ? `${cmd} ${loc}` : cmd,
      `${prefix}: tsconfig ${f.option} \u2014 ${f.reason} Fix: ${f.fix}`
    );
  }
  for (const a of result.risks || []) {
    const loc = tsFile ? `file=${tsFile},line=${a.line},col=${a.column}` : "";
    emit(loc ? `notice ${loc}` : "notice", `ADVISORY: ${a.title} \u2014 ${a.reason} Fix: ${a.fix}`);
  }
  const probeDelta = result.probe && result.probe.ran && result.probe.deltaDiagnostics || [];
  for (const d of probeDelta) {
    const absDiag = d.file && result.dir ? path.resolve(result.dir, d.file) : null;
    const diagFile = absDiag ? path.relative(process.cwd(), absDiag).split(path.sep).join("/") : d.file || tsFile;
    const loc = diagFile ? `file=${diagFile},line=${d.line || 1},col=${d.column || 1}` : "";
    const cmd = d.category === "error" && mode !== "warn" ? "error" : "warning";
    emit(loc ? `${cmd} ${loc}` : cmd, `PROBE DELTA [${d.code}]: ${d.message}`);
  }
}
function main() {
  const dirInput = getInput("package-dir", ".");
  const mode = getInput("mode", "fail");
  const recursive = getBoolInput("recursive", false);
  const sarifFile = getInput("sarif-file", null);
  const ignoreInput = getInput("ignore", "");
  const useConfig = getBoolInput("config", true);
  const targetTs = getInput("target-ts", null);
  const strictPeers = getBoolInput("strict-peers", false);
  const strictUndetermined = getBoolInput("strict-undetermined", false);
  const peers = getBoolInput("peers", true);
  const probeBin = getInput("probe-bin", null);
  const probeBaseline = getInput("probe-baseline", null);
  const probe = getBoolInput("probe", false) || !!probeBin;
  if (targetTs != null && !require_semver2().valid(String(targetTs).trim())) {
    emit("error", `ts7-compat-guard: target-ts must be an exact semver version like 7.1.2, got "${targetTs}"`);
    process.exitCode = 1;
    return;
  }
  const resolvedDir = path.resolve(process.cwd(), dirInput);
  let config = {};
  try {
    if (useConfig) config = core.loadConfig(resolvedDir);
  } catch (e) {
    emit("error", `ts7-compat-guard: ${e.message}`);
    process.exitCode = 1;
    return;
  }
  const ignore = [].concat(Array.isArray(config.ignore) ? config.ignore : []).concat(
    String(ignoreInput).split(",").map((s) => s.trim()).filter(Boolean)
  );
  const extraDb = config.db && typeof config.db === "object" ? config.db : {};
  const effectiveMode = mode === "warn" || mode === "fail" ? mode : config.mode || "fail";
  const analyzeOpts = {
    extraDb,
    ignore,
    peers,
    strictPeers,
    strictUndetermined,
    targetTs: targetTs || void 0,
    probe,
    probeBin: probeBin || void 0,
    baselineBin: probeBaseline || void 0
  };
  const version = safeVersion();
  if (recursive) {
    let dirs;
    try {
      dirs = core.findPackageDirs(resolvedDir);
    } catch (e) {
      emit("error", `ts7-compat-guard: ${e.message}`);
      process.exitCode = 1;
      return;
    }
    if (dirs.length === 0) {
      emit("error", `ts7-compat-guard: no package.json found under ${resolvedDir}`);
      process.exitCode = 1;
      return;
    }
    const agg = core.analyzeMany(dirs, Object.assign({ root: resolvedDir }, analyzeOpts));
    process.stdout.write(humanReportMany(agg, { color: false, root: resolvedDir }).join("\n") + "\n");
    for (const r of agg.results) {
      if (r.conflicts) annotateConflicts(r, effectiveMode);
    }
    emitProbeNotices(agg.results);
    if (sarifFile) writeSarif(agg.results, resolvedDir, version, sarifFile);
    const json2 = jsonReportMany(agg, { root: resolvedDir });
    const probeStats2 = summarizeProbe(agg.results, probe);
    const activeCount = agg.results.reduce((n, r) => n + (r.activeConflictCount || 0), 0);
    setOutput("ts7", String(agg.results.some((r) => r.ts7)));
    setOutput("conflict-count", String(activeCount));
    setOutput("tsconfig-count", String(agg.summary.totalTsconfigFindings));
    setOutput("advisory-count", String(agg.summary.totalAdvisories));
    setOutput("notice-count", String(agg.summary.totalNotices || 0));
    setOutput("peer-count", String(agg.summary.totalPeerFindings || 0));
    setOutput("shim-detected", String(!!agg.summary.shimDetected));
    setOutput("undetermined-count", String(agg.summary.undeterminedPackages || 0));
    const rootResult = agg.results.find((r) => r.typescript && r.typescript.effectiveVersion) || null;
    setOutput("ts-version", rootResult ? rootResult.typescript.effectiveVersion : "");
    setOutput("ts-source", rootResult ? rootResult.typescript.effectiveSource : "");
    setOutput("status", agg.summary.activeConflictPackages > 0 ? "conflict" : agg.summary.packagesWithConflicts > 0 ? "warning" : agg.summary.totalAdvisories > 0 ? "advisory" : (agg.summary.totalNotices || 0) > 0 ? "notice" : (agg.summary.undeterminedPackages || 0) > 0 ? "undetermined" : "clean");
    writeProbeOutputs(probeStats2);
    setOutput("json", JSON.stringify(json2));
    staleDbNotice(agg.results.find((r) => r.dbStale && r.dbStale.stale));
    for (const r of agg.results) undeterminedNotice(r);
    if (peers && !agg.summary.peerScanRan) {
      emit(
        "notice",
        "ts7-compat-guard: installed-tree peer scan not run \u2014 no node_modules found; run npm install for full coverage."
      );
    }
    appendSummary(
      `### ts7-compat-guard

Scanned **${agg.summary.packagesScanned}** package(s): **${agg.summary.activeConflictPackages}** with active conflicts, **${agg.summary.packagesWithConflicts - agg.summary.activeConflictPackages}** with warnings, **${agg.summary.totalPeerFindings || 0}** installed-tree peer finding(s), **${agg.summary.totalNotices || 0}** notice(s), **${agg.summary.totalAdvisories}** advisory(ies)${agg.summary.shimDetected ? " \u2014 TS6 API shim detected" : ""}.` + probeSummarySuffix(probeStats2)
    );
    if (probeStats2.hasExplicitError || effectiveMode === "fail" && probeStats2.status === "error") {
      process.exitCode = 1;
    } else if (effectiveMode === "fail" && agg.summary.activeConflictPackages > 0) {
      emit("error", `ts7-compat-guard failed: ${agg.summary.activeConflictPackages} package(s) have active TypeScript 7 conflicts.`);
      process.exitCode = 1;
    } else {
      process.exitCode = 0;
    }
    return;
  }
  let result;
  try {
    result = core.analyzeDir(resolvedDir, analyzeOpts);
  } catch (e) {
    emit("error", `ts7-compat-guard: ${e.message}`);
    process.exitCode = 1;
    return;
  }
  process.stdout.write(humanReport(result, { color: false }).join("\n") + "\n");
  const json = jsonReport(result);
  const probeStats = summarizeProbe([result], probe);
  const tsCount = result.tsconfig && result.tsconfig.findings.length || 0;
  setOutput("ts7", String(result.ts7));
  setOutput("conflict-count", String(result.activeConflictCount));
  setOutput("tsconfig-count", String(tsCount));
  setOutput("advisory-count", String(result.advisoryCount));
  setOutput("notice-count", String(result.noticeCount || 0));
  setOutput("peer-count", String(result.peerFindingCount || 0));
  setOutput("shim-detected", String(!!(result.shim && result.shim.present)));
  setOutput("ts-version", result.typescript.effectiveVersion || "");
  setOutput("ts-source", result.typescript.effectiveSource || "");
  setOutput("undetermined-count", String(result.typescript.undetermined ? 1 : 0));
  setOutput("status", json.status);
  writeProbeOutputs(probeStats);
  setOutput("json", JSON.stringify(json));
  const probeDeltaCount = result.probe && result.probe.ran && result.probe.deltaDiagnostics.length || 0;
  const anyFinding = result.conflicts.length > 0 || tsCount > 0 || result.advisoryCount > 0 || (result.noticeCount || 0) > 0 || (result.peerFindingCount || 0) > 0 || result.shim && result.shim.present || probeDeltaCount > 0;
  if (anyFinding) annotateConflicts(result, effectiveMode);
  else if (!probe || probeStats.status === "ran") {
    emit("notice", "ts7-compat-guard: no TypeScript 7.0 / tsgo readiness issues found.");
  }
  emitProbeNotices([result]);
  if (result.peerScan && !result.peerScan.disabled && !result.peerScan.ran) {
    emit(
      "notice",
      "ts7-compat-guard: installed-tree peer scan not run \u2014 no node_modules found; run npm install for full coverage."
    );
  }
  staleDbNotice(result.dbStale && result.dbStale.stale ? result : null);
  undeterminedNotice(result);
  if (sarifFile) writeSarif([result], resolvedDir, version, sarifFile);
  appendSummary(
    `### ts7-compat-guard

\`typescript\` ${result.typescript.raw || "n/a"} \u2192 ${result.ts7 ? result.ts71 ? "TypeScript 7.1+ detected" : "TypeScript 7.0 detected" : result.typescript.undetermined ? "undetermined" : "TypeScript 6.x"} \xB7 **${result.activeConflictCount}** conflict(s), **${result.warningCount}** warning(s), **${result.peerFindingCount || 0}** installed-tree peer finding(s), **${result.advisoryCount}** advisory(ies) (status: ${json.status}).` + probeSummarySuffix(probeStats)
  );
  if (probeStats.hasExplicitError || effectiveMode === "fail" && probeStats.status === "error") {
    process.exitCode = 1;
  } else if (effectiveMode === "fail" && result.hasActiveConflict) {
    emit("error", `ts7-compat-guard failed: ${result.activeConflictCount} build-breaking TypeScript 7 conflict(s) detected.`);
    process.exitCode = 1;
  } else {
    process.exitCode = 0;
  }
}
function undeterminedNotice(result) {
  const und = result && result.typescript && result.typescript.undetermined;
  if (!und) return;
  emit(
    "notice",
    `ts7-compat-guard: typescript "${und.spec}" \u2192 undetermined: ${und.reason}; run npm install for a definite answer.`
  );
}
function staleDbNotice(result) {
  if (!result) return;
  emit(
    "notice",
    `ts7-compat-guard: readiness db generated ${result.dbStale.generatedAt} (${result.dbStale.days} days ago) \u2014 entries may be stale; refresh with \`ts7-compat-guard db --check\`.`
  );
}
function writeSarif(results, root, version, file) {
  try {
    const sarif = buildSarif(results, { root, version });
    const abs = path.resolve(process.cwd(), file);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, JSON.stringify(sarif, null, 2) + "\n");
    emit("notice", `ts7-compat-guard: SARIF written to ${file}`);
  } catch (e) {
    emit("warning", `ts7-compat-guard: could not write SARIF to ${file}: ${e.message}`);
  }
}
function safeVersion() {
  if (true) return "3.6.0";
  try {
    const fs2 = require("node:fs");
    const path2 = require("node:path");
    return JSON.parse(fs2.readFileSync(path2.join(__dirname, "..", "package.json"), "utf8")).version;
  } catch (_) {
    return "0.0.0";
  }
}
if (require.main === module) {
  main();
}
module.exports = { main, getInput, getBoolInput, summarizeProbe };
