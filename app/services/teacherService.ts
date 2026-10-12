import { fetchUserCountByRole, fetchUsersByRole } from './profileUserService';

export type TeacherStatus = 'active' | 'inactive';

export interface Teacher {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatar?: string;
  status: TeacherStatus;
  createdAt: string;
}

export interface TeacherPayload {
  name: string;
  email: string;
  status: TeacherStatus;
}

const notSupportedMessage =
  'Teacher management is currently view-only with the profile service integration.';

export const teacherService = {
  async getTeachers(email?: string): Promise<Teacher[]> {
    const users = await fetchUsersByRole('TEACHER', 0, 10, email);

    return users.map((user) => ({
      id: user.userId,
      userId: user.userId,
      name: user.name || 'Unknown Teacher',
      email: user.email,
      avatar: user.avatar,
      status: 'active',
      createdAt: '',
    }));
  },

  async getTeacherCount(): Promise<number> {
    return fetchUserCountByRole('TEACHER');
  },

  async createTeacher(_payload: TeacherPayload): Promise<Teacher> {
    throw new Error(notSupportedMessage);
  },

  async updateTeacher(_id: string, _payload: TeacherPayload): Promise<Teacher> {
    throw new Error(notSupportedMessage);
  },

  async deleteTeacher(_id: string): Promise<void> {
    throw new Error(notSupportedMessage);
  },

  async importTeachers(_payloads: TeacherPayload[]): Promise<Teacher[]> {
    throw new Error(notSupportedMessage);
  },
};
