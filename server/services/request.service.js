import { withTransaction } from '../config/database.js';
import * as requests from '../repositories/request.repository.js';
import * as providers from '../repositories/provider.repository.js';
import * as addresses from '../repositories/address.repository.js';
import * as catalogue from '../repositories/catalogue.repository.js';
import * as notifications from '../repositories/notification.repository.js';
import { ServiceRequestDto } from '../dto/serviceRequest.response.dto.js';
import { HttpError } from '../utils/httpError.js';

export async function create(customerId, data) { // creates a new service request, finds matching providers, and sends them notifications
  const service = await catalogue.findSubcategoryById(data.subcategoryId);
  if (!service) throw new HttpError(400, 'Please choose a valid service.', { fields: { subcategoryId: 'Unknown service.' } });

  const requestId = await withTransaction(async (client) => {
    let point = { lat: data.lat, lng: data.lng };
    let label = data.locationLabel;
    let fullAddress = data.locationAddress;
    let placeId = data.locationPlaceId;
    if (data.addressId) {
      const address = await addresses.findOwned(client, customerId, data.addressId);
      if (!address) throw new HttpError(400, 'This saved address does not belong to your account.');
      point = { lat: Number(address.lat), lng: Number(address.lng) };
      label = [address.label, address.area, address.city].filter(Boolean).join(', ');
      fullAddress = address.formatted_address;
      placeId = address.place_id;
    }

    const recipients = data.providerIds?.length
      ? await providers.findBookableForService(client, data.providerIds, service.id, point)
      : await providers.findMatchesForRequest(client, service.id, point, 10);

    if (data.providerIds?.length && recipients.length !== data.providerIds.length) {
      throw new HttpError(400, 'This professional does not currently offer that service.');
    }
    if (recipients.length === 0) {
      throw new HttpError(409, `No verified professional offers ${service.name} at this location yet. Try another location or service.`);
    }

    const id = await requests.insertRequest(client, {
      ...data,
      customerId,
      subcategoryId: service.id,
      lat: point.lat,
      lng: point.lng,
      locationLabel: label,
      locationAddress: fullAddress,
      locationPlaceId: placeId,
    });
    await requests.insertRecipients(client, id, recipients);
    await notifications.insertMany(
      client,
      recipients.map((r) => ({
        userId: r.provider_id,
        type: 'request_received',
        title: `New ${service.name} request`,
        body: data.title,
        entityType: 'service_request',
        entityId: id,
      })),
    );
    return id;
  });

  return get(customerId, requestId);
}

export async function get(customerId, requestId) { // returns the details of a service request for the given customer, or 404 if not found
  const row = await requests.findForCustomer(requestId, customerId);
  if (!row) throw new HttpError(404, 'Request not found.');
  return ServiceRequestDto.fromRow(row);
}

export async function listMine(customerId) { // returns a list of service requests for the given customer, sorted by most recent, with the total count of matching requests
  return (await requests.listForCustomer(customerId)).map(ServiceRequestDto.fromRow);
}
