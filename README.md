# Casa dos Tecidos

Site da Casa dos Tecidos (Juruti / Santarém – PA): catálogo de tecidos, provador de combinações, kit de amostras, calculadora de metragem e orçamento enviado pelo WhatsApp.

Publicado em: https://casa-dos-tecidos.onrender.com/

## Estrutura

| Caminho | O que é |
| --- | --- |
| `index.html` | Página única do site (HTML + script principal) |
| `css/site.css` | CSS gerado pelo Tailwind — **não editar à mão** |
| `src/input.css` | Estilos próprios (texturas, animações) + diretivas do Tailwind |
| `tailwind.config.js` | Cores, fontes e sombras da marca |
| `js/interacoes.js` | Animações e interatividade (rolagem, hero, carrossel, etc.) |
| `js/qrcode.js` | Biblioteca de QR Code (qrcode-generator, MIT) |
| `img/` | Logo, mascote, ícones e imagem de prévia de links |

## Editando o visual

O CSS é compilado a partir das classes usadas no `index.html`. Depois de mudar classes no HTML ou estilos em `src/input.css`, gere o CSS de novo:

```bash
npm install
npm run build:css
```

Durante o desenvolvimento, `npm run watch:css` recompila automaticamente a cada alteração. Lembre de fazer commit do `css/site.css` gerado.

## Painel administrativo

Acesse com `#admin` no fim do endereço (ou Ctrl+Shift+A). As edições ficam salvas **apenas no navegador** de quem editou.
