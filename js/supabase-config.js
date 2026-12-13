/*
 * Conexão com o Supabase (banco de dados online do painel admin).
 *
 * Preencha com os dados do seu projeto em: Supabase → Project Settings → API
 *   - url:     "Project URL"            (ex: https://abcdefgh.supabase.co)
 *   - anonKey: chave "anon" / "public"  (começa com eyJ... ou sb_publishable_...)
 *
 * Essas duas informações são PÚBLICAS por natureza e podem ficar no site:
 * quem protege os dados são as regras de segurança criadas pelo supabase/setup.sql.
 * NUNCA coloque aqui a chave "service_role" / "secret".
 *
 * Deixando em branco, o painel continua funcionando só no navegador (modo local).
 */
window.SUPABASE_CONFIG = {
    url: 'https://cvbjftdvymndglxeyskj.supabase.co',
    anonKey: 'sb_publishable_wlCAOWNSNznGQw_S4byehQ_3ilEcnpl'
};
