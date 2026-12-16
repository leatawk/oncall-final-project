import { withTransaction } from '../config/database.js';
import * as areas from '../repositories/serviceArea.repository.js';
import { HttpError } from '../utils/httpError.js';
import { ServiceAreaDto } from '../dto/serviceArea.response.dto.js';

const MAX_AREAS = 5;

export async function list(providerId) {
  const [rows, base] = await Promise.all([areas.listForProvider(providerId), areas.findBase(providerId)]);
  return {
    areas: rows.map(ServiceAreaDto.fromRow),
    base: ServiceAreaDto.base(base),
    verificationStatus: base?.verification_status ?? null,
  };
}

export async function create(providerId, data) {
  const row = await withTransaction(async (client) => {
    if ((await areas.countActive(client, providerId)) >= MAX_AREAS) {
      throw new HttpError(409, `You can have up to ${MAX_AREAS} service areas. Edit or remove one first.`);
    }
    const created = await areas.insert(client, providerId, data);
    await areas.syncBaseLocation(client, providerId, { id: created.id, city: data.city });
    return created;
  });
  return ServiceAreaDto.fromRow(row);
}

export async function update(providerId, areaId, data) {
  const row = await withTransaction(async (client) => {
    const updated = await areas.update(client, providerId, areaId, data);
    if (!updated) throw new HttpError(404, 'Service area not found.');
    await areas.syncBaseLocation(client, providerId, { id: updated.id, city: data.city });
    return updated;
  });
  return ServiceAreaDto.fromRow(row);
}

export async function remove(providerId, areaId) {
  await withTransaction(async (client) => {
    if (!(await areas.remove(client, providerId, areaId))) throw new HttpError(404, 'Service area not found.');
    await areas.syncBaseLocation(client, providerId);
  });
}
