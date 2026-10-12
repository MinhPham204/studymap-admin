import { fetchUserCountByRole, fetchUsersByRole } from './profileUserService';

export type StudentStatus = 'active' | 'inactive';

export interface Student {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatar?: string;
  enrollmentDate: string;
  status: StudentStatus;
}

export interface StudentPayload {
  name: string;
  email: string;
  status: StudentStatus;
}

const notSupportedMessage =
  'Student management is currently view-only with the profile service integration.';

export const studentService = {
  async getStudents(email?: string): Promise<Student[]> {
    const users = await fetchUsersByRole('STUDENT', 0, 10, email);

    return users.map((user) => ({
      id: user.userId,
      userId: user.userId,
      name: user.name || 'Unknown Student',
      email: user.email,
      avatar: user.avatar,
      enrollmentDate: '',
      status: 'active',
    }));
  },

  async getStudentCount(): Promise<number> {
    return fetchUserCountByRole('STUDENT');
  },

  async createStudent(_payload: StudentPayload): Promise<Student> {
    throw new Error(notSupportedMessage);
  },

  async updateStudent(_id: string, _payload: StudentPayload): Promise<Student> {
    throw new Error(notSupportedMessage);
  },

  async deleteStudent(_id: string): Promise<void> {
    throw new Error(notSupportedMessage);
  },

  async importStudents(_payloads: StudentPayload[]): Promise<Student[]> {
    throw new Error(notSupportedMessage);
  },
};
