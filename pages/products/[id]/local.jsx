import { Layout, LocalLauncher } from "../../../components/Portal";
import { isLocal } from "../../../lib/access.mjs";
import { catalog } from "../../../lib/catalog.mjs";
import { localStatus } from "../../../lib/local-launch.mjs";

export async function getServerSideProps({req, res, params, query}) {
  res.setHeader("Cache-Control", "private, no-store");
  const product = catalog.find(p => p.id === params.id);
  if (!isLocal(req) || !product) return {notFound: true};
  const initial = await localStatus(product.id);
  const managing = query.manage === "1";
  if (initial.state === "ready" && !managing)
    return {redirect: {destination: initial.url, permanent: false}};
  return {props: {product: {id: product.id, name: product.name, local: product.local}, initial, managing}};
}

export default function LocalPage({product, initial, managing}) {
  return <Layout title={product.name + " ローカル起動"}>
    <nav className="breadcrumb" aria-label="パンくず"><a href={"/products/" + product.id}>{product.name} の詳細</a></nav>
    <div className="heading"><h1>{product.name}</h1></div>
    <LocalLauncher product={product} initial={initial} managing={managing} />
  </Layout>;
}
