// App identity. Engines stamp these onto every RunResult from Stage 02 on,
// so a saved run can later be traced to the code that produced it.
export const APP_NAME = "afs-app";
export const APP_VERSION = "0.0.0";

// Bumped whenever the RunResult JSON shape changes. Version 2 added currency (Stage 06).
export const RESULT_SCHEMA_VERSION = 2;
