# File storage module

Where uploaded bytes live, behind one interface (`drivers/storageDriver.ts`):
`write(key, body)` and `read(key)`. `fileStorage.ts` picks the driver from
`STORAGE_DRIVER` once, at boot; callers never branch on it.

- `local` — a directory on the API's disk (`STORAGE_LOCAL_PATH`).
- `s3` — an S3 bucket, or MinIO / R2 through `S3_ENDPOINT`, signed with
  aws4fetch.

A key is `<workspaceId>/<fileId>` and is stored on the owning row
(`attachment.storageKey`), so a key already written keeps working if the
layout for new ones changes. Records never hold a key — they hold the API path
`/files/<id>`, which is what makes switching driver a data copy rather than a
migration.
