# Job form module

Job forms, checklists, technician assignment, status transitions (`rules.ts`), the completion that writes the form's task back to the asset master (`assetWriteBack.ts`, `completion.ts`), and the printed form (`print.ts`). A job's device rows (`deviceRules.ts`, `devices.ts`) carry an installation, replacement or removal for each device, including its vehicle position and SIM. Completed forms keep their device list immutable.
