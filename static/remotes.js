// Remotos embutidos. Cada botão: [rótulo, ação, opções]
// Ações: key:ctrl+t | text:olá | media:playpause | vol:up | power:lock | run:cmd | open:url-ou-caminho
//        mouse:left | bright:up | wait:200 | voice:frase  — ou uma lista de ações em sequência.
// Opções: {w:2} ocupa 2 colunas, {hold:1} repete enquanto pressionado, {c:'green'|'red'|'blue'}, {confirm:1}
const R = (id, name, icon, cat, cols, rows, extra = {}) => ({ id, name, icon, cat, cols, rows, ...extra });
const H = { hold: 1 };
const MEDIA_ROW = [['⏮', 'media:prev'], ['⏯', 'media:playpause', { c: 'green' }], ['⏭', 'media:next']];
const VOL_ROW = [['🔉', 'vol:down', H], ['🔇', 'vol:mute'], ['🔊', 'vol:up', H]];
const ARROWS = [['', null], ['▲', 'key:up', H], [''], ['◀', 'key:left', H], ['OK', 'key:enter', { c: 'blue' }], ['▶', 'key:right', H], [''], ['▼', 'key:down', H], ['']];

// Remotos especiais (telas próprias)
const SPECIAL = [
  R('trackpad', 'Mouse e teclado', '🖱️', 'Básico', 0, [], { special: 'trackpad' }),
  R('keyboard', 'Teclado dedicado (teclas especiais)', '⌨️', 'Básico', 0, [], { special: 'keyboard' }),
  R('mirror', 'Espelhar tela + mouse e teclado', '🖥️', 'Básico', 0, [], { special: 'mirror' }),
  R('voice', 'Comandos de voz', '🎙️', 'Básico', 0, [], { special: 'voice' }),
  R('mic', 'Celular como microfone do PC', '🎤', 'Básico', 0, [], { special: 'mic' }),
  R('windows', 'Janelas abertas', '🗔', 'Sistema', 0, [], { special: 'windows' }),
  R('procs', 'Gerenciador de tarefas', '📊', 'Sistema', 0, [], { special: 'procs' }),
  R('files', 'Arquivos', '📁', 'Sistema', 0, [], { special: 'files' }),
  R('clipboard', 'Área de transferência', '📋', 'Sistema', 0, [], { special: 'clipboard' }),
  R('run', 'Executar comando', '▶️', 'Sistema', 0, [], { special: 'run' }),
  R('nfc', 'Ações via NFC', '📶', 'Extras', 0, [], { special: 'nfc' }),
  R('editor', 'Criar remoto personalizado', '🛠️', 'Extras', 0, [], { special: 'editor' }),
];

