import { ConflictError, NotFoundError } from "@/app/api/_http/errors";
import {
  toUserDto,
  type CreateUserPayload,
  type UpdateUserPayload,
  type UserDto,
} from "@/app/api/users/payload/user.payload";
import { userRepository } from "@/app/api/users/repository/user.repository";

export const userService = {
  async list(): Promise<UserDto[]> {
    const users = await userRepository.findAll();
    return users.map(toUserDto);
  },

  async getById(id: number): Promise<UserDto> {
    const user = await userRepository.findById(id);
    if (!user) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    return toUserDto(user);
  },

  async create(payload: CreateUserPayload): Promise<UserDto> {
    const existing = await userRepository.findByEmail(payload.email);
    if (existing) {
      throw new ConflictError("Email sudah terdaftar.");
    }

    const created = await userRepository.create(payload);
    return toUserDto(created);
  },

  async update(id: number, payload: UpdateUserPayload): Promise<UserDto> {
    const current = await userRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    if (payload.email && payload.email !== current.email) {
      const existing = await userRepository.findByEmail(payload.email);
      if (existing) {
        throw new ConflictError("Email sudah digunakan oleh user lain.");
      }
    }

    const updated = await userRepository.update(id, payload);
    if (!updated) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    return toUserDto(updated);
  },

  async remove(id: number): Promise<void> {
    const current = await userRepository.findById(id);
    if (!current) {
      throw new NotFoundError(`User dengan id ${id} tidak ditemukan.`);
    }

    await userRepository.remove(id);
  },
};
