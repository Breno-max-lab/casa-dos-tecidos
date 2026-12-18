// Casa dos Tecidos — PIX dos pedidos do site pelo Mercado Pago (API de Orders)
//
// Ações (POST com JSON):
//   { "acao": "criar",     "codigo": "AB12C", "final_tel": "1234" }  -> gera (ou devolve) o PIX do pedido
//   { "acao": "verificar", "codigo": "AB12C", "final_tel": "1234" }  -> confere no Mercado Pago; cancela se o prazo acabou
//   aviso do Mercado Pago (webhook)                                   -> marca o pedido como pago
//
// Segredos (Supabase › Edge Functions › Secrets):
//   MP_ACCESS_TOKEN    token de produção do Mercado Pago (Suas integrações › Credenciais de produção)
//   MP_WEBHOOK_SECRET  (opcional) assinatura secreta dos webhooks do Mercado Pago
//   MP_PAYER_EMAIL     (opcional) e-mail usado como pagador; o padrão é um e-mail por pedido
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem em toda função do Supabase.
//
// Ao criar a função, desligue "Verify JWT" (o Mercado Pago não envia login).
// No Mercado Pago, configure o webhook com o tópico "Order" apontando para esta função.

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const MP_TOKEN = Deno.env.get("MP_ACCESS_TOKEN") ?? "";
const uuid = () => crypto.randomUUID();
const MP_SECRET = Deno.env.get("MP_WEBHOOK_SECRET") ?? "";
const PAYER_EMAIL = Deno.env.get("MP_PAYER_EMAIL") ?? "";
const PRAZO_MIN = 5;
const MP = "https://api.mercadopago.com";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Pedido = {
  id: string; codigo: string; status: string; cliente_nome: string; cliente_telefone: string;
  total: number; valor_confirmado: number | null; pagamento: string; pago_em: string | null;
  mp_pagamento_id: string | null; pix_copia_cola: string | null; pix_qr_base64: string | null;
  pix_expira_em: string | null;
};

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`banco: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}
async function pedidoPorCodigo(codigo: string): Promise<Pedido | null> {
  const rows = await db(`pedidos?codigo=eq.${encodeURIComponent(codigo)}&select=*&limit=1`);
  return rows?.[0] ?? null;
}
async function atualizar(id: string, patch: Record<string, unknown>): Promise<Pedido> {
  const rows = await db(`pedidos?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(patch) });
  return rows?.[0];
}
async function mp(path: string, init: RequestInit = {}) {
  const r = await fetch(`${MP}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${MP_TOKEN}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Mercado Pago: ${r.status} ${body?.message ?? ""}`.trim());
  return body;
}

const valorDo = (p: Pedido) => Math.round(Number(p.valor_confirmado ?? p.total) * 100) / 100;
const vencido = (p: Pedido) => !!p.pix_expira_em && Date.parse(p.pix_expira_em) < Date.now();
const publico = (p: Pedido) => ({
  codigo: p.codigo,
  status: p.status,
  pago: !!p.pago_em,
  pago_em: p.pago_em,
  valor: valorDo(p),
  expira_em: p.pix_expira_em,
  agora: new Date().toISOString(),
  copia_cola: p.pago_em || vencido(p) ? null : p.pix_copia_cola,
  qr_base64: p.pago_em || vencido(p) ? null : p.pix_qr_base64,
});

// marca o pedido como pago se o pagamento do Mercado Pago foi aprovado e bate com o pedido
const ordemPaga = (o: any) => o?.status === "processed" && (!o.status_detail || o.status_detail === "accredited");
const ordemAberta = (o: any) => o?.status === "action_required" || o?.status === "created";

async function aplicarPagamento(p: Pedido, ordem: any): Promise<Pedido> {
  if (!ordemPaga(ordem) || String(ordem?.external_reference) !== p.codigo) return p;
  if (Number(ordem.total_amount) + 0.009 < valorDo(p)) return p; // valor menor que o do pedido: deixa para a loja conferir
  if (p.pago_em) return p;
  const patch: Record<string, unknown> = { pago_em: ordem.last_updated_date ?? new Date().toISOString(), mp_pagamento_id: String(ordem.id) };
  if (p.status === "cancelado") { // pagou depois do prazo: o pedido volta a valer
    patch.status = "recebido";
    patch.msg_cliente = "Recebemos seu PIX depois do prazo, mas tudo certo: seu pedido continua valendo.";
  }
  return await atualizar(p.id, patch);
}

