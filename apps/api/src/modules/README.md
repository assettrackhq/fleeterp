# Domain modules

Business logic per domain. A module owns its schema slice, its service functions and its router. Nothing imports another module's internals — only its service exports.

**Modelled on Twenty:** `twenty-server/src/modules`
