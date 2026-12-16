import * as catalogue from '../repositories/catalogue.repository.js';
import { HttpError } from '../utils/httpError.js';
import { CategoryDto, ServiceDto } from '../dto/catalogue.response.dto.js';

export async function listCategories() {
  return (await catalogue.listCategoriesWithSubcategories()).map(CategoryDto.fromRow);
}

export async function getCategory(slug) {
  const category = (await listCategories()).find((c) => c.slug === slug);
  if (!category) throw new HttpError(404, 'This service category does not exist.');
  return category;
}

export async function listPopular() {
  return (await catalogue.listPopularSubcategories(8)).map(ServiceDto.fromPopularRow);
}

export async function listTopRated() {
  return (await catalogue.listTopRatedSubcategories(6)).map(ServiceDto.fromTopRatedRow);
}
