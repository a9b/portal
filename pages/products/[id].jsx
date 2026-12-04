import { Layout, ProductCard } from "../../components/Portal";
import { readPage } from "../../lib/page-data.mjs";

export function getServerSideProps(context) {
  const result = readPage(context);
  return result.props ? {props: {...result.props, showLaunch: context.query.launch === "1"}} : result;
}
export default function Detail({ product, showLaunch }) {
  return (
    <Layout title={product.name}>
      <nav className="breadcrumb" aria-label="パンくず">
        <a href="/">プロダクト一覧</a>
        <span> / </span>
        {product.name}
      </nav>
      <div className="heading">
        <h1><img src={product.icon} width="40" height="40" alt="" /> {product.name}</h1>
      </div>
      <ProductCard product={product} detail showLaunch={showLaunch} />
    </Layout>
  );
}
