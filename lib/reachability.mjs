import { catalog } from "./catalog.mjs";

export async function observeReachability(id, request = fetch) {
  const product = catalog.find((p) => p.id === id);
  const target = product?.monitor === false ? null : product?.healthTarget || product?.production;
  if (!target) return null;
  let value = "down";
  let source;
  try {
    const { status } = await request(target, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
    });
    if (status >= 200 && status < 400) value = "up";
    source = `手動 HEAD ${target} · HTTP ${status}`;
  } catch {
    source = `手動 HEAD ${target} · 通信失敗`;
  }
  return { source, value, observedAt: new Date().toISOString() };
}
