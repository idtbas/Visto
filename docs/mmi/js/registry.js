// Register aller Apps. Jede App traegt sich selbst ein.
export const APPS = {};
export const register = (id, def) => { APPS[id] = { id, ...def }; };
export const appMeta = id => APPS[id];
