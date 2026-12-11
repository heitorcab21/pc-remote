# PC Remote — controle seu PC pelo celular

Funciona como o Unified Remote: um **programa no PC** e um **app no celular** (PWA, instala direto pelo navegador, sem loja e sem APK). Grátis e sem anúncios.

## ⬇ Downloads

<p align="center">
  <a href="https://heitorcab21.github.io/pc-remote/"><img alt="Instalar app no celular" src="https://img.shields.io/badge/%F0%9F%93%B1%20Instalar%20app%20no%20celular-PWA-43a047?style=for-the-badge"></a>
  &nbsp;
  <a href="https://github.com/heitorcab21/pc-remote/releases/latest/download/PCRemote.exe"><img alt="Baixar para Windows" src="https://img.shields.io/badge/%F0%9F%92%BB%20Baixar%20para%20Windows-PCRemote.exe-1e6fd9?style=for-the-badge"></a>
</p>

Os dois também estão na página do app: **https://heitorcab21.github.io/pc-remote/**

## Como usar

1. No PC, baixe e abra o **PCRemote.exe**. Se aparecer "O Windows protegeu o computador", clique em **Mais informações → Executar assim mesmo**.
2. Quando o Firewall do Windows perguntar, clique em **Permitir**.
3. Abre a **janela do PC Remote** com os **QR codes** e o aviso "PC Remote está rodando" (mostra também quando o celular conecta). Fechar a janela só esconde: ele continua rodando como **ícone perto do relógio** e passa a **iniciar sozinho com o Windows**. Com o celular no **mesmo Wi-Fi**, escaneie o QR **"App instalável"** com a câmera do celular, ou abra o app e toque em **📷 Escanear QR code do PC** (a câmera abre dentro do app).
4. No celular, toque em **Autorizar este PC** e, no aviso do navegador, escolha **Avançado → Continuar** (o certificado é do seu próprio PC). Se o Chrome pedir acesso à rede local, toque em **Permitir**.
5. Toque em ⚙ → **Instalar** (ou menu ⋮ → **Instalar app**) para ficar na tela inicial.

Prefere rodar pelo código? Com Python instalado, dê dois cliques em `iniciar.bat`.

> Usa NordVPN? Ative "Permitir descoberta de dispositivos na rede local" (Invisibilidade na LAN desligada), senão o celular não encontra o PC.

### App instalável x direto no navegador
- **App instalável** (QR "App instalável", hospedado no GitHub): tudo funciona, inclusive o **microfone** para comandos de voz e gravar **tags NFC**.
- **Direto no navegador** (QR "Direto", `http://IP:8000`): não precisa autorizar nada, mas o microfone do navegador e a gravação de NFC não funcionam (use o 🎤 do teclado do celular).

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
- **Desbloquear a tela de senha do Windows**: o Windows não deixa programas digitarem na tela de entrada/bloqueio. Para usar o PC sem teclado, ative a entrada automática (Sysinternals **Autologon** ou `netplwiz`) e em Configurações → Contas → Opções de entrada deixe **"Exigir entrada" = Nunca**.

## Atualizar o programa do PC

A partir da v1.5.0 não precisa apagar e baixar de novo: na janela do PC Remote clique em **🔄 Buscar atualização** (ou no celular: Configurações → **Programa do PC**). Ele baixa a versão nova do GitHub, troca o arquivo e reabre sozinho. Ao abrir, ele também confere se tem versão nova e avisa.

## Celular como microfone do PC

Controle **🎤 Celular como microfone do PC** (no app instalável). O áudio vai para um cabo de áudio virtual e os programas do PC (Claude, Discord, Meet, jogos) usam como microfone:

1. Na janela do PC Remote (ou no app, na tela do microfone) toque em **Instalar microfone virtual**: o PC baixa o **VB-CABLE** (grátis, site oficial vb-audio.com) e o Windows pede para clicar em **Sim** na tela do PC. Se pedir, reinicie.
2. No app, toque no 🎤 (também fica ao lado da caixa de digitar no Mouse: toque liga/desliga, segure para falar só enquanto segura). No programa do PC escolha o microfone **CABLE Output (VB-Audio Virtual Cable)**.

## Segurança
O endereço tem um código secreto (`?t=...`), guardado em `PCRemote-dados/config.json` (ao lado do .exe) ou `data/config.json` (rodando pelo código). Só quem tem esse código controla o PC. Para trocar o código, apague esse `config.json` e reinicie (vai precisar escanear o QR de novo).

## Iniciar junto com o Windows
O `PCRemote.exe` já se configura para iniciar com o Windows na primeira vez que você abre. Para desligar, clique com o botão direito no ícone do PC Remote perto do relógio → **Iniciar com o Windows**. Também dá para desmarcar **Iniciar com o Windows** na própria janela. No menu do ícone: **Abrir PC Remote** e **Sair**.

Se mudar o `PCRemote.exe` de pasta, abra-o uma vez pelo novo lugar para atualizar o início automático.
