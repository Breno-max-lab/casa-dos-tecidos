/*
 * Casa dos Tecidos — dados do site na nuvem (Supabase).
 *
 * - Visitantes: uma única leitura leve (fetch) da tabela "site_content".
 * - Painel admin: a biblioteca oficial do Supabase só é carregada quando alguém
 *   abre o login, para não pesar no site.
 * - Sem configuração em js/supabase-config.js, tudo continua no modo local.
 */
(function () {
    'use strict';

    const cfg = window.SUPABASE_CONFIG || {};
    const url = String(cfg.url || '').trim().replace(/\/+$/, '');
    const anonKey = String(cfg.anonKey || '').trim();
    const enabled = /^https:\/\/.+/.test(url) && anonKey.length > 20;

    const TABLE = 'site_content';
    const BUCKET = 'imagens';
    const KEYS = { fabrics: 'fabrics', config: 'config', inspirations: 'inspirations' };

    let clientPromise = null;
    let currentSession = null;

    /* ---------- Leitura pública (visitantes) ---------- */
    async function fetchAll() {
        if (!enabled) return null;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
            const res = await fetch(`${url}/rest/v1/${TABLE}?select=key,data`, {
                // Chaves novas (sb_publishable_...) não são JWT: vão só no cabeçalho "apikey"
                headers: anonKey.startsWith('sb_') ? { apikey: anonKey } : { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
                signal: controller.signal,
                cache: 'no-store'
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const rows = await res.json();
            const out = {};
            (Array.isArray(rows) ? rows : []).forEach(r => {
                if (r && r.key && r.data !== undefined && r.data !== null) out[r.key] = r.data;
            });
            return out;
        } finally {
            clearTimeout(timer);
        }
    }

    /* ---------- Pedido do site (visitante) ---------- */
    // Grava o pedido pela função criar_pedido (validada no banco) e devolve o código.
    async function createOrder(payload) {
        if (!enabled) throw new Error('Supabase não configurado.');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
            const headers = anonKey.startsWith('sb_') ? { apikey: anonKey } : { apikey: anonKey, Authorization: `Bearer ${anonKey}` };
            const res = await fetch(`${url}/rest/v1/rpc/criar_pedido`, {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({ p: payload }),
                signal: controller.signal,
                cache: 'no-store'
            });
            const body = await res.json().catch(() => null);
            if (!res.ok) {
                const err = new Error((body && body.message) || `HTTP ${res.status}`);
                err.userFacing = !!(body && body.code === 'P0001');
                throw err;
            }
            return typeof body === 'string' ? body : null;
        } finally {
            clearTimeout(timer);
        }
    }

    // Consulta um pedido pelo código + 4 últimos dígitos do telefone (função consultar_pedido)
    async function trackOrder(codigo, finalTel) {
        if (!enabled) throw new Error('Supabase não configurado.');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        try {
            const headers = anonKey.startsWith('sb_') ? { apikey: anonKey } : { apikey: anonKey, Authorization: `Bearer ${anonKey}` };
            const res = await fetch(`${url}/rest/v1/rpc/consultar_pedido`, {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({ p_codigo: codigo, p_final_tel: finalTel }),
                signal: controller.signal,
                cache: 'no-store'
            });
            const body = await res.json().catch(() => null);
            if (!res.ok) throw new Error((body && body.message) || `HTTP ${res.status}`);
            return body && typeof body === 'object' ? body : null;
        } finally {
            clearTimeout(timer);
        }
    }

    // PIX do pedido pelo Mercado Pago (função "pix" do Supabase): acao = 'criar' | 'verificar'
    async function pixOrder(acao, codigo, finalTel) {
        if (!enabled) throw new Error('Supabase não configurado.');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);
        try {
            const headers = anonKey.startsWith('sb_') ? { apikey: anonKey } : { apikey: anonKey, Authorization: `Bearer ${anonKey}` };
            const res = await fetch(`${url}/functions/v1/pix`, {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({ acao, codigo, final_tel: finalTel }),
                signal: controller.signal,
                cache: 'no-store'
            });
            const body = await res.json().catch(() => null);
            if (!res.ok) { const e = new Error((body && body.erro) || `HTTP ${res.status}`); e.userFacing = !!(body && body.erro); throw e; }
            return body;
        } finally {
            clearTimeout(timer);
        }
    }

    /* ---------- Cliente oficial (só para o painel admin) ---------- */
    function loadScript(src) {
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = () => reject(new Error('Não foi possível carregar a biblioteca do Supabase.'));
            document.head.appendChild(s);
        });
    }

    function getClient() {
        if (!enabled) return Promise.reject(new Error('Supabase não configurado.'));
        if (!clientPromise) {
            clientPromise = (window.supabase ? Promise.resolve() : loadScript('js/vendor/supabase.js'))
                .then(() => {
                    const client = window.supabase.createClient(url, anonKey, {
                        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'casa_dos_tecidos_auth' }
                    });
                    client.auth.onAuthStateChange((_event, session) => { currentSession = session; });
                    return client;
                })
                .catch(err => { clientPromise = null; throw err; });
        }
        return clientPromise;
    }

    async function getSession() {
        if (!enabled) return null;
        const client = await getClient();
        const { data } = await client.auth.getSession();
        currentSession = data?.session || null;
        return currentSession;
    }

    async function signIn(email, password) {
        const client = await getClient();
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        currentSession = data.session;
        return data.session;
    }

    async function signOut() {
        if (!enabled) return;
        const client = await getClient();
        await client.auth.signOut();
        currentSession = null;
    }

    function isLoggedIn() {
        return !!currentSession;
    }

    function userEmail() {
        return currentSession?.user?.email || '';
    }

    /* ---------- Gravação (somente administradores, garantido pelas regras do banco) ---------- */
    async function saveAll({ fabrics, config, inspirations }) {
        const client = await getClient();
        const now = new Date().toISOString();
        const rows = [];
        if (fabrics) rows.push({ key: KEYS.fabrics, data: fabrics, updated_at: now });
        if (config) rows.push({ key: KEYS.config, data: config, updated_at: now });
        if (inspirations) rows.push({ key: KEYS.inspirations, data: inspirations, updated_at: now });
        const { error } = await client.from(TABLE).upsert(rows, { onConflict: 'key' });
        if (error) throw error;
    }

    /* ---------- Imagens: redimensiona no navegador antes de enviar ---------- */
    function loadImageFromFile(file) {
        return new Promise((resolve, reject) => {
            const objectUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => { URL.revokeObjectURL(objectUrl); resolve(img); };
            img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Arquivo de imagem inválido.')); };
            img.src = objectUrl;
        });
    }

    async function resizeImage(file, maxSize = 1600, quality = 0.85) {
        const img = await loadImageFromFile(file);
        const scale = Math.min(1, maxSize / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const toBlob = (type) => new Promise(res => canvas.toBlob(res, type, quality));
        let blob = await toBlob('image/webp');
        let type = 'image/webp';
        if (!blob || blob.type !== 'image/webp') { blob = await toBlob('image/png'); type = 'image/png'; }
        return { blob, type, width: w, height: h };
    }

    function blobToDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }

    async function uploadImage(file, folder) {
        const client = await getClient();
        const { blob, type } = await resizeImage(file);
        const ext = type === 'image/webp' ? 'webp' : 'png';
        const safeFolder = String(folder || 'geral').replace(/[^a-z0-9-]/gi, '');
        const path = `${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await client.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false });
        if (error) throw error;
        const { data } = client.storage.from(BUCKET).getPublicUrl(path);
        return data.publicUrl;
    }

    /**
     * Prepara uma imagem enviada no painel:
     * - logado no Supabase: envia para o Storage e devolve a URL pública;
     * - modo local: devolve uma imagem reduzida em data URL (ocupa bem menos espaço).
     */
    async function prepareImage(file, folder) {
        if (enabled && isLoggedIn()) return uploadImage(file, folder);
        const { blob } = await resizeImage(file, 1000, 0.8);
        return blobToDataUrl(blob);
    }

    function describeError(err) {
        const msg = String(err?.message || err || '');
        if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
        if (/email not confirmed/i.test(msg)) return 'Confirme o e-mail desse usuário no Supabase antes de entrar.';
        if (/row-level security|permission denied|not authorized|403|401/i.test(msg)) return 'Este usuário não tem permissão de administrador no Supabase.';
        if (/failed to fetch|network|abort/i.test(msg)) return 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
        return msg || 'Erro desconhecido.';
    }

    window.CloudStore = {
        enabled,
        fetchAll,
        createOrder,
        trackOrder,
        pixOrder,
        getSession,
        signIn,
        signOut,
        isLoggedIn,
        userEmail,
        saveAll,
        uploadImage,
        prepareImage,
        describeError
    };
})();
