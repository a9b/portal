import { Layout, ProductCard, Time } from "../components/Portal";
import { readPage } from "../lib/page-data.mjs";

export const getServerSideProps = (context) => readPage(context);
export default function Home({ view }) {
  return (
    <Layout title="プロダクト一覧">
      <div className="heading">
        <div>
          <h1>プロダクト一覧</h1>
          <p>確認事項と観測結果をプロダクトごとに確認できます。</p>
        </div>
        <div className="timestamp">
          表示時刻
          <br />
          <Time at={view.generatedAt} />
        </div>
      </div>
      <div className="grid">
        {view.products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </Layout>
  );
}