async function criar(p: Pedido) {
  if (p.pagamento !== "pix_site") return json({ erro: "Este pedido não é para pagar pelo site." }, 400);
  if (p.pago_em) return json(publico(p));
  if (p.status === "cancelado" || vencido(p)) return json({ ...publico(p), status: "cancelado" });
  if (p.mp_pagamento_id && p.pix_copia_cola) return json(publico(p));
  if (!MP_TOKEN) return json({ erro: "PIX indisponível no momento." }, 503);

  const nome = p.cliente_nome.trim().split(/\s+/);
  const valor = valorDo(p).toFixed(2);
  const ordem = await mp("/v1/orders", {
    method: "POST",
    headers: { "X-Idempotency-Key": `pedido-${p.codigo}` },
    body: JSON.stringify({
      type: "online",
      processing_mode: "automatic",
      total_amount: valor,
      external_reference: p.codigo,
      description: `Pedido ${p.codigo} - Casa dos Tecidos`,
      payer: {
        email: PAYER_EMAIL || `pedido.${p.codigo.toLowerCase()}@casadostecidos.com.br`,
        first_name: nome[0] ?? "Cliente",
        last_name: nome.slice(1).join(" ") || "Casa dos Tecidos",
      },
      transactions: {
        payments: [{
          amount: valor,
          payment_method: { id: "pix", type: "bank_transfer" },
          // o Mercado Pago exige pelo menos 30 min; o prazo de 5 min é controlado aqui e a cobrança é cancelada ao vencer
          expiration_time: "PT30M",
        }],
      },
    }),
  });
  const td = ordem?.transactions?.payments?.[0]?.payment_method ?? {};
  const atualizado = await atualizar(p.id, {
    mp_pagamento_id: String(ordem.id),
    pix_copia_cola: td.qr_code ?? null,
    pix_qr_base64: td.qr_code_base64 ?? null,
    pix_expira_em: new Date(Date.now() + PRAZO_MIN * 60_000).toISOString(),
  });
  return json(publico(atualizado));
}

async function verificar(p: Pedido) {
  if (p.pagamento !== "pix_site") return json(publico(p));
  if (!p.pago_em && p.mp_pagamento_id && MP_TOKEN) {
    const ordem = await mp(`/v1/orders/${p.mp_pagamento_id}`);
    p = await aplicarPagamento(p, ordem);
    if (!p.pago_em && vencido(p)) {
      if (ordemAberta(ordem)) await mp(`/v1/orders/${p.mp_pagamento_id}/cancel`, { method: "POST", headers: { "X-Idempotency-Key": uuid() } }).catch(() => null);
      if (p.status === "novo" || p.status === "recebido") {
        p = await atualizar(p.id, { status: "cancelado", msg_cliente: "O tempo para pagar o PIX acabou e o pedido foi cancelado. Se quiser, faça o pedido de novo." });
      }
    }
  } else if (!p.pago_em && vencido(p) && (p.status === "novo" || p.status === "recebido")) {
    p = await atualizar(p.id, { status: "cancelado", msg_cliente: "O tempo para pagar o PIX acabou e o pedido foi cancelado. Se quiser, faça o pedido de novo." });
  }
  return json(publico(p));
}

async function assinaturaOk(req: Request, dataId: string) {
  if (!MP_SECRET) return true; // sem segredo: a segurança vem de consultar o pagamento direto no Mercado Pago
  const sig = req.headers.get("x-signature") ?? "";
  const reqId = req.headers.get("x-request-id") ?? "";
  const parts = Object.fromEntries(sig.split(",").map((s) => s.trim().split("=", 2)));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};request-id:${reqId};ts:${parts.ts};`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(MP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(manifest));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === parts.v1;
}

async function webhook(req: Request, body: any) {
  const url = new URL(req.url);
  const dataId = String(url.searchParams.get("data.id") ?? body?.data?.id ?? url.searchParams.get("id") ?? "");
  const tipo = String(body?.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
  if (!dataId || (tipo && tipo !== "order")) return json({ ok: true });
  if (!(await assinaturaOk(req, dataId))) return json({ erro: "assinatura inválida" }, 401);
  if (!MP_TOKEN) return json({ erro: "sem token" }, 503);
  const ordem = await mp(`/v1/orders/${encodeURIComponent(dataId)}`);
  const codigo = String(ordem?.external_reference ?? "");
  if (!/^[A-Z0-9]{5}$/.test(codigo)) return json({ ok: true });
  const p = await pedidoPorCodigo(codigo);
  if (p) await aplicarPagamento(p, ordem);
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "use POST" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.acao !== "criar" && body?.acao !== "verificar") return await webhook(req, body);

    const codigo = String(body.codigo ?? "").trim().toUpperCase();
    const tel4 = String(body.final_tel ?? "").replace(/\D/g, "");
    if (!/^[A-Z0-9]{5}$/.test(codigo) || tel4.length !== 4) return json({ erro: "Pedido não encontrado." }, 404);
    const p = await pedidoPorCodigo(codigo);
    if (!p || !p.cliente_telefone.endsWith(tel4)) return json({ erro: "Pedido não encontrado." }, 404);
    return body.acao === "criar" ? await criar(p) : await verificar(p);
  } catch (e) {
    console.error(e);
    return json({ erro: "Não foi possível falar com o Mercado Pago agora. Tente de novo." }, 502);
  }
});
