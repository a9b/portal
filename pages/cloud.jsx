import {useState} from "react";
import {Layout,Time} from "../components/Portal";
import {isLocal} from "../lib/access.mjs";
import {cloudSnapshot} from "../lib/store.mjs";

export function getServerSideProps({req,res}) {
  res.setHeader("Cache-Control","private, no-store");
  if (!isLocal(req)) return {notFound:true};
  return {props:{clouds:cloudSnapshot()}};
}

function External({href,children}) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}

function CloudCard({initial}) {
  const [cloud,setCloud] = useState(initial);
  const [pending,setPending] = useState(false);
  const [message,setMessage] = useState("");
  async function refresh() {
    setPending(true);
    setMessage("");
    try {
      const res = await fetch("/api/cloud-health/" + cloud.id,{method:"POST"});
      if (!res.ok) throw new Error();
      setCloud(await res.json());
      setMessage("更新済み");
    } catch {
      setMessage("取得失敗");
    } finally {
      setPending(false);
    }
  }
  const o = cloud.observation;
  return <article className="card">
    <h2>{cloud.name}</h2>
    <nav className="links cloud-links" aria-label={cloud.name + "の管理リンク"}>
      {cloud.links.map(([label,url])=><External key={label} href={url}>{label}</External>)}
    </nav>
    <section className="detail-band" aria-label={cloud.name + "の公開障害"}>
      <h3>公開障害</h3>
      <p>{o ? <>報告中 {o.count}件{o.freshness === "stale" ? " · 前回の結果" : ""}</> : "未取得"}</p>
      {o?.events.length > 0 && <ul className="cloud-events">
        {o.events.map((event,index)=><li key={index}>
          {event.title}{event.region && " · " + event.region} · <Time at={event.startedAt} short />
        </li>)}
      </ul>}
      <p className="meta">出典 <External href={cloud.publicStatus}>{cloud.sourceName}</External>{o && <> · 取得 <Time at={o.observedAt} short /></>}</p>
      <div className="check-actions">
        <button type="button" className="check-button" onClick={refresh} disabled={pending}>{pending ? "取得中" : "公開障害を確認"}</button>
        <span className="meta" role="status">{message}</span>
      </div>
    </section>
  </article>;
}

export default function Cloud({clouds}) {
  return <Layout title="クラウド">
    <div className="heading"><h1>クラウド</h1></div>
    <p className="meta">個別の障害・請求は各コンソールで確認</p>
    <div className="grid">{clouds.map(cloud=><CloudCard key={cloud.id} initial={cloud} />)}</div>
  </Layout>;
}