const BUILTIN = [
  R('media', 'Mídia', '🎵', 'Básico', 3, [
    MEDIA_ROW, [['⏹ Parar', 'media:stop'], ['', null], ['', null]], VOL_ROW,
  ]),
  R('volume', 'Volume', '🔊', 'Básico', 3, [
    [['0%', 'vol:set:0'], ['25%', 'vol:set:25'], ['50%', 'vol:set:50']],
    [['75%', 'vol:set:75'], ['100%', 'vol:set:100'], ['🔇', 'vol:mute']],
    [['−', 'vol:down', { ...H, w: 1 }], ['', null], ['+', 'vol:up', H]],
  ], { slider: 'vol' }),
  R('power', 'Energia', '⏻', 'Básico', 2, [
    [['🔒 Bloquear', 'power:lock'], ['🌙 Suspender', 'power:sleep', { confirm: 1 }]],
    [['⏻ Desligar', 'power:shutdown', { c: 'red', confirm: 1 }], ['🔄 Reiniciar', 'power:restart', { c: 'red', confirm: 1 }]],
    [['❄ Hibernar', 'power:hibernate', { confirm: 1 }], ['🚪 Sair da conta', 'power:logoff', { confirm: 1 }]],
    [['🖥 Desligar tela', 'power:monitoroff'], ['✋ Cancelar desligamento', 'power:cancel', { c: 'green' }]],
  ]),
  R('navigation', 'Navegação (setas)', '🧭', 'Básico', 3, [
    [['Esc', 'key:esc'], ['Tab', 'key:tab'], ['⌫', 'key:backspace', H]],
    ARROWS.slice(0, 3), ARROWS.slice(3, 6), ARROWS.slice(6, 9),
    [['Home', 'key:home'], ['PgUp', 'key:pgup', H], ['PgDn', 'key:pgdn', H]],
    [['End', 'key:end'], ['Espaço', 'key:space'], ['Del', 'key:delete', H]],
  ]),
  R('numpad', 'Teclado numérico', '🔢', 'Básico', 4, [
    [['7', 'key:num7'], ['8', 'key:num8'], ['9', 'key:num9'], ['÷', 'key:divide']],
    [['4', 'key:num4'], ['5', 'key:num5'], ['6', 'key:num6'], ['×', 'key:multiply']],
    [['1', 'key:num1'], ['2', 'key:num2'], ['3', 'key:num3'], ['−', 'key:subtract']],
    [['0', 'key:num0'], [',', 'key:decimal'], ['⌫', 'key:backspace', H], ['+', 'key:add']],
    [['Enter', 'key:enter', { w: 4, c: 'blue' }]],
  ]),
  R('brightness', 'Brilho da tela', '☀️', 'Sistema', 3, [
    [['🔅 −', 'bright:down'], ['50%', 'bright:50'], ['🔆 +', 'bright:up']],
    [['10%', 'bright:10'], ['75%', 'bright:75'], ['100%', 'bright:100']],
  ], { note: 'Funciona em notebooks (monitores externos geralmente não aceitam).' }),
  R('winshort', 'Atalhos do Windows', '🪟', 'Sistema', 3, [
    [['Iniciar', 'key:win'], ['Área de trab.', 'key:win+d'], ['Explorer', 'key:win+e']],
    [['Alt+Tab', 'key:alt+tab'], ['Visão tarefas', 'key:win+tab'], ['Fechar', 'key:alt+f4', { c: 'red' }]],
    [['Snap ◀', 'key:win+left'], ['Maximizar', 'key:win+up'], ['Snap ▶', 'key:win+right']],
    [['Print', 'key:win+printscreen'], ['Recorte', 'key:win+shift+s'], ['Emojis', 'key:win+period']],
    [['Config.', 'key:win+i'], ['Pesquisar', 'key:win+s'], ['Notificações', 'key:win+n']],
    [['Ger. tarefas', 'key:ctrl+shift+esc'], ['Executar', 'key:win+r'], ['Bloquear', 'key:win+l']],
    [['Desktop ◀', 'key:win+ctrl+left'], ['Novo desktop', 'key:win+ctrl+d'], ['Desktop ▶', 'key:win+ctrl+right']],
    [['Projetar', 'key:win+p'], ['Gravar (Game Bar)', 'key:win+alt+r'], ['Game Bar', 'key:win+g']],
  ]),
  R('edit', 'Edição (copiar/colar)', '✂️', 'Sistema', 3, [
    [['Copiar', 'key:ctrl+c'], ['Recortar', 'key:ctrl+x'], ['Colar', 'key:ctrl+v']],
    [['Desfazer', 'key:ctrl+z', H], ['Refazer', 'key:ctrl+y', H], ['Sel. tudo', 'key:ctrl+a']],
    [['Salvar', 'key:ctrl+s'], ['Localizar', 'key:ctrl+f'], ['Imprimir', 'key:ctrl+p']],
    [['Novo', 'key:ctrl+n'], ['Abrir', 'key:ctrl+o'], ['Negrito', 'key:ctrl+b']],
    [['Palavra ◀', 'key:ctrl+left', H], ['⌫ Palavra', 'key:ctrl+backspace', H], ['Palavra ▶', 'key:ctrl+right', H]],
  ]),
  R('apps', 'Iniciar programas', '🚀', 'Sistema', 3, [
    [['Bloco de notas', 'run:notepad'], ['Calculadora', 'run:calc'], ['Paint', 'run:mspaint']],
    [['Explorer', 'run:explorer'], ['Terminal', 'run:wt'], ['Config.', 'open:ms-settings:']],
    [['Chrome', 'run:start chrome'], ['Edge', 'run:start msedge'], ['Firefox', 'run:start firefox']],
    [['Spotify', 'open:spotify:'], ['Steam', 'open:steam://open/main'], ['Discord', 'open:discord:']],
    [['Word', 'run:start winword'], ['Excel', 'run:start excel'], ['PowerPoint', 'run:start powerpnt']],
    [['VS Code', 'run:code'], ['Ger. tarefas', 'run:taskmgr'], ['Painel controle', 'run:control']],
  ]),
  // ---------- Música
  R('spotify', 'Spotify', '🟢', 'Música', 3, [
    [['Abrir Spotify', 'open:spotify:', { w: 3, c: 'green' }]], MEDIA_ROW, VOL_ROW,
    [['🔀 Aleatório', 'key:ctrl+s'], ['🔁 Repetir', 'key:ctrl+r'], ['❤ Curtir', 'key:alt+shift+b']],
    [['⏪ −5s', 'key:shift+left', H], ['🔍 Buscar', 'key:ctrl+k'], ['⏩ +5s', 'key:shift+right', H]],
    [['Vol app −', 'key:ctrl+down', H], ['Biblioteca', 'key:alt+shift+0'], ['Vol app +', 'key:ctrl+up', H]],
  ]),
  R('ytmusic', 'YouTube Music', '🔴', 'Música', 3, [
    [['Abrir YT Music', 'open:https://music.youtube.com', { w: 3, c: 'red' }]], MEDIA_ROW, VOL_ROW,
    [['👍 Gostei', 'key:shift+equal'], ['🔁 Repetir', 'key:r'], ['🔀 Aleatório', 'key:s']],
    [['⏪ −10s', 'key:h', H], ['🔍 Buscar', 'key:slash'], ['⏩ +10s', 'key:l', H]],
  ]),
  R('deezer', 'Deezer', '🎧', 'Música', 3, [[['Abrir Deezer', 'open:https://www.deezer.com', { w: 3 }]], MEDIA_ROW, VOL_ROW]),
  R('applemusic', 'Apple Music / iTunes', '🍎', 'Música', 3, [
    [['Abrir Apple Music', 'open:https://music.apple.com', { w: 3 }]], MEDIA_ROW, VOL_ROW,
    [['🔁 Repetir', 'key:ctrl+r'], ['🔀 Aleatório', 'key:ctrl+s'], ['🔍 Buscar', 'key:ctrl+f']],
  ]),
  R('wmp', 'Media Player (Windows)', '▶', 'Música', 3, [
    [['Abrir', 'open:mswindowsmusic:', { w: 3 }]], MEDIA_ROW, VOL_ROW,
    [['⏪', 'key:ctrl+b'], ['🔀', 'key:ctrl+h'], ['⏩', 'key:ctrl+f']],
    [['Tela cheia', 'key:f11', { w: 3 }]],
  ]),
  // ---------- Vídeo
  R('youtube', 'YouTube', '📺', 'Vídeo', 3, [
    [['Abrir YouTube', 'open:https://www.youtube.com', { w: 3, c: 'red' }]],
    [['⏪ −10s', 'key:j', H], ['⏯', 'key:k', { c: 'green' }], ['⏩ +10s', 'key:l', H]],
    [['⏮ Anterior', 'key:shift+p'], ['⛶ Tela cheia', 'key:f'], ['⏭ Próximo', 'key:shift+n']],
    [['🔉', 'key:down', H], ['🔇 Mudo', 'key:m'], ['🔊', 'key:up', H]],
    [['🐢 Lento', 'key:shift+comma'], ['CC Legendas', 'key:c'], ['🐇 Rápido', 'key:shift+period']],
    [['◀ 5s', 'key:left', H], ['Teatro', 'key:t'], ['5s ▶', 'key:right', H]],
    [['🔍 Buscar', 'key:slash'], ['Miniplayer', 'key:i'], ['Início', 'key:0']],
  ]),
  R('netflix', 'Netflix', '🎬', 'Vídeo', 3, [
    [['Abrir Netflix', 'open:https://www.netflix.com', { w: 3, c: 'red' }]],
    [['⏪ −10s', 'key:left', H], ['⏯', 'key:space', { c: 'green' }], ['⏩ +10s', 'key:right', H]],
    [['🔉', 'key:down', H], ['🔇', 'key:m'], ['🔊', 'key:up', H]],
    [['⛶ Tela cheia', 'key:f'], ['⏭ Pular abertura', 'key:s'], ['Esc', 'key:esc']],
  ]),
  R('prime', 'Prime Video', '📦', 'Vídeo', 3, [
    [['Abrir Prime Video', 'open:https://www.primevideo.com', { w: 3, c: 'blue' }]],
    [['⏪', 'key:left', H], ['⏯', 'key:space', { c: 'green' }], ['⏩', 'key:right', H]],
    [['🔉', 'key:down', H], ['🔇', 'key:m'], ['🔊', 'key:up', H]],
    [['⛶ Tela cheia', 'key:f', { w: 2 }], ['Esc', 'key:esc']],
  ]),
  R('disney', 'Disney+', '🏰', 'Vídeo', 3, [
    [['Abrir Disney+', 'open:https://www.disneyplus.com', { w: 3, c: 'blue' }]],
    [['⏪', 'key:left', H], ['⏯', 'key:space', { c: 'green' }], ['⏩', 'key:right', H]],
    [['🔉', 'key:down', H], ['⛶ Tela cheia', 'key:f'], ['🔊', 'key:up', H]],
  ]),
  R('max', 'Max (HBO)', '🟣', 'Vídeo', 3, [
    [['Abrir Max', 'open:https://play.max.com', { w: 3 }]],
    [['⏪', 'key:left', H], ['⏯', 'key:space', { c: 'green' }], ['⏩', 'key:right', H]],
    [['🔉', 'key:down', H], ['⛶ Tela cheia', 'key:f'], ['🔊', 'key:up', H]],
  ]),
  R('globoplay', 'Globoplay', '🌐', 'Vídeo', 3, [
    [['Abrir Globoplay', 'open:https://globoplay.globo.com', { w: 3 }]],
    [['⏪', 'key:left', H], ['⏯', 'key:space', { c: 'green' }], ['⏩', 'key:right', H]],
    [['🔉', 'key:down', H], ['⛶ Tela cheia', 'key:f'], ['🔊', 'key:up', H]],
  ]),
  R('twitch', 'Twitch', '💜', 'Vídeo', 3, [
    [['Abrir Twitch', 'open:https://www.twitch.tv', { w: 3 }]],
    [['🔇 Mudo', 'key:m'], ['⏯', 'key:space', { c: 'green' }], ['⛶ Tela cheia', 'key:f']],
    [['Modo teatro', 'key:alt+t', { w: 3 }]],
  ]),
  R('vlc', 'VLC', '🔶', 'Vídeo', 3, [
    [['Abrir VLC', 'run:start vlc', { w: 3, c: 'blue' }]],
    [['⏮', 'key:p'], ['⏯', 'key:space', { c: 'green' }], ['⏭', 'key:n']],
    [['⏪ −10s', 'key:alt+left', H], ['⏹', 'key:s'], ['⏩ +10s', 'key:alt+right', H]],
    [['🔉', 'key:ctrl+down', H], ['🔇', 'key:m'], ['🔊', 'key:ctrl+up', H]],
    [['⛶ Tela cheia', 'key:f'], ['Legenda', 'key:v'], ['Áudio', 'key:b']],
    [['🐢 Lento', 'key:minus'], ['Normal', 'key:equal'], ['🐇 Rápido', 'key:plus']],
    [['Abrir arquivo', 'key:ctrl+o'], ['Proporção', 'key:a'], ['Snapshot', 'key:shift+s']],
  ]),
  R('mpc', 'MPC-HC / MPC-BE', '🎞️', 'Vídeo', 3, [
    [['⏮', 'key:pgup'], ['⏯', 'key:space', { c: 'green' }], ['⏭', 'key:pgdn']],
    [['⏪', 'key:left', H], ['⏹', 'key:period'], ['⏩', 'key:right', H]],
    [['🔉', 'key:down', H], ['🔇', 'key:ctrl+m'], ['🔊', 'key:up', H]],
    [['⛶ Tela cheia', 'key:alt+enter'], ['Legenda', 'key:s'], ['Áudio', 'key:a']],
  ]),
  R('potplayer', 'PotPlayer', '🍯', 'Vídeo', 3, [
    [['⏮', 'key:pgup'], ['⏯', 'key:space', { c: 'green' }], ['⏭', 'key:pgdn']],
    [['⏪', 'key:left', H], ['⏹', 'key:f4'], ['⏩', 'key:right', H]],
    [['🔉', 'key:down', H], ['🔇', 'key:m'], ['🔊', 'key:up', H]],
    [['⛶ Tela cheia', 'key:enter'], ['Legenda', 'key:alt+l'], ['Áudio', 'key:ctrl+a']],
  ]),
  R('kodi', 'Kodi', '🎛️', 'Vídeo', 3, [
    [['Abrir Kodi', 'run:start kodi', { w: 3 }]],
    ARROWS.slice(0, 3), ARROWS.slice(3, 6), ARROWS.slice(6, 9),
    [['↩ Voltar', 'key:backspace'], ['☰ Menu', 'key:c'], ['ℹ Info', 'key:i']],
    [['⏪', 'key:r'], ['⏯', 'key:space', { c: 'green' }], ['⏩', 'key:f']],
    [['🔉', 'key:minus', H], ['⏹', 'key:x'], ['🔊', 'key:plus', H]],
  ]),
  R('plex', 'Plex', '🟠', 'Vídeo', 3, [
    [['Abrir Plex', 'open:https://app.plex.tv', { w: 3 }]],
    [['⏪', 'key:left', H], ['⏯', 'key:space', { c: 'green' }], ['⏩', 'key:right', H]],
    [['🔉', 'key:down', H], ['⛶ Tela cheia', 'key:f'], ['🔊', 'key:up', H]],
  ]),
  R('photos', 'Fotos / visualizador', '🖼️', 'Vídeo', 3, [
    [['◀ Anterior', 'key:left', H], ['⛶ Tela cheia', 'key:f11'], ['Próxima ▶', 'key:right', H]],
    [['🔍 −', 'key:ctrl+minus', H], ['Ajustar', 'key:ctrl+0'], ['🔍 +', 'key:ctrl+plus', H]],
    [['↺ Girar', 'key:ctrl+r'], ['Slideshow', 'key:f5'], ['🗑 Excluir', 'key:delete', { confirm: 1 }]],
  ]),
  // ---------- Navegadores e internet
  R('browser', 'Navegador (Chrome/Edge)', '🌐', 'Internet', 3, [
    [['◀ Voltar', 'key:alt+left'], ['⟳ Atualizar', 'key:f5'], ['Avançar ▶', 'key:alt+right']],
    [['Nova aba', 'key:ctrl+t'], ['Fechar aba', 'key:ctrl+w', { c: 'red' }], ['Reabrir aba', 'key:ctrl+shift+t']],
    [['◀ Aba', 'key:ctrl+shift+tab', H], ['Barra endereço', 'key:ctrl+l'], ['Aba ▶', 'key:ctrl+tab', H]],
    [['🔍 −', 'key:ctrl+minus'], ['100%', 'key:ctrl+0'], ['🔍 +', 'key:ctrl+plus']],
    [['⬆ Topo', 'key:home'], ['PgUp', 'key:pgup', H], ['PgDn', 'key:pgdn', H]],
    [['⛶ Tela cheia', 'key:f11'], ['Anônima', 'key:ctrl+shift+n'], ['Favoritar', 'key:ctrl+d']],
    [['Histórico', 'key:ctrl+h'], ['Downloads', 'key:ctrl+j'], ['Nova janela', 'key:ctrl+n']],
  ]),
  R('firefox', 'Firefox', '🦊', 'Internet', 3, [
    [['◀', 'key:alt+left'], ['⟳', 'key:f5'], ['▶', 'key:alt+right']],
    [['Nova aba', 'key:ctrl+t'], ['Fechar aba', 'key:ctrl+w', { c: 'red' }], ['Reabrir', 'key:ctrl+shift+t']],
    [['◀ Aba', 'key:ctrl+pgup', H], ['Endereço', 'key:ctrl+l'], ['Aba ▶', 'key:ctrl+pgdn', H]],
    [['Leitura', 'key:f9'], ['Privada', 'key:ctrl+shift+p'], ['⛶', 'key:f11']],
  ]),
  R('websites', 'Sites favoritos', '⭐', 'Internet', 3, [
    [['Google', 'open:https://www.google.com'], ['YouTube', 'open:https://www.youtube.com'], ['Gmail', 'open:https://mail.google.com']],
    [['WhatsApp', 'open:https://web.whatsapp.com'], ['Instagram', 'open:https://www.instagram.com'], ['X', 'open:https://x.com']],
    [['Netflix', 'open:https://www.netflix.com'], ['Twitch', 'open:https://www.twitch.tv'], ['Spotify Web', 'open:https://open.spotify.com']],
    [['ChatGPT', 'open:https://chatgpt.com'], ['Claude', 'open:https://claude.ai'], ['GitHub', 'open:https://github.com']],
    [['Drive', 'open:https://drive.google.com'], ['Maps', 'open:https://maps.google.com'], ['Tradutor', 'open:https://translate.google.com']],
  ]),
  // ---------- Trabalho
  R('slides', 'Apresentação (PowerPoint)', '📽️', 'Trabalho', 2, [
    [['◀ Anterior', 'key:left', { h: 2 }], ['Próximo ▶', 'key:right', { c: 'green' }]],
    [['▶ Do início', 'key:f5'], ['▶ Deste slide', 'key:shift+f5']],
    [['⬛ Tela preta', 'key:b'], ['⬜ Tela branca', 'key:w']],
    [['Primeiro', 'key:home'], ['Último', 'key:end']],
    [['🖊 Caneta', 'key:ctrl+p'], ['Laser', 'key:ctrl+l']],
    [['Encerrar', 'key:esc', { c: 'red', w: 2 }]],
  ]),
  R('word', 'Word', '📝', 'Trabalho', 3, [
    [['Negrito', 'key:ctrl+b'], ['Itálico', 'key:ctrl+i'], ['Sublinhado', 'key:ctrl+u']],
    [['Esquerda', 'key:ctrl+l'], ['Centro', 'key:ctrl+e'], ['Direita', 'key:ctrl+r']],
    [['Desfazer', 'key:ctrl+z', H], ['Salvar', 'key:ctrl+s'], ['Refazer', 'key:ctrl+y', H]],
    [['Fonte −', 'key:ctrl+shift+comma'], ['Localizar', 'key:ctrl+f'], ['Fonte +', 'key:ctrl+shift+period']],
    [['Início doc', 'key:ctrl+home'], ['Imprimir', 'key:ctrl+p'], ['Fim doc', 'key:ctrl+end']],
  ]),
  R('excel', 'Excel', '📗', 'Trabalho', 3, [
    [['', null], ['▲', 'key:up', H], ['', null]],
    [['◀', 'key:left', H], ['Editar F2', 'key:f2'], ['▶', 'key:right', H]],
    [['', null], ['▼', 'key:down', H], ['', null]],
    [['◀ Planilha', 'key:ctrl+pgup'], ['Salvar', 'key:ctrl+s'], ['Planilha ▶', 'key:ctrl+pgdn']],
    [['Soma Σ', 'key:alt+equal'], ['Filtro', 'key:ctrl+shift+l'], ['Recalcular', 'key:f9']],
    [['Enter', 'key:enter'], ['Tab', 'key:tab'], ['Esc', 'key:esc']],
  ]),
  R('meet', 'Reunião (Meet/Zoom/Teams)', '👥', 'Trabalho', 2, [
    [['🎤 Meet: mic', 'key:ctrl+d'], ['📷 Meet: câmera', 'key:ctrl+e']],
    [['🎤 Zoom: mic', 'key:alt+a'], ['📷 Zoom: câmera', 'key:alt+v']],
    [['🎤 Teams: mic', 'key:ctrl+shift+m'], ['📷 Teams: câmera', 'key:ctrl+shift+o']],
    [['✋ Teams: mão', 'key:ctrl+shift+k'], ['✋ Zoom: mão', 'key:alt+y']],
    [['📴 Teams: sair', 'key:ctrl+shift+h', { c: 'red' }], ['📴 Zoom: sair', 'key:alt+q', { c: 'red' }]],
  ]),
  R('discord', 'Discord', '💬', 'Trabalho', 2, [
    [['Abrir Discord', 'open:discord:', { w: 2, c: 'blue' }]],
    [['🎤 Mudo', 'key:ctrl+shift+m'], ['🎧 Ensurdecer', 'key:ctrl+shift+d']],
    [['📴 Sair da chamada', 'key:ctrl+shift+alt+d'], ['Busca rápida', 'key:ctrl+k']],
    [['◀ Servidor', 'key:ctrl+alt+up'], ['Servidor ▶', 'key:ctrl+alt+down']],
  ]),
  R('vscode', 'VS Code', '💻', 'Trabalho', 3, [
    [['Paleta', 'key:ctrl+shift+p'], ['Abrir arquivo', 'key:ctrl+p'], ['Terminal', 'key:ctrl+backquote']],
    [['Salvar', 'key:ctrl+s'], ['Comentar', 'key:ctrl+slash'], ['Formatar', 'key:shift+alt+f']],
    [['▶ Debug', 'key:f5'], ['Passo', 'key:f10'], ['Entrar', 'key:f11']],
    [['◀ Aba', 'key:ctrl+pgup'], ['Fechar aba', 'key:ctrl+w'], ['Aba ▶', 'key:ctrl+pgdn']],
    [['Barra lateral', 'key:ctrl+b'], ['Buscar', 'key:ctrl+shift+f'], ['Ir p/ linha', 'key:ctrl+g']],
  ]),
  R('explorer', 'Explorador de arquivos', '🗂️', 'Trabalho', 3, [
    [['Abrir', 'key:win+e', { w: 3 }]],
    [['◀ Voltar', 'key:alt+left'], ['⬆ Pasta acima', 'key:alt+up'], ['Avançar ▶', 'key:alt+right']],
    [['Nova pasta', 'key:ctrl+shift+n'], ['Renomear', 'key:f2'], ['🗑 Excluir', 'key:delete', { confirm: 1 }]],
    [['Copiar', 'key:ctrl+c'], ['Colar', 'key:ctrl+v'], ['Propriedades', 'key:alt+enter']],
    [['', null], ['▲', 'key:up', H], ['', null]],
    [['◀', 'key:left', H], ['Abrir ↵', 'key:enter', { c: 'blue' }], ['▶', 'key:right', H]],
    [['', null], ['▼', 'key:down', H], ['', null]],
  ]),
  // ---------- Jogos e streaming
  R('obs', 'OBS Studio', '⏺', 'Jogos', 2, [
    [['Abrir OBS', 'run:start obs64', { w: 2 }]],
    [['⏺ Gravar (F9)', 'key:f9', { c: 'red' }], ['📡 Live (F10)', 'key:f10', { c: 'red' }]],
    [['Cena 1 (F1)', 'key:f1'], ['Cena 2 (F2)', 'key:f2']],
    [['Cena 3 (F3)', 'key:f3'], ['Cena 4 (F4)', 'key:f4']],
    [['🎤 Mudo (F6)', 'key:f6'], ['Replay (F8)', 'key:f8']],
  ], { note: 'Defina esses atalhos em OBS → Configurações → Atalhos.' }),
  R('gamepad', 'Controle de jogo (WASD)', '🎮', 'Jogos', 4, [
    [['Q', 'key:q'], ['W', 'key:w', H], ['E', 'key:e'], ['R', 'key:r']],
    [['A', 'key:a', H], ['S', 'key:s', H], ['D', 'key:d', H], ['F', 'key:f']],
    [['Shift', 'key:shift', H], ['Ctrl', 'key:ctrl', H], ['Espaço', 'key:space', { ...H, w: 2 }]],
    [['1', 'key:1'], ['2', 'key:2'], ['3', 'key:3'], ['4', 'key:4']],
    [['Esc', 'key:esc'], ['Tab', 'key:tab'], ['Enter', 'key:enter'], ['M', 'key:m']],
  ]),
  R('steam', 'Steam', '♨️', 'Jogos', 3, [
    [['Abrir Steam', 'open:steam://open/main', { w: 3 }]],
    [['Big Picture', 'open:steam://open/bigpicture', { w: 2 }], ['Biblioteca', 'open:steam://open/games']],
    [['Overlay', 'key:shift+tab'], ['Screenshot', 'key:f12'], ['Amigos', 'open:steam://open/friends']],
  ]),
  R('xbox', 'Xbox Game Bar', '🟩', 'Jogos', 3, [
    [['Game Bar', 'key:win+g', { w: 3, c: 'green' }]],
    [['Gravar', 'key:win+alt+r', { c: 'red' }], ['Captura', 'key:win+alt+printscreen'], ['Últimos 30s', 'key:win+alt+g']],
    [['Mic', 'key:win+alt+m'], ['Desempenho', 'key:win+alt+k'], ['App Xbox', 'open:xbox:']],
  ]),
  R('calculator', 'Calculadora', '🧮', 'Trabalho', 4, [
    [['Abrir', 'run:calc', { w: 2 }], ['C', 'key:esc'], ['⌫', 'key:backspace']],
    [['7', 'text:7'], ['8', 'text:8'], ['9', 'text:9'], ['÷', 'text:/']],
    [['4', 'text:4'], ['5', 'text:5'], ['6', 'text:6'], ['×', 'text:*']],
    [['1', 'text:1'], ['2', 'text:2'], ['3', 'text:3'], ['−', 'text:-']],
    [['0', 'text:0'], [',', 'text:,'], ['=', 'key:enter', { c: 'blue' }], ['+', 'text:+']],
  ]),
];

const ALL_BUILTIN = [...SPECIAL, ...BUILTIN];

const DEFAULT_QUICK = [
  { l: '⏯', a: 'media:playpause' }, { l: '🔉', a: 'vol:down' }, { l: '🔊', a: 'vol:up' },
  { l: '🔇', a: 'vol:mute' }, { l: '⏭', a: 'media:next' }, { l: '🔒', a: 'power:lock' },
];
