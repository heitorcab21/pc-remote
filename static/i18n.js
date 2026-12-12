// Tradução do app: português (original), inglês e espanhol.
// Por padrão usa o idioma do celular; dá para trocar em Configurações → Idioma.
// Funciona sozinho: tudo que aparece na tela (textos, dicas, avisos) é trocado pelo dicionário abaixo.
(() => {
  const pick = () => {
    const saved = localStorage.getItem('pcr-lang');
    if (saved === 'pt' || saved === 'en' || saved === 'es') return saved;
    const l = (navigator.languages && navigator.languages[0] || navigator.language || 'pt').toLowerCase();
    return l.startsWith('pt') ? 'pt' : l.startsWith('es') ? 'es' : 'en';
  };
  const LANG = pick();
  window.PCR_LANG = LANG;
  window.setLang = (l) => { if (l === 'auto') localStorage.removeItem('pcr-lang'); else localStorage.setItem('pcr-lang', l); location.reload(); };
  document.documentElement.lang = LANG === 'pt' ? 'pt-BR' : LANG;
  window.tr = (s) => s;
  if (LANG === 'pt') return;
  const COL = LANG === 'en' ? 1 : 2;

  // português ¦ inglês ¦ espanhol
  const RAW = `
Mouse e teclado¦Mouse & keyboard¦Ratón y teclado
Idioma¦Language¦Idioma
✅ Pronto! Toque aqui para instalar¦✅ Ready! Tap here to install¦✅ ¡Listo! Toca aquí para instalar
Instalar no iPhone¦Install on iPhone¦Instalar en iPhone
Preparando a instalação...¦Getting the install ready...¦Preparando la instalación...
O app já está instalado: abra pelo ícone PC Remote na tela inicial¦The app is already installed: open it from the PC Remote icon on your home screen¦La app ya está instalada: ábrela desde el icono PC Remote en la pantalla de inicio
Instalar o app no celular¦Install the app on your phone¦Instalar la app en el teléfono
⚠️ PARA INSTALAR, O CELULAR NÃO PODE ESTAR CONECTADO A UM PC. INSTALE ANTES DE CONECTAR.¦⚠️ TO INSTALL, THE PHONE MUST NOT BE CONNECTED TO A PC. INSTALL BEFORE CONNECTING.¦⚠️ PARA INSTALAR, EL TELÉFONO NO PUEDE ESTAR CONECTADO A UN PC. INSTALA ANTES DE CONECTAR.
⚠️ PARA INSTALAR, O CELULAR NÃO PODE ESTAR CONECTADO A UM PC.¦⚠️ TO INSTALL, THE PHONE MUST NOT BE CONNECTED TO A PC.¦⚠️ PARA INSTALAR, EL TELÉFONO NO PUEDE ESTAR CONECTADO A UN PC.
⛓️‍💥 Desvincular PC (desconectar e esquecer este PC)¦⛓️‍💥 Unlink PC (disconnect and forget this PC)¦⛓️‍💥 Desvincular PC (desconectar y olvidar este PC)
⛓️‍💥 Desvincular PC¦⛓️‍💥 Unlink PC¦⛓️‍💥 Desvincular PC
Desvincular este PC? O celular desconecta e esquece o PC. Para conectar de novo, escaneie o QR code do PC.¦Unlink this PC? The phone disconnects and forgets it. To connect again, scan the PC's QR code.¦¿Desvincular este PC? El teléfono se desconecta y olvida el PC. Para conectar de nuevo, escanea el código QR del PC.
Toque aqui para abrir a confirmação do Chrome¦Tap here to open Chrome's install prompt¦Toca aquí para abrir la confirmación de Chrome
Nesta tela o app não conecta ao PC, para o Chrome liberar a instalação. Se o botão não abrir a confirmação, toque nos ⋮ do Chrome → Instalar app.¦On this screen the app doesn't connect to the PC, so Chrome allows installing. If the button doesn't open the prompt, tap Chrome's ⋮ → Install app.¦En esta pantalla la app no se conecta al PC, para que Chrome permita instalar. Si el botón no abre la confirmación, toca los ⋮ de Chrome → Instalar app.
← Voltar sem instalar¦← Back without installing¦← Volver sin instalar
✅ Instalado! Abra pelo ícone PC Remote na tela inicial.¦✅ Installed! Open it from the PC Remote icon on your home screen.¦✅ ¡Instalado! Ábrelo desde el icono PC Remote en la pantalla de inicio.
Aguarde uns segundos e toque de novo, ou use ⋮ → Instalar app¦Wait a few seconds and tap again, or use ⋮ → Install app¦Espera unos segundos y toca de nuevo, o usa ⋮ → Instalar app
Fica na tela inicial, abre em tela cheia e funciona como um app¦Lives on your home screen, opens full screen and works like an app¦Queda en la pantalla de inicio, abre a pantalla completa y funciona como una app
App instalado! Abra pelo ícone na tela inicial¦App installed! Open it from the home screen icon¦¡App instalada! Ábrela desde el icono en la pantalla de inicio
Algo precisa de atenção: toque para ver¦Something needs attention: tap to see¦Algo necesita atención: toca para ver
Programa do PC desatualizado: atualize aqui embaixo¦PC program out of date: update it below¦Programa del PC desactualizado: actualízalo abajo
Tem versão nova do programa do PC: atualize aqui embaixo¦A new PC program version is out: update it below¦Hay una versión nueva del programa del PC: actualízalo abajo
Conectado. Veja os itens em amarelo.¦Connected. See the items in yellow.¦Conectado. Mira los elementos en amarillo.
Tem versão nova do app do celular¦A new phone app version is out¦Hay una versión nueva de la app del teléfono
🔄 Atualizar o app do celular¦🔄 Update the phone app¦🔄 Actualizar la app del teléfono
, e mídia¦, and media¦, y multimedia
Abra pelo¦Open it through the¦Ábrelo por el
toque em¦tap¦toca
toque no menu¦tap the menu¦toca el menú
(ou¦(or¦(o
Automático (idioma do celular)¦Automatic (phone language)¦Automático (idioma del teléfono)
O controle principal: trackpad, teclado, Ctrl/Alt/Win, microfone e tela cheia¦The main control: trackpad, keyboard, Ctrl/Alt/Win, microphone and full screen¦El control principal: trackpad, teclado, Ctrl/Alt/Win, micrófono y pantalla completa
Espelhar tela + mouse e teclado¦Screen mirror + mouse & keyboard¦Duplicar pantalla + ratón y teclado
Veja a tela do PC e controle tudo dali¦See the PC screen and control everything from it¦Mira la pantalla del PC y controla todo desde ahí
Espelhar tela¦Screen mirror¦Duplicar pantalla
Conectar PC¦Connect PC¦Conectar PC
🖥 Conectar PC¦🖥 Connect PC¦🖥 Conectar PC
Ações rápidas¦Quick actions¦Acciones rápidas
ações rápidas¦quick actions¦acciones rápidas
Outras funções¦More features¦Otras funciones
Nada encontrado.¦Nothing found.¦No se encontró nada.
★ Favoritos¦★ Favorites¦★ Favoritos
Básico¦Basics¦Básico
Mídia¦Media¦Multimedia
Música¦Music¦Música
Vídeo¦Video¦Vídeo
Áudio¦Audio¦Audio
Jogos¦Games¦Juegos
Sistema¦System¦Sistema
Trabalho¦Work¦Trabajo
Internet¦Internet¦Internet
Extras¦Extras¦Extras
Geral¦General¦General
Personalizados¦Custom¦Personalizados
Meus controles¦My remotes¦Mis controles
Configurações¦Settings¦Ajustes
editar¦edit¦editar
Conexão¦Connection¦Conexión
Tela cheia¦Full screen¦Pantalla completa
tela cheia¦full screen¦pantalla completa
⛶ Tela cheia¦⛶ Full screen¦⛶ Pantalla completa
Sair da tela cheia¦Exit full screen¦Salir de pantalla completa
Sair¦Exit¦Salir
Tela cheia não disponível aqui¦Full screen isn't available here¦La pantalla completa no está disponible aquí
Menu¦Menu¦Menú
☰ Menu¦☰ Menu¦☰ Menú
Voltar ao menu¦Back to menu¦Volver al menú
Voltar¦Back¦Volver
↩ Voltar¦↩ Back¦↩ Volver
◀ Voltar¦◀ Back¦◀ Volver
← Voltar aos controles¦← Back to remotes¦← Volver a los controles
Virar na horizontal¦Turn sideways¦Gira el teléfono
Dá para girar o celular e usar deitado¦You can turn the phone and use it sideways¦Puedes girar el teléfono y usarlo en horizontal
1 dedo: mover · toque: clique · 2 toques: clique duplo¦1 finger: move · tap: click · 2 taps: double click¦1 dedo: mover · toque: clic · 2 toques: doble clic
2 dedos: rolar · toque com 2: botão direito¦2 fingers: scroll · tap with 2: right click¦2 dedos: desplazar · toque con 2: clic derecho
toque duplo e segure: arrastar · 3 dedos: meio¦double tap and hold: drag · 3 fingers: middle¦doble toque y mantén: arrastrar · 3 dedos: medio
pinça (abrir/fechar 2 dedos): zoom¦pinch (open/close 2 fingers): zoom¦pellizco (abrir/cerrar 2 dedos): zoom
Esq.¦Left¦Izq.
Meio¦Middle¦Medio
Dir.¦Right¦Der.
Área de trab.¦Desktop¦Escritorio
Área de trabalho¦Desktop¦Escritorio
🖥 Área de trabalho¦🖥 Desktop¦🖥 Escritorio
Mostrar a área de trabalho (Win+D)¦Show the desktop (Win+D)¦Mostrar el escritorio (Win+D)
Área de transferência¦Clipboard¦Portapapeles
📋 Área de transferência¦📋 Clipboard¦📋 Portapapeles
Área de transferência (copiar e colar entre celular e PC)¦Clipboard (copy and paste between phone and PC)¦Portapapeles (copiar y pegar entre teléfono y PC)
Troque texto entre o celular e a área de transferência do PC.¦Swap text between the phone and the PC clipboard.¦Intercambia texto entre el teléfono y el portapapeles del PC.
Aumentar volume (segure para repetir)¦Volume up (hold to repeat)¦Subir volumen (mantén para repetir)
Abaixar volume (segure para repetir)¦Volume down (hold to repeat)¦Bajar volumen (mantén para repetir)
Silenciar / tirar do mudo¦Mute / unmute¦Silenciar / quitar silencio
Print: recortar a tela (Win+Shift+S)¦Screenshot: snip the screen (Win+Shift+S)¦Captura: recortar la pantalla (Win+Shift+S)
Play / Pause¦Play / Pause¦Reproducir / Pausa
Opções¦Options¦Opciones
Opções da tela do PC¦PC screen options¦Opciones de la pantalla del PC
Ver a tela do PC (espelhar)¦See the PC screen (mirror)¦Ver la pantalla del PC (duplicar)
⌨ Toque para digitar¦⌨ Tap to type¦⌨ Toca para escribir
Toque aqui e digite — cada letra vai direto para o PC¦Tap here and type — each letter goes straight to the PC¦Toca aquí y escribe: cada letra va directo al PC
Microfone (toque liga/desliga, segure para falar)¦Microphone (tap on/off, hold to talk)¦Micrófono (toca para activar, mantén para hablar)
Alt+Tab: escolher janela¦Alt+Tab: pick a window¦Alt+Tab: elegir ventana
Ctrl+Alt+Del: Gerenciador de Tarefas¦Ctrl+Alt+Del: Task Manager¦Ctrl+Alt+Supr: Administrador de tareas
Tecla Windows¦Windows key¦Tecla Windows
Copiar (Ctrl+C)¦Copy (Ctrl+C)¦Copiar (Ctrl+C)
Colar (Ctrl+V)¦Paste (Ctrl+V)¦Pegar (Ctrl+V)
Mais teclas¦More keys¦Más teclas
Fechar teclado¦Close keyboard¦Cerrar teclado
toque 2x = travar¦tap 2x = lock¦toca 2x = bloquear
Microfone ligado¦Microphone on¦Micrófono activado
Microfone ligado: fale normalmente¦Microphone on: speak normally¦Micrófono activado: habla normalmente
Toque para ligar o microfone¦Tap to turn on the microphone¦Toca para activar el micrófono
Ligando...¦Turning on...¦Activando...
Ouvindo...¦Listening...¦Escuchando...
Verificando...¦Checking...¦Comprobando...
Enviando...¦Sending...¦Enviando...
Começando...¦Starting...¦Empezando...
Copiado!¦Copied!¦¡Copiado!
Salvo!¦Saved!¦¡Guardado!
Importado!¦Imported!¦¡Importado!
Texto enviado¦Text sent¦Texto enviado
Enviado + Enter¦Sent + Enter¦Enviado + Enter
Falha no envio¦Sending failed¦Error al enviar
Copiado no PC¦Copied on the PC¦Copiado en el PC
Copiado no PC: é só dar Ctrl+V¦Copied on the PC: just press Ctrl+V¦Copiado en el PC: solo pulsa Ctrl+V
Colado no PC¦Pasted on the PC¦Pegado en el PC
Recebido do PC¦Received from the PC¦Recibido del PC
Nada copiado no PC¦Nothing copied on the PC¦No hay nada copiado en el PC
Nada copiado no celular¦Nothing copied on the phone¦No hay nada copiado en el teléfono
⬆ Copiar este texto no PC¦⬆ Copy this text on the PC¦⬆ Copiar este texto en el PC
⬆ Enviar do celular p/ PC¦⬆ Send from phone to PC¦⬆ Enviar del teléfono al PC
⬆ Mandar o que copiei no celular para o PC¦⬆ Send what I copied on the phone to the PC¦⬆ Enviar lo que copié en el teléfono al PC
⬇ Pegar o que está copiado no PC¦⬇ Get what's copied on the PC¦⬇ Traer lo copiado en el PC
⬇ Trazer o que copiei no PC para o celular¦⬇ Bring what I copied on the PC to the phone¦⬇ Traer lo que copié en el PC al teléfono
📋 Colar este texto no PC (Ctrl+V)¦📋 Paste this text on the PC (Ctrl+V)¦📋 Pegar este texto en el PC (Ctrl+V)
📋 Mandar e já colar no PC (Ctrl+V)¦📋 Send and paste on the PC (Ctrl+V)¦📋 Enviar y pegar en el PC (Ctrl+V)
📱 Copiar para o celular¦📱 Copy to the phone¦📱 Copiar al teléfono
✏️ Abrir a tela completa (ver e editar o texto)¦✏️ Open the full screen (view and edit the text)¦✏️ Abrir la pantalla completa (ver y editar el texto)
Cole o texto na caixa e toque em enviar¦Paste the text in the box and tap send¦Pega el texto en el cuadro y toca enviar
Deslizar = mover o mouse (trackpad)¦Swipe = move the mouse (trackpad)¦Deslizar = mover el ratón (trackpad)
Tocar na tela = clicar ali¦Tap the screen = click there¦Tocar la pantalla = hacer clic ahí
Tocar na tela = só levar o mouse¦Tap the screen = just move the mouse there¦Tocar la pantalla = solo llevar el ratón
Só assistir¦Watch only¦Solo mirar
Toque em cima da tela¦Touch on the screen¦Toque sobre la pantalla
Como o toque funciona em cima da tela¦How touch works on the screen¦Cómo funciona el toque sobre la pantalla
Qual tela¦Which screen¦Qué pantalla
Qual tela do PC¦Which PC screen¦Qué pantalla del PC
Qualidade¦Quality¦Calidad
Qualidade da imagem¦Image quality¦Calidad de imagen
Qualidade baixa¦Low quality¦Calidad baja
Qualidade média¦Medium quality¦Calidad media
Qualidade alta¦High quality¦Calidad alta
Qualidade máxima¦Maximum quality¦Calidad máxima
No modo "Tocar na tela", faça pinça com dois dedos para dar zoom na imagem.¦In "Tap the screen" mode, pinch with two fingers to zoom the image.¦En el modo "Tocar la pantalla", pellizca con dos dedos para hacer zoom.
🖱 Fechar a tela do PC (só Mouse e teclado)¦🖱 Close the PC screen (Mouse & keyboard only)¦🖱 Cerrar la pantalla del PC (solo Ratón y teclado)
🖥 Tela do PC¦🖥 PC screen¦🖥 Pantalla del PC
Tela do PC¦PC screen¦Pantalla del PC
Voltar ao tamanho normal¦Back to normal size¦Volver al tamaño normal
Verificando a conexão...¦Checking the connection...¦Comprobando la conexión...
Está tudo certo: não precisa reconectar.¦All good: no need to reconnect.¦Todo bien: no hace falta reconectar.
Conectado. Só o microfone precisa ser configurado neste PC.¦Connected. Only the microphone needs setting up on this PC.¦Conectado. Solo falta configurar el micrófono en este PC.
Microfone do celular pronto neste PC¦Phone microphone ready on this PC¦Micrófono del teléfono listo en este PC
Microfone: atualize o programa do PC¦Microphone: update the PC program¦Micrófono: actualiza el programa del PC
Microfone ainda não configurado neste PC (toque em 🎤 para configurar)¦Microphone not set up on this PC yet (tap 🎤 to set it up)¦Micrófono aún no configurado en este PC (toca 🎤 para configurarlo)
Sem conexão com o PC. Confira se o PC Remote está aberto no computador e se os dois estão no mesmo Wi-Fi; se mudou de PC, escaneie o QR code dele.¦No connection to the PC. Check that PC Remote is open on the computer and both are on the same Wi-Fi; if you switched PCs, scan its QR code.¦Sin conexión con el PC. Comprueba que PC Remote esté abierto en el ordenador y que ambos estén en la misma Wi-Fi; si cambiaste de PC, escanea su código QR.
🪟 Abrir a janela do PC Remote no computador¦🪟 Open the PC Remote window on the computer¦🪟 Abrir la ventana de PC Remote en el ordenador
Janela aberta no PC¦Window opened on the PC¦Ventana abierta en el PC
Não deu para abrir¦Couldn't open it¦No se pudo abrir
Atualize o programa do PC para usar isto (ou ele não está conectado)¦Update the PC program to use this (or it isn't connected)¦Actualiza el programa del PC para usar esto (o no está conectado)
Atualize o programa do PC primeiro¦Update the PC program first¦Actualiza primero el programa del PC
Este PC está com uma versão bem antiga: use o botão de cima¦This PC has a very old version: use the button above¦Este PC tiene una versión muy antigua: usa el botón de arriba
📷 Escanear o QR code de um PC (vincular outro PC)¦📷 Scan a PC's QR code (link another PC)¦📷 Escanear el código QR de un PC (vincular otro PC)
📷 Escanear QR code de outro PC¦📷 Scan another PC's QR code¦📷 Escanear el QR de otro PC
📷 Escanear QR code do PC¦📷 Scan the PC's QR code¦📷 Escanear el QR del PC
Programa do PC¦PC program¦Programa del PC
🔄 Buscar atualização do PC¦🔄 Check for PC updates¦🔄 Buscar actualización del PC
Buscando atualização...¦Checking for updates...¦Buscando actualización...
Buscando versão nova...¦Looking for a new version...¦Buscando una versión nueva...
Baixando e instalando no PC... (o PC Remote reinicia sozinho)¦Downloading and installing on the PC... (PC Remote restarts by itself)¦Descargando e instalando en el PC... (PC Remote se reinicia solo)
Demorou demais. Confira a janela do PC Remote no PC.¦It took too long. Check the PC Remote window on the PC.¦Tardó demasiado. Revisa la ventana de PC Remote en el PC.
Verificando...¦Checking...¦Comprobando...
O programa do PC é de uma versão antiga, sem atualização automática. Só desta vez: no PC, clique no ícone do PC Remote perto do relógio →¦The PC program is an old version without automatic updates. Just this once: on the PC, click the PC Remote icon near the clock →¦El programa del PC es una versión antigua sin actualización automática. Solo esta vez: en el PC, haz clic en el icono de PC Remote junto al reloj →
, baixe o¦, download the new¦, descarga el
novo e abra. Depois disso as atualizações são por aqui.¦and open it. After that, updates happen from here.¦nuevo y ábrelo. Después, las actualizaciones se hacen desde aquí.
🖥 Abrir a página de download no PC¦🖥 Open the download page on the PC¦🖥 Abrir la página de descarga en el PC
Versão nova do PC Remote rodando no PC.¦New PC Remote version running on the PC.¦Versión nueva de PC Remote funcionando en el PC.
O programa do PC precisa ser atualizado para usar o microfone. Normalmente é só tocar em atualizar aqui embaixo:¦The PC program needs an update to use the microphone. Usually you just tap update below:¦Hay que actualizar el programa del PC para usar el micrófono. Normalmente solo toca actualizar aquí abajo:
Versão nova disponível¦New version available¦Nueva versión disponible
Celular como microfone do PC¦Phone as the PC microphone¦Teléfono como micrófono del PC
Configurar (uma vez só)¦Set up (just once)¦Configurar (solo una vez)
1. Programa do PC atualizado¦1. PC program up to date¦1. Programa del PC actualizado
2. Microfone virtual no PC (VB-CABLE)¦2. Virtual microphone on the PC (VB-CABLE)¦2. Micrófono virtual en el PC (VB-CABLE)
3. Permitir o microfone do celular¦3. Allow the phone microphone¦3. Permitir el micrófono del teléfono
4. Escolher o microfone no PC¦4. Pick the microphone on the PC¦4. Elegir el micrófono en el PC
Atualize o programa do PC para usar o celular como microfone¦Update the PC program to use the phone as a microphone¦Actualiza el programa del PC para usar el teléfono como micrófono
O celular ainda não está configurado como microfone deste PC¦The phone isn't set up as this PC's microphone yet¦El teléfono aún no está configurado como micrófono de este PC
O celular ainda não está configurado como microfone do PC¦The phone isn't set up as the PC microphone yet¦El teléfono aún no está configurado como micrófono del PC
⚙ Configurar agora¦⚙ Set up now¦⚙ Configurar ahora
Configurar agora¦Set up now¦Configurar ahora
⚙ Ver todos os passos¦⚙ See all the steps¦⚙ Ver todos los pasos
Ver todos os passos¦See all the steps¦Ver todos los pasos
Agora não¦Not now¦Ahora no
Microfone virtual do PC¦PC virtual microphone¦Micrófono virtual del PC
Microfone virtual pronto!¦Virtual microphone ready!¦¡Micrófono virtual listo!
É um “cabo de áudio virtual” grátis. O celular manda o som para ele, e os programas do PC enxergam como um microfone.¦It's a free “virtual audio cable”. The phone sends sound into it, and PC programs see it as a microphone.¦Es un “cable de audio virtual” gratis. El teléfono le envía el sonido y los programas del PC lo ven como un micrófono.
⬇ Instalar no PC agora¦⬇ Install on the PC now¦⬇ Instalar en el PC ahora
⏳ Instalando...¦⏳ Installing...¦⏳ Instalando...
O PC baixa do site oficial (vb-audio.com) e o Windows pede para clicar em¦The PC downloads it from the official site (vb-audio.com) and Windows asks you to click¦El PC lo descarga del sitio oficial (vb-audio.com) y Windows pide hacer clic en
Sim¦Yes¦Sí
na tela do PC. Pode pedir para reiniciar.¦on the PC screen. It may ask to restart.¦en la pantalla del PC. Puede pedir reiniciar.
Ou instale à mão no PC: baixe em¦Or install it by hand on the PC: download from¦O instálalo a mano en el PC: descarga en
, extraia, botão direito em¦, extract, right-click¦, extrae, clic derecho en
→ Executar como administrador →¦→ Run as administrator →¦→ Ejecutar como administrador →
Instalado:¦Installed:¦Instalado:
🎙 Permitir agora¦🎙 Allow now¦🎙 Permitir ahora
Permitido.¦Allowed.¦Permitido.
Permissão negada. Libere o microfone nas permissões do app/Chrome.¦Permission denied. Allow the microphone in the app/Chrome permissions.¦Permiso denegado. Permite el micrófono en los permisos de la app/Chrome.
O microfone só funciona no app instalável (link https do GitHub)¦The microphone only works in the installable app (GitHub https link)¦El micrófono solo funciona en la app instalable (enlace https de GitHub)
(QR “App instalável”): no modo direto pelo navegador o celular não libera o microfone.¦(QR “Installable app”): in direct browser mode the phone doesn't allow the microphone.¦(QR “App instalable”): en el modo directo por navegador el teléfono no permite el micrófono.
No programa (Claude, Discord, Meet, jogo...) escolha¦In the program (Claude, Discord, Meet, a game...) choose¦En el programa (Claude, Discord, Meet, un juego...) elige
. Para valer em todos os programas: Configurações do Windows → Sistema → Som → Entrada →¦. For all programs: Windows Settings → System → Sound → Input →¦. Para todos los programas: Configuración de Windows → Sistema → Sonido → Entrada →
No programa do PC escolha o microfone¦In the PC program choose the microphone¦En el programa del PC elige el micrófono
🔊 Abrir as configurações de som no PC¦🔊 Open sound settings on the PC¦🔊 Abrir la configuración de sonido en el PC
🔄 Verificar de novo¦🔄 Check again¦🔄 Comprobar de nuevo
Falta configurar: veja os passos abaixo¦Setup needed: see the steps below¦Falta configurar: mira los pasos abajo
Termine a configuração abaixo para usar¦Finish the setup below to use it¦Termina la configuración de abajo para usarlo
Cancelamento de eco¦Echo cancellation¦Cancelación de eco
Redução de ruído¦Noise reduction¦Reducción de ruido
Atalho: o 🎤 ao lado da caixa de digitar no Mouse (toque liga/desliga, segure para falar). Continua ligado se você trocar de controle. Deixe o app aberto: a tela fica acesa enquanto o microfone está ligado.¦Shortcut: the 🎤 next to the typing box on the Mouse screen (tap on/off, hold to talk). It stays on if you switch remotes. Keep the app open: the screen stays on while the microphone is on.¦Atajo: el 🎤 junto al cuadro de escribir en Ratón (toca para activar, mantén para hablar). Sigue activo si cambias de control. Deja la app abierta: la pantalla se mantiene encendida mientras el micrófono está activo.
Não deu para ligar o microfone, toque de novo¦Couldn't turn on the microphone, tap again¦No se pudo activar el micrófono, toca de nuevo
O PC não respondeu ao microfone. Toque de novo.¦The PC didn't answer the microphone. Tap again.¦El PC no respondió al micrófono. Toca de nuevo.
Sem permissão para o microfone do celular¦No permission for the phone microphone¦Sin permiso para el micrófono del teléfono
Mic¦Mic¦Mic
Sensibilidade¦Sensitivity¦Sensibilidad
Aceleração¦Acceleration¦Aceleración
Velocidade da rolagem¦Scroll speed¦Velocidad de desplazamiento
Inverter direção da rolagem¦Reverse scroll direction¦Invertir dirección de desplazamiento
Toque no trackpad = clique¦Tap the trackpad = click¦Tocar el trackpad = clic
Celular deitado: tela cheia automática (esconde a barra do navegador)¦Phone sideways: automatic full screen (hides the browser bar)¦Teléfono en horizontal: pantalla completa automática (oculta la barra del navegador)
Abrir o teclado do celular quando clicar numa caixa de texto no PC¦Open the phone keyboard when you click a text box on the PC¦Abrir el teclado del teléfono al hacer clic en un cuadro de texto en el PC
Vibrar ao tocar¦Vibrate on tap¦Vibrar al tocar
Preencher a área da câmera (sem bordas pretas com o celular deitado)¦Fill the camera area (no black bars with the phone sideways)¦Llenar el área de la cámara (sin bordes negros con el teléfono en horizontal)
Funciona em tela cheia (toque no ⛶ ou na tela com o celular deitado). Se ainda ficar borda preta no Samsung: Configurações do Android →¦Works in full screen (tap ⛶ or the screen with the phone sideways). If there's still a black bar on Samsung: Android Settings →¦Funciona en pantalla completa (toca ⛶ o la pantalla con el teléfono en horizontal). Si aún queda un borde negro en Samsung: Ajustes de Android →
Aplicativos em tela cheia¦Full screen apps¦Aplicaciones a pantalla completa
Recorte da câmera¦Camera cutout¦Recorte de la cámara
Proporção¦Aspect ratio¦Proporción
Restaurar padrão¦Restore defaults¦Restaurar valores
Padrão¦Default¦Predeterminado
Sobre¦About¦Acerca de
Notificações¦Notifications¦Notificaciones
🔄 Atualizar o app (buscar versão nova)¦🔄 Update the app (check for a new version)¦🔄 Actualizar la app (buscar versión nueva)
🔁 Trocar de PC / baixar o programa do PC¦🔁 Switch PC / download the PC program¦🔁 Cambiar de PC / descargar el programa del PC
Trocar de PC / downloads¦Switch PC / downloads¦Cambiar de PC / descargas
🚪 Sair da conta¦🚪 Sign out¦🚪 Cerrar sesión
Código no GitHub¦Code on GitHub¦Código en GitHub
. Sem anúncios, sem assinatura.¦. No ads, no subscription.¦. Sin anuncios, sin suscripción.
Importar / exportar¦Import / export¦Importar / exportar
📤 Copiar JSON¦📤 Copy JSON¦📤 Copiar JSON
📥 Importar¦📥 Import¦📥 Importar
Cole o JSON dos controles:¦Paste the remotes JSON:¦Pega el JSON de los controles:
JSON inválido¦Invalid JSON¦JSON no válido
Instalar no celular¦Install on the phone¦Instalar en el teléfono
Instalar app¦Install app¦Instalar app
📲 Instalar app no celular¦📲 Install app on the phone¦📲 Instalar app en el teléfono
📲 Instalar como app¦📲 Install as an app¦📲 Instalar como app
App instalado!¦App installed!¦¡App instalada!
✅ Você já está usando o app instalado.¦✅ You're already using the installed app.¦✅ Ya estás usando la app instalada.
É um app web (PWA): instala direto pelo navegador, sem loja e sem APK.¦It's a web app (PWA): it installs straight from the browser, no store and no APK.¦Es una app web (PWA): se instala desde el navegador, sin tienda y sin APK.
Android (Chrome):¦Android (Chrome):¦Android (Chrome):
iPhone (Safari):¦iPhone (Safari):¦iPhone (Safari):
No Chrome: menu ⋮ →¦In Chrome: menu ⋮ →¦En Chrome: menú ⋮ →
Adicionar à tela inicial¦Add to Home screen¦Añadir a pantalla de inicio
Adicionar à Tela de Início¦Add to Home Screen¦Añadir a pantalla de inicio
(ou "Adicionar à tela inicial").¦(or "Add to Home screen").¦(o "Añadir a pantalla de inicio").
. Instalado, segure o ícone do app para ver as¦. Once installed, hold the app icon to see the¦. Ya instalada, mantén pulsado el icono de la app para ver las
App instalável¦Installable app¦App instalable
app instalável¦installable app¦app instalable
📲 Abrir a versão instalável (GitHub)¦📲 Open the installable version (GitHub)¦📲 Abrir la versión instalable (GitHub)
💻 Programa para o PC (Windows)¦💻 PC program (Windows)¦💻 Programa para el PC (Windows)
📱 App para o celular¦📱 Phone app¦📱 App para el teléfono
⬇ Baixar PCRemote.exe¦⬇ Download PCRemote.exe¦⬇ Descargar PCRemote.exe
⬇ Baixar o programa do PC (.exe)¦⬇ Download the PC program (.exe)¦⬇ Descargar el programa del PC (.exe)
Abra o PCRemote.exe no PC (só na primeira vez: depois ele inicia sozinho com o Windows). Ele mostra uma página com QR codes; para abri-la de novo, clique no ícone do PC Remote perto do relógio.¦Open PCRemote.exe on the PC (only the first time: then it starts with Windows). It shows a page with QR codes; to open it again, click the PC Remote icon near the clock.¦Abre PCRemote.exe en el PC (solo la primera vez: luego se inicia con Windows). Muestra una página con códigos QR; para abrirla de nuevo, haz clic en el icono de PC Remote junto al reloj.
Não precisa instalar nada: abra o arquivo baixado. Se o Windows mostrar "O Windows protegeu o computador", clique em¦Nothing to install: open the downloaded file. If Windows shows "Windows protected your PC", click¦No hace falta instalar nada: abre el archivo descargado. Si Windows muestra "Windows protegió su PC", haz clic en
Mais informações → Executar assim mesmo¦More info → Run anyway¦Más información → Ejecutar de todas formas
. Quando o Firewall perguntar, clique em¦. When the Firewall asks, click¦. Cuando el Firewall pregunte, haz clic en
Permitir¦Allow¦Permitir
Com o celular no mesmo Wi-Fi, toque em "Escanear QR code do PC" e aponte para o QR.¦With the phone on the same Wi-Fi, tap "Scan the PC's QR code" and point at the QR.¦Con el teléfono en la misma Wi-Fi, toca "Escanear el QR del PC" y apunta al QR.
Aponte a câmera para o QR code que aparece no PC¦Point the camera at the QR code shown on the PC¦Apunta la cámara al código QR que aparece en el PC
A câmera só abre no app instalado (página segura). Use a câmera do celular.¦The camera only opens in the installed app (secure page). Use the phone camera.¦La cámara solo se abre en la app instalada (página segura). Usa la cámara del teléfono.
Este navegador não lê QR code. Use a câmera do celular ou digite o IP e o código.¦This browser can't read QR codes. Use the phone camera or type the IP and code.¦Este navegador no lee códigos QR. Usa la cámara del teléfono o escribe la IP y el código.
Permita o acesso à câmera para escanear o QR code¦Allow camera access to scan the QR code¦Permite el acceso a la cámara para escanear el código QR
Não foi possível abrir a câmera¦Couldn't open the camera¦No se pudo abrir la cámara
⚠️ Esse QR code não é do PC Remote¦⚠️ That QR code isn't from PC Remote¦⚠️ Ese código QR no es de PC Remote
PC encontrado! Conectando...¦PC found! Connecting...¦¡PC encontrado! Conectando...
Ou conecte digitando:¦Or connect by typing:¦O conéctate escribiendo:
Endereço¦Address¦Dirección
Código (aparece no PC, depois de ?t=)¦Code (shown on the PC, after ?t=)¦Código (aparece en el PC, después de ?t=)
Preencha o IP e o código¦Fill in the IP and the code¦Completa la IP y el código
🔗 Conectar ao PC¦🔗 Connect to the PC¦🔗 Conectar al PC
🔐 Autorizar este PC¦🔐 Authorize this PC¦🔐 Autorizar este PC
🔐 Falta autorizar este PC¦🔐 This PC still needs authorizing¦🔐 Falta autorizar este PC
Toque em "Autorizar este PC" e aceite o aviso do navegador.¦Tap "Authorize this PC" and accept the browser warning.¦Toca "Autorizar este PC" y acepta el aviso del navegador.
Toque em "Autorizar este PC". No aviso do navegador, escolha Avançado → Continuar (o certificado é do seu PC). Se pedir acesso à rede local, toque em Permitir.¦Tap "Authorize this PC". In the browser warning, choose Advanced → Proceed (the certificate is your PC's). If it asks for local network access, tap Allow.¦Toca "Autorizar este PC". En el aviso del navegador, elige Avanzado → Continuar (el certificado es de tu PC). Si pide acceso a la red local, toca Permitir.
Sem Conexão¦No Connection¦Sin Conexión
Sem conexão com o PC¦No connection to the PC¦Sin conexión con el PC
Ainda sem conexão com o PC¦Still no connection to the PC¦Aún sin conexión con el PC
⚠️ Sem conexão com o PC: toque para ver¦⚠️ No connection to the PC: tap to see¦⚠️ Sin conexión con el PC: toca para ver
O celular está nos dados móveis (4G/5G): ligue o Wi-Fi, na mesma rede do PC.¦The phone is on mobile data (4G/5G): turn on Wi-Fi, on the same network as the PC.¦El teléfono usa datos móviles (4G/5G): activa el Wi-Fi, en la misma red del PC.
PC ligado, no mesmo Wi-Fi, e mesmo assim não conecta? Autorize de novo ou abra direto:¦PC on, same Wi-Fi, and still not connecting? Authorize again or open directly:¦¿PC encendido, misma Wi-Fi y aun así no conecta? Autoriza de nuevo o abre directo:
⚠️ Sem conexão com o PC¦⚠️ No connection to the PC¦⚠️ Sin conexión con el PC
Ligue o PC e abra o PC Remote nele, no mesmo Wi-Fi. O celular conecta sozinho assim que ele aparecer.¦Turn on the PC and open PC Remote on it, on the same Wi-Fi. The phone connects by itself as soon as it shows up.¦Enciende el PC y abre PC Remote en él, en la misma Wi-Fi. El teléfono se conecta solo en cuanto aparezca.
Confira se o PC Remote está aberto no PC. Depois toque em "Autorizar este PC". No aviso do navegador, escolha Avançado → Continuar (o certificado é do seu PC). Se pedir acesso à rede local, toque em Permitir.¦Check that PC Remote is open on the PC. Then tap "Authorize this PC". In the browser warning, choose Advanced → Proceed (the certificate is from your PC). If asked for local network access, tap Allow.¦Comprueba que PC Remote esté abierto en el PC. Luego toca "Autorizar este PC". En el aviso del navegador, elige Avanzado → Continuar (el certificado es de tu PC). Si pide acceso a la red local, toca Permitir.
Não deu para buscar agora. Tente de novo.¦Couldn't check right now. Try again.¦No se pudo buscar ahora. Inténtalo de nuevo.
🔄 Tentar agora¦🔄 Try now¦🔄 Intentar ahora
Tentando conectar...¦Trying to connect...¦Intentando conectar...
Sem conexão com o PC: ligue o PC e abra o PC Remote nele para buscar atualização.¦No connection to the PC: turn it on and open PC Remote on it to check for updates.¦Sin conexión con el PC: enciéndelo y abre PC Remote en él para buscar actualizaciones.
⚠️ Conexão com o PC perdida¦⚠️ Connection to the PC lost¦⚠️ Se perdió la conexión con el PC
Verifique se o PC Remote está aberto no PC e se está no mesmo Wi-Fi. Se continuar, autorize o PC de novo.¦Check that PC Remote is open on the PC and on the same Wi-Fi. If it continues, authorize the PC again.¦Comprueba que PC Remote esté abierto en el PC y en la misma Wi-Fi. Si sigue, autoriza el PC de nuevo.
Abrindo no PC¦Opening on the PC¦Abriendo en el PC
Adicionado às ações rápidas¦Added to quick actions¦Añadido a acciones rápidas
⚡ Adicionar às ações rápidas¦⚡ Add to quick actions¦⚡ Añadir a acciones rápidas
★ Fixar nos favoritos¦★ Pin to favorites¦★ Fijar en favoritos
☆ Remover dos favoritos¦☆ Remove from favorites¦☆ Quitar de favoritos
🔗 Copiar link direto para este controle¦🔗 Copy a direct link to this remote¦🔗 Copiar enlace directo a este control
🔗 Copiar link da ação (para Tasker, atalhos, etc.)¦🔗 Copy action link (for Tasker, shortcuts, etc.)¦🔗 Copiar enlace de la acción (para Tasker, atajos, etc.)
🔗 Copiar link (atalho / automação)¦🔗 Copy link (shortcut / automation)¦🔗 Copiar enlace (atajo / automatización)
📶 Gravar em tag NFC¦📶 Write to an NFC tag¦📶 Grabar en etiqueta NFC
📶 Gravar na tag NFC¦📶 Write to the NFC tag¦📶 Grabar en la etiqueta NFC
📶 Gravar "abrir este arquivo" em tag NFC¦📶 Write "open this file" to an NFC tag¦📶 Grabar "abrir este archivo" en etiqueta NFC
📶 Aproxime a tag NFC do celular...¦📶 Hold the NFC tag near the phone...¦📶 Acerca la etiqueta NFC al teléfono...
✅ Tag gravada! Encoste o celular nela para executar no PC.¦✅ Tag written! Touch the phone to it to run on the PC.¦✅ ¡Etiqueta grabada! Acerca el teléfono para ejecutar en el PC.
✏ Editar¦✏ Edit¦✏ Editar
✏ Editar este controle¦✏ Edit this remote¦✏ Editar este control
⧉ Duplicar¦⧉ Duplicate¦⧉ Duplicar
🗑 Excluir¦🗑 Delete¦🗑 Eliminar
💾 Salvar¦💾 Save¦💾 Guardar
✕ Cancelar¦✕ Cancel¦✕ Cancelar
Cancelar¦Cancel¦Cancelar
+ Adicionar botão¦+ Add button¦+ Añadir botón
+ Nova ação rápida¦+ New quick action¦+ Nueva acción rápida
+ Novo controle remoto¦+ New remote¦+ Nuevo control remoto
Nova ação rápida¦New quick action¦Nueva acción rápida
Novo controle¦New remote¦Nuevo control
Criar remoto personalizado¦Create a custom remote¦Crear control personalizado
Você ainda não criou nenhum. Eles aparecem na tela inicial em "Personalizados".¦You haven't created any yet. They show on the home screen under "Custom".¦Aún no creaste ninguno. Aparecen en la pantalla de inicio en "Personalizados".
Dica: segure qualquer botão de qualquer controle para adicioná-lo aqui.¦Tip: hold any button on any remote to add it here.¦Consejo: mantén pulsado cualquier botón de cualquier control para añadirlo aquí.
Dê um nome ao controle¦Give the remote a name¦Ponle un nombre al control
Dê um rótulo¦Give it a label¦Ponle una etiqueta
Nome¦Name¦Nombre
Nome (ex.: Sala de cinema)¦Name (e.g. Movie room)¦Nombre (ej.: Sala de cine)
Nome (ex.: Tag da mesa)¦Name (e.g. Desk tag)¦Nombre (ej.: Etiqueta del escritorio)
Rótulo¦Label¦Etiqueta
Rótulo (ex.: 🎬 Netflix)¦Label (e.g. 🎬 Netflix)¦Etiqueta (ej.: 🎬 Netflix)
Botões¦Buttons¦Botones
botões¦buttons¦botones
Ação¦Action¦Acción
ℹ Ação:¦ℹ Action:¦ℹ Acción:
ℹ Info¦ℹ Info¦ℹ Info
Tecla / atalho¦Key / shortcut¦Tecla / atajo
Digitar texto¦Type text¦Escribir texto
Abrir site / arquivo / app¦Open site / file / app¦Abrir sitio / archivo / app
Executar comando¦Run command¦Ejecutar comando
Clique do mouse¦Mouse click¦Clic del ratón
Sequência (avançado)¦Sequence (advanced)¦Secuencia (avanzado)
Comando de voz (frase)¦Voice command (phrase)¦Comando de voz (frase)
Definir volume:¦Set volume:¦Fijar volumen:
texto que será digitado¦text to be typed¦texto que se escribirá
ex.: ctrl+c, alt+f4, win+d, f5, enter¦e.g. ctrl+c, alt+f4, win+d, f5, enter¦ej.: ctrl+c, alt+f4, win+d, f5, enter
ex.: notepad, start chrome, shutdown /a¦e.g. notepad, start chrome, shutdown /a¦ej.: notepad, start chrome, shutdown /a
ex.: abrir youtube¦e.g. abrir youtube¦ej.: abrir youtube
ações separadas por ; ex.: key:win+r; wait:300; text:notepad; key:enter¦actions separated by ; e.g. key:win+r; wait:300; text:notepad; key:enter¦acciones separadas por ; ej.: key:win+r; wait:300; text:notepad; key:enter
Teclas: letras, números,¦Keys: letters, numbers,¦Teclas: letras, números,
. Combine com +, ex.:¦. Combine with +, e.g.:¦. Combina con +, ej.:
up, down ou 0-100¦up, down or 0-100¦up, down o 0-100
up, down, mute ou set:50¦up, down, mute or set:50¦up, down, mute o set:50
. Use o ▶ para testar.¦. Use ▶ to test.¦. Usa ▶ para probar.
▶ Executar¦▶ Run¦▶ Ejecutar
Confirmar¦Confirm¦Confirmar
Comandos de voz¦Voice commands¦Comandos de voz
Digite ou dite um comando...¦Type or dictate a command...¦Escribe o dicta un comando...
Exemplos (toque para testar)¦Examples (tap to try)¦Ejemplos (toca para probar)
Histórico¦History¦Historial
O reconhecimento de voz do navegador precisa da¦The browser's speech recognition needs the¦El reconocimiento de voz del navegador necesita la
conexão segura (HTTPS)¦secure connection (HTTPS)¦conexión segura (HTTPS)
— veja o QR code “seguro” no PC. Enquanto isso, use o¦— see the “secure” QR code on the PC. Meanwhile, use the¦— mira el código QR “seguro” en el PC. Mientras tanto, usa el
🎤 do teclado do celular¦🎤 on the phone keyboard¦🎤 del teclado del teléfono
na caixa abaixo.¦in the box below.¦en el cuadro de abajo.
Comandos de voz em português¦Voice commands in Portuguese¦Comandos de voz en portugués
Teclado dedicado (teclas especiais)¦Dedicated keyboard (special keys)¦Teclado dedicado (teclas especiales)
Teclado rápido¦Quick keyboard¦Teclado rápido
Digitação ao vivo¦Live typing¦Escritura en vivo
Ou escreva/dite (microfone do teclado) e envie de uma vez¦Or write/dictate (keyboard microphone) and send it all at once¦O escribe/dicta (micrófono del teclado) y envíalo de una vez
Use o 🎤 do teclado do celular e toque em Enviar¦Use the 🎤 on the phone keyboard and tap Send¦Usa el 🎤 del teclado del teléfono y toca Enviar
Enviar texto¦Send text¦Enviar texto
Enviar¦Send¦Enviar
Digitar + Enter¦Type + Enter¦Escribir + Enter
Digitar no PC¦Type on the PC¦Escribir en el PC
Modificadores¦Modifiers¦Modificadores
Teclas de função¦Function keys¦Teclas de función
Teclado numérico¦Numeric keypad¦Teclado numérico
Navegação (setas)¦Navigation (arrows)¦Navegación (flechas)
Edição (copiar/colar)¦Editing (copy/paste)¦Edición (copiar/pegar)
Combinações¦Combinations¦Combinaciones
Atalhos do Windows¦Windows shortcuts¦Atajos de Windows
Espaço¦Space¦Espacio
Início¦Home¦Inicio
🏠 Início¦🏠 Home¦🏠 Inicio
Último¦Last¦Último
Primeiro¦First¦Primero
Janelas abertas¦Open windows¦Ventanas abiertas
Toque numa janela para trazê-la para frente.¦Tap a window to bring it to the front.¦Toca una ventana para traerla al frente.
Nenhuma janela aberta.¦No open windows.¦No hay ventanas abiertas.
Gerenciador de tarefas¦Task Manager¦Administrador de tareas
Ger. tarefas¦Task Mgr.¦Admin. tareas
Filtrar processos...¦Filter processes...¦Filtrar procesos...
Ordenado por uso de memória.¦Sorted by memory use.¦Ordenado por uso de memoria.
processo(s)¦process(es)¦proceso(s)
finalizado(s)¦ended¦finalizado(s)
Finalizar¦End task¦Finalizar
Arquivos¦Files¦Archivos
Este computador¦This PC¦Este equipo
⬆ Pasta acima¦⬆ Parent folder¦⬆ Carpeta superior
Abrir arquivo¦Open file¦Abrir archivo
▶ Abrir no PC¦▶ Open on the PC¦▶ Abrir en el PC
⬇ Baixar para o celular¦⬇ Download to the phone¦⬇ Descargar al teléfono
✅ Salvo em Downloads do PC¦✅ Saved to the PC's Downloads¦✅ Guardado en Descargas del PC
Executar¦Run¦Ejecutar
Comando, programa, site ou caminho¦Command, program, site or path¦Comando, programa, sitio o ruta
📂 Abrir (arquivo/site)¦📂 Open (file/site)¦📂 Abrir (archivo/sitio)
Ações via NFC¦NFC actions¦Acciones por NFC
Grave uma ação numa¦Write an action to an¦Graba una acción en una
tag NFC¦NFC tag¦etiqueta NFC
(adesivo/chaveiro). Depois, é só encostar o celular desbloqueado na tag: ele abre o link e o PC executa a ação — sem nem abrir o app.¦(sticker/keychain). Then just touch the unlocked phone to the tag: it opens the link and the PC runs the action — without even opening the app.¦(pegatina/llavero). Luego solo acerca el teléfono desbloqueado a la etiqueta: abre el enlace y el PC ejecuta la acción, sin siquiera abrir la app.
Tags gravadas¦Written tags¦Etiquetas grabadas
Este navegador não tem Web NFC (use Chrome no Android)¦This browser doesn't have Web NFC (use Chrome on Android)¦Este navegador no tiene Web NFC (usa Chrome en Android)
Seu navegador não suporta Web NFC. Use o¦Your browser doesn't support Web NFC. Use¦Tu navegador no admite Web NFC. Usa
Chrome no Android¦Chrome on Android¦Chrome en Android
. Você ainda pode copiar o link e gravá-lo na tag com um app como o¦. You can still copy the link and write it to the tag with an app like¦. Aún puedes copiar el enlace y grabarlo en la etiqueta con una app como
(registro do tipo URL).¦(URL record).¦(registro de tipo URL).
Abra pela conexão segura (HTTPS) para gravar tags¦Open over the secure connection (HTTPS) to write tags¦Abre por la conexión segura (HTTPS) para grabar etiquetas
Para gravar direto daqui, abra o app pela¦To write straight from here, open the app through the¦Para grabar directamente desde aquí, abre la app por la
. Ou copie o link e grave com o app¦. Or copy the link and write it with the app¦. O copia el enlace y grábalo con la app
(Play/Pause, Mudo, Bloquear, Mouse...). Segure qualquer botão de um controle para criar um link/atalho dele.¦(Play/Pause, Mute, Lock, Mouse...). Hold any button on a remote to create a link/shortcut for it.¦(Reproducir/Pausa, Silencio, Bloquear, Ratón...). Mantén pulsado cualquier botón de un control para crear un enlace/atajo.
Ação¦Action¦Acción
Os atalhos vão para a janela em foco no PC. Use "Janelas abertas" para trocar de programa. Segure um botão para mais opções.¦Shortcuts go to the focused window on the PC. Use "Open windows" to switch programs. Hold a button for more options.¦Los atajos van a la ventana activa del PC. Usa "Ventanas abiertas" para cambiar de programa. Mantén un botón para más opciones.
Defina esses atalhos em OBS → Configurações → Atalhos.¦Set these shortcuts in OBS → Settings → Hotkeys.¦Define estos atajos en OBS → Ajustes → Atajos.
Funciona em notebooks (monitores externos geralmente não aceitam).¦Works on laptops (external monitors usually don't support it).¦Funciona en portátiles (los monitores externos normalmente no lo admiten).
Ctrl+Alt+Del não pode ser simulado pelo Windows por segurança (vai abrir o Gerenciador de tarefas pela outra combinação).¦Windows doesn't allow Ctrl+Alt+Del to be simulated for security (it will open Task Manager with the other combination).¦Windows no permite simular Ctrl+Alt+Supr por seguridad (abrirá el Administrador de tareas con la otra combinación).
Controle seu PC pelo celular: mouse, teclado, duplicação de tela, voz, NFC e mais de 50 controles. Grátis e sem anúncios.¦Control your PC from your phone: mouse, keyboard, screen mirroring, voice, NFC and 50+ remotes. Free and ad-free.¦Controla tu PC desde el teléfono: ratón, teclado, duplicación de pantalla, voz, NFC y más de 50 controles. Gratis y sin anuncios.
Navegador (Chrome/Edge)¦Browser (Chrome/Edge)¦Navegador (Chrome/Edge)
Apresentação (PowerPoint)¦Presentation (PowerPoint)¦Presentación (PowerPoint)
Reunião (Meet/Zoom/Teams)¦Meeting (Meet/Zoom/Teams)¦Reunión (Meet/Zoom/Teams)
Controle de jogo (WASD)¦Game controller (WASD)¦Mando de juego (WASD)
Explorador de arquivos¦File Explorer¦Explorador de archivos
Bloco de notas¦Notepad¦Bloc de notas
Fotos / visualizador¦Photos / viewer¦Fotos / visor
Iniciar programas¦Launch programs¦Abrir programas
Sites favoritos¦Favorite sites¦Sitios favoritos
Painel controle¦Control panel¦Panel de control
Media Player (Windows)¦Media Player (Windows)¦Reproductor multimedia (Windows)
Brilho da tela¦Screen brightness¦Brillo de pantalla
Busca rápida¦Quick search¦Búsqueda rápida
Instalar / atalhos¦Install / shortcuts¦Instalar / atajos
Duplicação de tela¦Screen mirroring¦Duplicación de pantalla
Nova aba¦New tab¦Nueva pestaña
Fechar aba¦Close tab¦Cerrar pestaña
Reabrir aba¦Reopen tab¦Reabrir pestaña
◀ Aba¦◀ Tab¦◀ Pestaña
Aba ▶¦Tab ▶¦Pestaña ▶
Nova janela¦New window¦Nueva ventana
Anônima¦Incognito¦Incógnito
Privada¦Private¦Privada
Barra endereço¦Address bar¦Barra de direcciones
Barra lateral¦Sidebar¦Barra lateral
Nova pasta¦New folder¦Nueva carpeta
Novo desktop¦New desktop¦Nuevo escritorio
Desktop ◀¦Desktop ◀¦Escritorio ◀
Desktop ▶¦Desktop ▶¦Escritorio ▶
Visão tarefas¦Task view¦Vista de tareas
Snap ◀¦Snap ◀¦Ajustar ◀
Snap ▶¦Snap ▶¦Ajustar ▶
Sel. tudo¦Select all¦Sel. todo
Ir p/ linha¦Go to line¦Ir a línea
Editar F2¦Edit F2¦Editar F2
Início doc¦Doc start¦Inicio doc.
Fim doc¦Doc end¦Fin doc.
Palavra ◀¦Word ◀¦Palabra ◀
Palavra ▶¦Word ▶¦Palabra ▶
⌫ Palavra¦⌫ Word¦⌫ Palabra
Itálico¦Italic¦Cursiva
Negrito¦Bold¦Negrita
Sublinhado¦Underline¦Subrayado
Fonte +¦Font +¦Fuente +
Fonte −¦Font −¦Fuente −
◀ Planilha¦◀ Sheet¦◀ Hoja
Planilha ▶¦Sheet ▶¦Hoja ▶
Soma Σ¦Sum Σ¦Suma Σ
◀ Servidor¦◀ Server¦◀ Servidor
Servidor ▶¦Server ▶¦Servidor ▶
Próxima ▶¦Next ▶¦Siguiente ▶
Próximo ▶¦Next ▶¦Siguiente ▶
◀ Anterior¦◀ Previous¦◀ Anterior
⏮ Anterior¦⏮ Previous¦⏮ Anterior
⏭ Próximo¦⏭ Next¦⏭ Siguiente
Avançar ▶¦Forward ▶¦Adelante ▶
⏯ Play/Pause¦⏯ Play/Pause¦⏯ Reproducir/Pausa
⏹ Parar¦⏹ Stop¦⏹ Detener
⏭ Pular abertura¦⏭ Skip intro¦⏭ Saltar intro
🔀 Aleatório¦🔀 Shuffle¦🔀 Aleatorio
🔁 Repetir¦🔁 Repeat¦🔁 Repetir
❤ Curtir¦❤ Like¦❤ Me gusta
👍 Gostei¦👍 Like¦👍 Me gusta
CC Legendas¦CC Subtitles¦CC Subtítulos
Legenda¦Subtitles¦Subtítulos
Modo teatro¦Theater mode¦Modo cine
Teatro¦Theater¦Cine
Vol app +¦App vol +¦Vol app +
Vol app −¦App vol −¦Vol app −
🐢 Lento¦🐢 Slow¦🐢 Lento
🐇 Rápido¦🐇 Fast¦🐇 Rápido
▶ Do início¦▶ From start¦▶ Desde el inicio
▶ Deste slide¦▶ From this slide¦▶ Desde esta diapositiva
⬛ Tela preta¦⬛ Black screen¦⬛ Pantalla negra
⬜ Tela branca¦⬜ White screen¦⬜ Pantalla blanca
🖊 Caneta¦🖊 Pen¦🖊 Lápiz
Laser¦Laser¦Láser
⬆ Topo¦⬆ Top¦⬆ Arriba
🎤 Mudo¦🎤 Mute¦🎤 Silencio
🎤 Mudo (F6)¦🎤 Mute (F6)¦🎤 Silencio (F6)
🔇 Mudo¦🔇 Mute¦🔇 Silencio
🎧 Ensurdecer¦🎧 Deafen¦🎧 Ensordecer
📴 Sair da chamada¦📴 Leave call¦📴 Salir de la llamada
🎤 Meet: mic¦🎤 Meet: mic¦🎤 Meet: mic
📷 Meet: câmera¦📷 Meet: camera¦📷 Meet: cámara
🎤 Teams: mic¦🎤 Teams: mic¦🎤 Teams: mic
📷 Teams: câmera¦📷 Teams: camera¦📷 Teams: cámara
✋ Teams: mão¦✋ Teams: hand¦✋ Teams: mano
📴 Teams: sair¦📴 Teams: leave¦📴 Teams: salir
🎤 Zoom: mic¦🎤 Zoom: mic¦🎤 Zoom: mic
📷 Zoom: câmera¦📷 Zoom: camera¦📷 Zoom: cámara
✋ Zoom: mão¦✋ Zoom: hand¦✋ Zoom: mano
📴 Zoom: sair¦📴 Zoom: leave¦📴 Zoom: salir
Cena 1 (F1)¦Scene 1 (F1)¦Escena 1 (F1)
Cena 2 (F2)¦Scene 2 (F2)¦Escena 2 (F2)
Cena 3 (F3)¦Scene 3 (F3)¦Escena 3 (F3)
Cena 4 (F4)¦Scene 4 (F4)¦Escena 4 (F4)
⏺ Gravar (F9)¦⏺ Record (F9)¦⏺ Grabar (F9)
📡 Live (F10)¦📡 Live (F10)¦📡 Directo (F10)
Replay (F8)¦Replay (F8)¦Repetición (F8)
Gravar (Game Bar)¦Record (Game Bar)¦Grabar (Game Bar)
Últimos 30s¦Last 30s¦Últimos 30s
⏻ Desligar¦⏻ Shut down¦⏻ Apagar
🔄 Reiniciar¦🔄 Restart¦🔄 Reiniciar
🌙 Suspender¦🌙 Sleep¦🌙 Suspender
❄ Hibernar¦❄ Hibernate¦❄ Hibernar
🔒 Bloquear¦🔒 Lock¦🔒 Bloquear
🔒 Bloquear PC¦🔒 Lock PC¦🔒 Bloquear PC
Bloquear¦Lock¦Bloquear
✋ Cancelar desligamento¦✋ Cancel shutdown¦✋ Cancelar apagado
🖥 Desligar tela¦🖥 Turn off screen¦🖥 Apagar pantalla
🔦 Lanterna¦🔦 Flashlight¦🔦 Linterna
↺ Girar¦↺ Rotate¦↺ Girar
⟳ Atualizar¦⟳ Refresh¦⟳ Actualizar
🔍 Buscar¦🔍 Search¦🔍 Buscar
🌐 Abrir direto¦🌐 Open directly¦🌐 Abrir directamente
🎬 Abrir Netflix¦🎬 Open Netflix¦🎬 Abrir Netflix
🎵 Abrir Spotify¦🎵 Open Spotify¦🎵 Abrir Spotify
Abrir ↵¦Open ↵¦Abrir ↵
Abrir¦Open¦Abrir
Adicionar¦Add¦Añadir
Ajustar¦Fit¦Ajustar
Amigos¦Friends¦Amigos
Azul¦Blue¦Azul
Biblioteca¦Library¦Biblioteca
Brilho¦Brightness¦Brillo
Buscar¦Search¦Buscar
Calculadora¦Calculator¦Calculadora
Captura¦Capture¦Captura
Centro¦Center¦Centro
Colar¦Paste¦Pegar
Comentar¦Comment¦Comentar
Compartilhar¦Share¦Compartir
Conectar¦Connect¦Conectar
Config.¦Settings¦Ajustes
Copiar¦Copy¦Copiar
Desempenho¦Performance¦Rendimiento
Desfazer¦Undo¦Deshacer
Direita¦Right¦Derecha
Encerrar¦End¦Terminar
Energia¦Power¦Energía
Entrar¦Sign in¦Entrar
Esquerda¦Left¦Izquierda
Espelhar¦Mirror¦Duplicar
Favoritar¦Favorite¦Favorito
Fechar¦Close¦Cerrar
Filtro¦Filter¦Filtro
Formatar¦Format¦Formato
Gravar¦Record¦Grabar
Imprimir¦Print¦Imprimir
Iniciar¦Start¦Iniciar
Leitura¦Reading¦Lectura
Localizar¦Find¦Buscar
Maximizar¦Maximize¦Maximizar
Normal¦Normal¦Normal
Novo¦New¦Nuevo
Paleta¦Palette¦Paleta
Passo¦Step¦Paso
Pesquisar¦Search¦Buscar
Projetar¦Project¦Proyectar
Propriedades¦Properties¦Propiedades
Recalcular¦Recalculate¦Recalcular
Recentes¦Recent¦Recientes
Recortar¦Cut¦Cortar
Recorte¦Snip¦Recorte
Refazer¦Redo¦Rehacer
Renomear¦Rename¦Renombrar
Salvar¦Save¦Guardar
Tela¦Screen¦Pantalla
Teclas¦Keys¦Teclas
Tradutor¦Translator¦Traductor
Verde¦Green¦Verde
Vermelho¦Red¦Rojo
Volume¦Volume¦Volumen
Mouse¦Mouse¦Ratón
Emojis¦Emojis¦Emojis
Projetar¦Project¦Proyectar
`;
  const DICT = new Map();
  for (const line of RAW.split('\n')) {
    const p = line.split('¦');
    if (p.length === 3) DICT.set(p[0].trim(), p[COL].trim());
  }
  const T = (s) => DICT.get(s);
  // textos com partes que mudam (nome do PC, versão, números...)
  const L = (en, es) => (COL === 1 ? en : es);
  const PATTERNS = [
    [/^Conectado ao PC "(.+)"$/, (m) => L(`Connected to PC "${m[1]}"`, `Conectado al PC "${m[1]}"`)],
    [/^Programa do PC: versão (.+) \(desatualizada: atualize aqui embaixo\)$/, (m) => L(`PC program: version ${m[1]} (out of date: update it below)`, `Programa del PC: versión ${m[1]} (desactualizada: actualízalo abajo)`)],
    [/^Programa do PC: versão (.+)\. Tem a (.+): atualize aqui embaixo$/, (m) => L(`PC program: version ${m[1]}. ${m[2]} is out: update it below`, `Programa del PC: versión ${m[1]}. Ya salió la ${m[2]}: actualízalo abajo`)],
    [/^Programa do PC: versão (.+) \(a mais nova\)$/, (m) => L(`PC program: version ${m[1]} (latest)`, `Programa del PC: versión ${m[1]} (la más nueva)`)],
    [/^Programa do PC: versão (.+)$/, (m) => L(`PC program: version ${m[1]}`, `Programa del PC: versión ${m[1]}`)],
    [/^Versão no PC: ([^.]+(?:\.\d+)*)\. ?(.*)$/, (m) => L(`Version on the PC: ${m[1]}. `, `Versión en el PC: ${m[1]}. `) + (tr(m[2]) || '')],
    [/^Você já está na versão mais nova \((.+)\)$/, (m) => L(`You already have the newest version (${m[1]})`, `Ya tienes la versión más nueva (${m[1]})`)],
    [/^Versão nova disponível: (.+)$/, (m) => L(`New version available: ${m[1]}`, `Nueva versión disponible: ${m[1]}`)],
    [/^⬇ Atualizar o PC para (.+)$/, (m) => L(`⬇ Update the PC to ${m[1]}`, `⬇ Actualizar el PC a ${m[1]}`)],
    [/^PC atualizado para (.+)$/, (m) => L(`PC updated to ${m[1]}`, `PC actualizado a ${m[1]}`)],
    [/^🔍 Buscar entre (\d+) controles\.\.\.$/, (m) => L(`🔍 Search ${m[1]} remotes...`, `🔍 Buscar entre ${m[1]} controles...`)],
    [/^Apagar "(.+)"\?$/, (m) => L(`Delete "${m[1]}"?`, `¿Eliminar "${m[1]}"?`)],
    [/^Confirmar: (.+)\?$/, (m) => L(`Confirm: ${tr(m[1])}?`, `¿Confirmar: ${tr(m[1])}?`)],
    [/^Finalizar (.+)\?$/, (m) => L(`End ${m[1]}?`, `¿Finalizar ${m[1]}?`)],
    [/^Definir volume: (\d+)%$/, (m) => L(`Set volume: ${m[1]}%`, `Fijar volumen: ${m[1]}%`)],
    [/^Enviando (\d+)%$/, (m) => L(`Sending ${m[1]}%`, `Enviando ${m[1]}%`)],
    [/^(\d+) botões$/, (m) => L(`${m[1]} buttons`, `${m[1]} botones`)],
    [/^(.+) · (\d+) processo\(s\)$/, (m) => L(`${m[1]} · ${m[2]} process(es)`, `${m[1]} · ${m[2]} proceso(s)`)],
    [/^(\d+) finalizado\(s\)$/, (m) => L(`${m[1]} ended`, `${m[1]} finalizado(s)`)],
    [/^PC Remote versão (.+) · (\d+) controles · conectado a (.+)\. Sem anúncios, sem assinatura\.$/, (m) => L(`PC Remote version ${m[1]} · ${m[2]} remotes · connected to ${m[3]}. No ads, no subscription.`, `PC Remote versión ${m[1]} · ${m[2]} controles · conectado a ${m[3]}. Sin anuncios, sin suscripción.`)],
    [/^Tela (\d+)(.*)$/, (m) => L(`Screen ${m[1]}${m[2]}`, `Pantalla ${m[1]}${m[2]}`)],
    [/^Instalado: (.+)\.$/, (m) => L(`Installed: ${m[1]}.`, `Instalado: ${m[1]}.`)],
    [/^Abrir (.+)$/, (m) => L(`Open ${m[1]}`, `Abrir ${m[1]}`)],
  ];
  const tr = window.tr = (s) => {
    if (!s || typeof s !== 'string') return s;
    const k = s.trim();
    if (!k) return s;
    let out = T(k);
    if (out == null) for (const [re, fn] of PATTERNS) { const m = k.match(re); if (m) { out = fn(m); break; } }
    if (out == null) return s;
    return s.replace(k, out);    // mantém os espaços em volta
  };

  // troca os textos que aparecem na tela (e os que forem aparecendo depois)
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT']);
  const ATTRS = ['title', 'placeholder', 'aria-label'];
  const doText = (n) => {
    const p = n.parentNode;
    if (!p || SKIP.has(p.nodeName) || p.closest?.('[data-no-tr]')) return;
    const v = n.nodeValue, t = tr(v);
    if (t !== v) n.nodeValue = t;
  };
  const doEl = (el) => {
    if (el.closest && el.closest('[data-no-tr]')) return;
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } }
  };
  const walk = (root) => {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) { if (root.nodeType === 1) doEl(root); return; }
    doEl(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  };
  const start = () => {
    walk(document.body);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doEl(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  // janelas do navegador (confirmar, perguntar, avisar)
  const c = window.confirm, p = window.prompt, a = window.alert;
  window.confirm = (m) => c.call(window, tr(m));
  window.prompt = (m, d) => p.call(window, tr(m), d);
  window.alert = (m) => a.call(window, tr(m));
})();
