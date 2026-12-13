# 🧵 Casa dos Tecidos

> Site institucional e catálogo para uma loja de tecidos em Juruti e Santarém (PA).
> **Projeto freelance** entregue para cliente real.

## Destaques

- **Catálogo de tecidos e cores** com modal de detalhes e comparador lado a lado.
- **Provador de combinações (composê)** para testar tecidos juntos.
- **Calculadora de metragem** para peças de costura e decoração.
- **Lista de orçamento** enviada direto pelo **WhatsApp** da loja.
- **Painel do lojista** para gerenciar tecidos e galeria sem editar código (dados salvos no navegador).
- **Assistente "Carretel"** com IA (Gemini) e respostas de reserva quando a API não está disponível.
- **QR Code** para divulgação no ponto físico.
- SEO e compartilhamento: meta description, Open Graph e ícones.
- **Design interativo**: hero animado, faixa de tecidos, seção "Como funciona", animações ao rolar, cartões com inclinação 3D e catálogo em carrossel no celular (respeitando "reduzir movimento").

## Tecnologias

HTML · Tailwind CSS (compilado) · JavaScript puro · Google Gemini API (opcional)

## Como rodar

Não há build. Basta abrir `index.html` ou servir a pasta:

```bash
git clone https://github.com/erik-breno/casa-dos-tecidos.git
cd casa-dos-tecidos
python -m http.server 8080
```

## Estrutura

| Caminho | O que é |
| --- | --- |
| `index.html` | Página única do site (HTML + script principal) |
| `css/site.css` | CSS gerado pelo Tailwind — **não editar à mão** |
| `src/input.css` | Estilos próprios (texturas, animações) + diretivas do Tailwind |
| `tailwind.config.js` | Cores, fontes e sombras da marca |
| `js/interacoes.js` | Animações e interatividade |
| `js/qrcode.js` | Biblioteca de QR Code (qrcode-generator, MIT) |
| `img/` | Logo, mascote, ícones e imagem de prévia de links |

## Editando o visual

O `css/site.css` já vem pronto no repositório, então o site roda sem build. Depois de mudar classes no `index.html` ou estilos em `src/input.css`, gere o CSS de novo e faça commit do arquivo gerado:

```bash
npm install
npm run build:css
```

`npm run watch:css` recompila automaticamente durante o desenvolvimento.

## Autor

**Erik Breno** · [LinkedIn](https://www.linkedin.com/in/erik-breno) · Desenvolvedor freelancer
