import { withTransaction } from '../config/database.js';
import * as business from '../repositories/business.repository.js';
import { BusinessDto } from '../dto/business.response.dto.js';
import { HttpError } from '../utils/httpError.js';

export async function getOwn(providerId) { //returns the business profile of the given provider, or 404 if not found
  const row = await business.findOwn(providerId);
  if (!row) throw new HttpError(404, 'Business profile not found.');
  return BusinessDto.fromOwnRow(row);
}

export async function updateDetails(providerId, data) { //updates the business profile of the given provider, and removes any services that are no longer in the new category
  const removed = await withTransaction(async (client) => {
    const category = await business.findCategory(client, data.categoryId);
    if (!category) throw new HttpError(400, 'Please choose a valid category.', { fields: { categoryId: 'Unknown category.' } });
    await business.updateDetails(client, providerId, data);
    return business.removeServicesOutsideCategory(client, providerId, data.categoryId);
  });
  return { business: await getOwn(providerId), removedServices: removed };
}

export async function replaceServices(providerId, services) { //replaces the services offered by the given provider, and checks that all services are in the provider's category
  await withTransaction(async (client) => {
    const own = await business.findOwn(providerId);
    if (!own?.category_id) throw new HttpError(400, 'Choose your business category first.');
    const ids = services.map((s) => s.subcategoryId);
    const valid = await business.subcategoriesInCategory(client, own.category_id, ids);
    if (valid.length !== ids.length) {
      throw new HttpError(400, `Every service must belong to your category (${own.category_name}).`, {
        fields: { services: 'One of these services is not in your category.' },
      });
    }
    await business.replaceServices(client, providerId, services);
  });
  return getOwn(providerId);
}

export async function replaceHours(providerId, hours) {
  await withTransaction((client) => business.replaceHours(client, providerId, hours));
  return getOwn(providerId);
}

export async function setAutoReply(providerId, { enabled, message }) {
  await business.setAutoReply(providerId, enabled, message?.trim() ? message.trim() : null);
  return getOwn(providerId);
}

export async function setLogo(providerId, logo) {
  await business.setLogo(providerId, logo);
  return getOwn(providerId);
}

export async function getLogo(providerId, viewer) {
  const row = await business.findLogo(providerId);
  const allowed = row && (row.verification_status === 'verified' || viewer?.id === providerId || viewer?.role === 'admin');
  if (!allowed) throw new HttpError(404, 'No logo.');
  return row;
}
