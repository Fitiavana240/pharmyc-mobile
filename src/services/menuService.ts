// src/services/menuService.t
import api from './api';
 
export const menuService = {
  getMyMenus: async () => {
    const response = await api.get('/menus/me');
    return response.data;
  },
  getAllMenus: () => api.get('/menus'),
};