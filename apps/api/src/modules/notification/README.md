# Notification module

Each member's in-app feed: the legacy header bell, `auth.user.notifications[]`
and its `/v1-notification/*` routes.

- `notify.ts` is how a module says something happened — `notify` names the
  recipients, `notifyHolders` addresses whoever holds a permission (the people
  who can act on it), leaving out whoever caused it. Both write through the
  caller's transaction.
- `notificationService.ts` is the feed itself: read a page, mark read, clear.
  The caller only ever reaches their own rows; the workspace and the user come
  from the session.

What raises a notification is decided by the module that owns the event.
