import { api } from './api';

import type { User } from '../types/userType';
import type { UserData } from '../types/userData';

interface MeResponse {
  id: number;
  name?: string;
  surname?: string;
  email: string;
  phoneNumber?: string;
  category?: string | { id?: number; description?: string; usertype?: string };
}

export async function findAll(): Promise<User[]> {
  return api.get<User[]>('/api/users/findAll');
}

export async function findOne(id: number | string): Promise<User> {
  return api.get<User>(`/api/users/findOne/${id}`);
}

export async function add(data: Partial<User> | Record<string, unknown>): Promise<User> {
  return api.post<User>('/api/users/add', data);
}

export async function update(id: number | string, data: Partial<User> | Record<string, unknown>): Promise<User> {
  return api.put<User>(`/api/users/update/${id}`, data);
}

export async function remove(id: number | string): Promise<void> {
  return api.del<void>(`/api/users/delete/${id}`);
}

export async function hasBusiness(id: number | string): Promise<{ hasBusiness: boolean }> {
  return api.get<{ hasBusiness: boolean }>(`/api/users/hasBusiness/${id}`);
}

// Datos del usuario autenticado según el backend (fuente de verdad para validar la sesión).
// Normaliza la categoría (objeto con usertype) a la forma plana que usa el frontend (UserData).
export async function getMe(): Promise<UserData> {
  const me = await api.get<MeResponse>('/api/users/me');
  const category = me.category;
  return {
    id: me.id,
    email: me.email,
    password: '',
    name: me.name,
    surname: me.surname,
    phoneNumber: me.phoneNumber,
    category: typeof category === 'string' ? category : category?.usertype,
  };
}
