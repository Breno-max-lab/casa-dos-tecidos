# 🧵 Casa dos Tecidos

> Site institucional e catálogo para uma loja de tecidos em Juruti (PA), com envio para Santarém e cidades vizinhas.
> **Projeto freelance** entregue para cliente real.

**[▶️ Ver o site no ar](https://casa-dos-tecidos.onrender.com/)**

![Página inicial da Casa dos Tecidos](docs/img/casa-home.jpg)

## Destaques

- **Catálogo de tecidos e cores** com modal de detalhes e comparador lado a lado.
- **Provador de combinações (composê)** para testar tecidos juntos.
- **Calculadora de metragem** para peças de costura e decoração.
- **Lista de orçamento** enviada direto pelo **WhatsApp** da loja.
- **Painel do lojista** para gerenciar tecidos, galeria, textos e fretes sem editar código, com dados publicados para todos via **Supabase** (ou salvos só no navegador, se o Supabase não estiver configurado).
- **Assistente "Carretel"** com IA (Gemini) e respostas de reserva quando a API não está disponível.
- **QR Code** para divulgação no ponto físico.
- SEO e compartilhamento: meta description, Open Graph e ícones.
- **Design interativo**: hero animado, faixa de tecidos, seção "Como funciona", animações ao rolar, cartões com inclinação 3D e catálogo em carrossel no celular (respeitando "reduzir movimento").

![Calculadora de metragem](docs/img/casa-calculadora.jpg)

## Tecnologias

HTML · Tailwind CSS (compilado) · JavaScript puro · Supabase (banco, login e imagens) · Google Gemini API (opcional)

## Como rodar

Não há build. Basta abrir `index.html` ou servir a pasta:

```bash
git clone https://github.com/erik-breno/casa-dos-tecidos.git
cd casa-dos-tecidos
python -m http.server 8080
```

> O site está hospedado no plano gratuito do Render: se ficou um tempo sem visitas, a primeira abertura pode levar até 1 minuto.

## Estrutura

| Caminho | O que é |
| --- | --- |
| `index.html` | Página única do site (HTML + script principal) |
| `css/site.css` | CSS gerado pelo Tailwind — **não editar à mão** |
| `src/input.css` | Estilos próprios (texturas, animações) + diretivas do Tailwind |
| `tailwind.config.js` | Cores, fontes e sombras da marca |
| `js/interacoes.js` | Animações e interatividade |
| `js/qrcode.js` | Biblioteca de QR Code (qrcode-generator, MIT) |
| `js/supabase-config.js` | Endereço e chave pública do projeto Supabase |
| `js/nuvem.js` | Leitura e gravação dos dados do painel no Supabase |
| `js/vendor/supabase.js` | Biblioteca oficial do Supabase (carregada só no painel admin) |
| `supabase/setup.sql` | Cria tabela, regras de segurança e pasta de imagens no Supabase |
| `img/` | Logo, mascote, ícones e imagem de prévia de links |

## Editando o visual

O `css/site.css` já vem pronto no repositório, então o site roda sem build. Depois de mudar classes no `index.html` ou estilos em `src/input.css`, gere o CSS de novo e faça commit do arquivo gerado:

```bash
npm install
npm run build:css
```

`npm run watch:css` recompila automaticamente durante o desenvolvimento.

## Painel admin online (Supabase)

Com o Supabase configurado, o que o lojista edita no painel (tecidos, fotos, textos, fretes, contato) fica visível para **todos os visitantes** na hora. Sem configuração, o painel continua funcionando só no navegador de quem editou.

**1. Criar o projeto** — em [supabase.com](https://supabase.com), crie uma conta gratuita e um novo projeto (região *South America (São Paulo)*).

**2. Criar o usuário do lojista** — *Authentication → Users → Add user → Create new user*: informe e-mail e senha e marque *Auto Confirm User*.

**3. Bloquear cadastros públicos** — *Authentication → Sign In / Providers*: desative *Allow new users to sign up*.

**4. Rodar o script** — *SQL Editor → New query*: cole o conteúdo de `supabase/setup.sql`, troque `troque-pelo-seu-email@exemplo.com` pelo e-mail do passo 2 e clique em *Run*.

**5. Conectar o site** — *Project Settings → API*: copie a **Project URL** e a chave **anon / publishable** para `js/supabase-config.js`, faça commit e aguarde o deploy.

> A URL e a chave *anon* são públicas por natureza; quem protege os dados são as regras criadas no passo 4. **Nunca** use a chave *service_role / secret* no site.

**6. Primeira publicação** — abra o site com `#admin` no fim do endereço, entre com o e-mail e a senha do passo 2 e salve qualquer aba: os dados atuais passam a valer para todos. A senha do lojista é trocada pelo próprio Supabase (*Authentication → Users*).

## Direitos

Código publicado com autorização da Casa dos Tecidos, para fins de portfólio. Todos os direitos reservados.

Não há licença de uso: o código pode ser lido, mas não pode ser copiado, modificado nem reutilizado sem autorização. A marca, a logo, o mascote e as fotos pertencem à Casa dos Tecidos.

## Autor

**Erik Breno** · [LinkedIn](https://www.linkedin.com/in/erik-breno) · Desenvolvedor freelancer

## Pedidos pelo site e acompanhamento

A cliente monta a lista, informa nome e WhatsApp e toca em **Fazer Pedido**. O pedido vai direto para o PDV da loja (com aviso sonoro e ficha impressa) e ela recebe um **número de pedido**. Em **Meu pedido** (`#pedido` no endereço) ela acompanha a situação com o número e os 4 últimos dígitos do telefone: *Recebido → Confirmado → Em separação → Pronto → Entregue*, além do valor confirmado e de uma mensagem da loja. A página atualiza sozinha a cada minuto e o aparelho lembra os últimos pedidos.

O WhatsApp continua como opção ("Falar com a loja"). Se o pedido não puder ser registrado (sem internet ou Supabase fora do ar), o carrinho é mantido e aparece o botão para enviar pelo WhatsApp.

**Ativar / atualizar:** *SQL Editor → New query*: cole `supabase/pedidos.sql` e clique em *Run* (depois do `setup.sql`). O arquivo pode ser rodado de novo a cada atualização.

- Visitantes **não leem** a tabela: só criam pedidos pela função `criar_pedido` (dados validados, até 3 pedidos por telefone a cada 10 minutos) e consultam pela função `consultar_pedido`, que exige número + final do telefone e não devolve telefone nem endereço.
- Só o e-mail cadastrado em `site_admins` lê e altera os pedidos (o PDV entra com esse login), e só a situação, a confirmação, o valor confirmado e as mensagens.
