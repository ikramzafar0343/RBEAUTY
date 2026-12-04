/** One header-search result as returned by `GET /bff/search`. */
export type SearchHit = {
  id: string;
  title: string;
  sku: string;
  price: number;
  image: string | null;
  currency: string;
};
