import { isLocal } from "../../../lib/access.mjs";
import { catalog } from "../../../lib/catalog.mjs";
import { localStatus } from "../../../lib/local-launch.mjs";

export async function getServerSideProps({req, res, params, query}) {
  res.setHeader("Cache-Control", "private, no-store");
  const product = catalog.find(p => p.id === params.id);
  if (!isLocal(req) || !product) return {notFound: true};
  const initial = query.manage === "1" ? null : await localStatus(product.id, {fresh: true});
  return {redirect: {
    destination: initial?.state === "ready" ? initial.url : "/products/" + product.id + "?launch=1",
    permanent: false,
  }};
}
export default function LocalEntry() { return null; }
