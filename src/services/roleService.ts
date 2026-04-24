// ─────────────────────────────────────────────
// src/services/roleService.ts
// ─────────────────────────────────────────────
import api from './api';
 
export const roleService = {
  getRoles: () => api.get('/roles'),
};
 