import { createFoodCatalog } from "./food-catalog";
import { createOpenFoodFacts, ProductSourceError } from "./open-food-facts";

const matches = 25;

/** Food data is public and the same for everyone, so nothing here reads a workspace. */
export function createFoodServices() {
  const catalog = createFoodCatalog();
  const products = createOpenFoodFacts();
  const unavailable = (error: unknown) => {
    if (error instanceof ProductSourceError)
      return "source-unavailable" as const;
    throw error;
  };
  return {
    foodSearch: (text: string) => catalog.search(text, matches),
    productSearch: (text: string) =>
      products.search(text, matches).catch(unavailable),
    productByBarcode: (barcode: string) =>
      products.product(barcode).catch(unavailable),
  };
}
