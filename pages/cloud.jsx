import {useState} from "react";
import {Layout,Time} from "../components/Portal";
import {isLocal} from "../lib/access.mjs";
import {cloudSnapshot,domainSnapshot} from "../lib/store.mjs";

export function getServerSideProps({req,res}) {
  res.setHeader("Cache-Control","private, no-store");
  if (!isLocal(req)) return {notFound:true};
  return {props:{clouds:cloudSnapshot(),domains:domainSnapshot()}};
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

const expiryDate = new Intl.DateTimeFormat("ja-JP", {timeZone:"Asia/Tokyo",dateStyle:"medium"});

function Domains({initial}) {
  const [domains,setDomains]=useState(initial);
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState("");
  async function refresh() {
    setPending(true);
    setMessage("");
    try {
      const response=await fetch("/api/cloud-domains",{method:"POST"});
      if (!response.ok) throw new Error();
      const data=await response.json();
      setDomains(data.domains);
      setMessage(data.failed.length ? "取得できなかったドメイン " + data.failed.join("、") : "更新済み");
    } catch {
      setMessage("登録情報の取得に失敗");
    } finally {
      setPending(false);
    }
  }
  return <section id="domains" className="card domain-panel" aria-labelledby="domains-heading">
    <h2 id="domains-heading"><img src="/icons/brands/cloudflare.svg" className="brand-icon" width="17" height="17" alt="" /> Cloudflare ドメイン</h2>
    <nav className="links cloud-links" aria-label="Cloudflare の管理リンク">
      <External href={domains.source.registrations}>登録・自動更新</External>
      <External href={domains.source.dns}>DNS 一覧</External>
    </nav>
    <p className="meta">DNS 管理 {domains.items.length}件 · 確認 <Time at={domains.dnsObservedAt} short /></p>
    <ul className="game-list">
      {domains.items.map(({name,dnsUrl,dnsStatus,registration:r})=><li key={name} className="game-row">
        <div className="game-name"><strong>{name}</strong><span className="meta">{dnsStatus==="active" ? "DNS 有効" : "DNS 未確認"}</span></div>
        <div className="game-links">
          {r ? <><span>{r.cloudflareRegistrar ? "Cloudflare Registrar" : r.registrar}</span>
            <span>公開期限 {r.expiresAt ? <time dateTime={r.expiresAt}>{expiryDate.format(new Date(r.expiresAt))}</time> : "未公表"}</span>
            <span className="meta"><External href={r.source}>RDAP</External> <Time at={r.observedAt} short /></span></> : <span className="meta">登録情報 未取得</span>}
          <External href={dnsUrl}>DNS 設定</External>
        </div>
      </li>)}
    </ul>
    <div className="check-actions">
      <button type="button" className="check-button" onClick={refresh} disabled={pending}>{pending ? "取得中" : "公開登録情報を更新"}</button>
      <span className="meta" role="status">{message}</span>
    </div>
  </section>;
}

export default function Cloud({clouds,domains}) {
  return <Layout title="クラウド">
    <div className="heading"><h1>クラウド</h1></div>
    <p className="meta">個別の障害・請求は各コンソールで確認</p>
    <div className="grid">{clouds.map(cloud=><CloudCard key={cloud.id} initial={cloud} />)}</div>
    <Domains initial={domains} />
  </Layout>;
}
