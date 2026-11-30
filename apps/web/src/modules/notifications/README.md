# Notifications

The member's in-app feed: the bell in the sidebar with the unread count, the
feed it opens, mark read and clear — the legacy header bell and its
`/v1-notification/*` routes, over `orpc.notifications`.

What raises a notification is the server's business (`apps/api/src/modules/notification`);
this module renders whatever kinds the contracts list, one icon each
(`utils/notificationIcon.ts`).

**Modelled on Twenty:** `modules/activities/notifications`
