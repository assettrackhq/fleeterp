// Re-export every table so drizzle-kit and the query client see one schema.
export * from './_shared';
export * from './activityLog';
export * from './asset';
export * from './attachment';
export * from './auth';
export * from './contract';
export * from './creditNote';
export * from './customer';
export * from './importJob';
export * from './invoice';
export * from './jobForm';
export * from './jobFormDevice';
export * from './legacyImport';
export * from './masterData';
export * from './metadata';
export * from './notification';
export * from './payment';
export * from './product';
export * from './quotation';
export * from './role';
export * from './simBatch';
export * from './simCard';
export * from './subscription';
export * from './taskType';
export * from './workspaceProfile';
// ./auth holds Better Auth's tables. Their export names are dictated by the
// library — its Drizzle adapter looks each model up by key in this object.
