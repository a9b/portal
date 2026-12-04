import { isLocal } from "./access.mjs";
import { snapshot } from "./store.mjs";

export function readPage({ req, res, params }) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!isLocal(req)) return { notFound: true };
  const view = snapshot();
  if (!params?.id) return { props: { view } };
  const product = view.products.find((p) => p.id === params.id);
  return product ? { props: { product } } : { notFound: true };
}
