# PC Remote — controle seu PC pelo celular

Funciona como o Unified Remote: um **servidor no PC** (Python) e um **app no celular** (PWA, abre no navegador e pode ser instalado na tela inicial). Não precisa instalar APK e não tem anúncio nem assinatura.

## Como usar

1. Dê dois cliques em **`iniciar.bat`** (na primeira vez ele instala o que falta).
2. Se o Windows perguntar, **permita o Python no Firewall** (redes privadas).
3. Abre no PC uma página com **QR code**. Escaneie com a câmera do celular (os dois na **mesma rede Wi-Fi**).
4. No Chrome do celular: menu ⋮ → **Adicionar à tela inicial**.

> Usa NordVPN? Ative "Permitir descoberta de dispositivos na rede local" (Invisibilidade na LAN desligada), senão o celular não encontra o PC.

### Conexão normal x segura
- **HTTP** (`:8000`): tudo funciona, exceto o microfone do navegador, NFC e "instalar como app".
- **HTTPS** (`:8443`): libera voz, NFC e instalação. O Chrome mostra "Sua conexão não é particular" porque o certificado é do seu próprio PC: toque em **Avançado → Continuar**.

## O que tem

| Recurso | Onde |
|---|---|
| Mouse / trackpad com gestos (toque, 2 dedos rolam, toque com 2 dedos = botão direito, toque duplo e segure = arrastar) | Mouse / Trackpad |
| Teclado ao vivo + **teclado estendido** (Ctrl/Alt/Shift/Win fixos, F1–F12, setas, combinações) | Teclado, e o botão ⌨ no topo de qualquer tela |
| **Duplicação de tela** ao vivo, tocar na imagem clica no PC, segurar = botão direito, zoom, vários monitores | Duplicação de tela |
| **Comandos de voz** em português ("abrir youtube", "volume 30", "pesquisar ...", "digitar ...", "desligar tela") | Comandos de voz |
| **Ações rápidas** na tela inicial + atalhos do ícone (segure o ícone do app instalado) | Tela inicial |
| **Controles remotos personalizados** (editor, cores, sequências de ações, importar/exportar) | Criar remoto personalizado |
| **Ações via NFC**: grava uma ação numa tag; encostou o celular, o PC executa | Ações via NFC |
| 53 controles: Spotify, YouTube, Netflix, Prime, Disney+, Max, Globoplay, Twitch, VLC, MPC, PotPlayer, Kodi, Plex, navegadores, PowerPoint, Word, Excel, Meet/Zoom/Teams, Discord, VS Code, OBS, Steam, Game Bar, WASD... | Tela inicial |
| Energia (bloquear, suspender, desligar/reiniciar com 10 s para cancelar, desligar tela), volume, brilho | Básico / Sistema |
| Janelas abertas, gerenciador de tarefas, arquivos (abrir no PC, baixar, enviar do celular p/ PC), área de transferência, executar comando | Sistema |

Dica: **segure qualquer botão** para adicioná-lo às ações rápidas, gravar numa tag NFC ou copiar um link que executa a ação (útil para Tasker / atalhos).

### O que não dá para fazer
- **Ações via IV (infravermelho)**: o navegador não tem acesso ao emissor IR do celular. Isso só dá com app nativo Android.
- **Widgets na tela inicial do Android**: PWA não cria widgets. Os substitutos são as ações rápidas do ícone, os links de ação e as tags NFC.

## Segurança
O endereço tem um código secreto (`?t=...`), guardado em `data/config.json`. Só quem tem esse código controla o PC. Para trocar o código, apague `data/config.json` e reinicie (vai precisar escanear o QR de novo).

## Iniciar junto com o Windows (opcional)
Win+R → `shell:startup` → crie ali um atalho para o `iniciar.bat`.
