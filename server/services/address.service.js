import { withTransaction } from '../config/database.js';
import * as addresses from '../repositories/address.repository.js';
import { AddressDto } from '../dto/address.response.dto.js';
import { HttpError } from '../utils/httpError.js';

const MAX_ADDRESSES = 20;

export async function list(userId) {
  return (await addresses.listByUser(userId)).map(AddressDto.fromRow);
}

export async function create(userId, data) {
  const row = await withTransaction(async (client) => {
    const count = await addresses.countByUser(client, userId);
    if (count >= MAX_ADDRESSES) throw new HttpError(409, `You can save up to ${MAX_ADDRESSES} addresses.`);
    const isDefault = count === 0 || data.isDefault === true;
    if (isDefault) await addresses.clearDefault(client, userId);
    return addresses.insert(client, userId, { ...data, isDefault });
  });
  return AddressDto.fromRow(row);
}

export async function update(userId, addressId, data) {
  const row = await withTransaction(async (client) => {
    if (!(await addresses.findOwned(client, userId, addressId))) throw new HttpError(404, 'Address not found.');
    if (data.isDefault === true) await addresses.clearDefault(client, userId);
    const updated = await addresses.update(client, userId, addressId, data);
    return data.isDefault === true ? addresses.setDefault(client, userId, addressId) : updated;
  });
  return AddressDto.fromRow(row);
}

export async function makeDefault(userId, addressId) {
  const row = await withTransaction(async (client) => {
    if (!(await addresses.findOwned(client, userId, addressId))) throw new HttpError(404, 'Address not found.');
    await addresses.clearDefault(client, userId);
    return addresses.setDefault(client, userId, addressId);
  });
  return AddressDto.fromRow(row);
}

export async function remove(userId, addressId) {
  await withTransaction(async (client) => {
    const removed = await addresses.remove(client, userId, addressId);
    if (!removed) throw new HttpError(404, 'Address not found.');
    if (removed.is_default) await addresses.promoteNewestToDefault(client, userId);
  });
}
