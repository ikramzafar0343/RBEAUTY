import { AppError } from "@/lib/app-error";
import type { SaveAddressInput } from "@/schemas/address";
import { addressRepository } from "@/server/database/repositories/address/address.repository";

export class AddressService {
  async list(accountId: string) {
    return addressRepository.listByAccount(accountId);
  }

  async save(accountId: string, { id, ...input }: SaveAddressInput) {
    if (id) {
      const updated = await addressRepository.update(id, accountId, input);
      if (!updated) {
        throw AppError.notFound("Address not found");
      }
      return updated;
    }
    return addressRepository.insert(accountId, input);
  }

  async remove(accountId: string, id: string) {
    const removed = await addressRepository.remove(id, accountId);
    if (!removed) {
      throw AppError.notFound("Address not found");
    }
  }
}

export const addressService = new AddressService();
