// All text lives here. Other languages come once the design has settled.
const STRINGS = {
  title: 'Tic Tac Cube', tagline: 'Tic tac toe in three dimensions.', madeBy: 'made by {maker} with {claude}',
  toLight: 'Switch to light mode', toDark: 'Switch to dark mode',
  yourName: 'Your name', namePlaceholder: 'Name', nameRule: 'English letters and numbers, up to {n}', randomName: 'Random name', changePicture: 'Change picture', removePicture: 'Remove picture',
  allGames: 'All games', createRoom: 'Create a room', roomCode: 'Room code', join: 'Join', joinRoom: 'Join room {code}', backTo: 'Back to room {code}',
  howTo: 'How to play', rulesShort: 'Rules', settings: 'Settings', save: 'Save', cancel: 'Cancel', close: 'Close', profile: 'Your profile', editProfile: 'Edit your profile',
  copyLink: 'Copy invite link', clickCopy: 'Click to copy link', copyCode: 'Copy room code', codeCopied: 'Room code copied', copied: 'Link copied', qrLabel: 'QR code that opens the invite link for room {code}',
  goesFirst: 'Who goes first', random: 'Random', host: 'Host', offline: 'Offline', openSeat: 'Open seat', removePlayer: 'Remove {name}',
  start: 'Start game', needPlayers: 'Invite a friend, or add a bot.', needWait: 'Invite a friend to start.', addBot: 'Add bot', bot: 'Bot', botLevel: 'Bot level', waitHost: 'Waiting for {name} to start the game.',
  yourTurn: 'Your turn', turnOf: '{name} is playing', swapAsk: 'Play a piece, or', swapDo: 'Take theirs', swapThey: 'and may take your piece',
  hintCube: 'Separate the cube to play', hintSplit: 'Pick a layer', hintCell: 'Pick a square', hintDrop: 'Pick a square, and the piece drops',
  size: 'Cube size', gravity: 'Gravity', on: 'On', off: 'Off', about: '{goal} in a row wins. About {m} minutes.',
  view: 'View', cubeView: 'Cube', horizontal: 'Horizontal', front: 'Front', side: 'Side', layers: 'Layers', layerName: '{view} layer {k}', dropsTo: 'drops to layer {k}',
  no3d: '3D isn\u2019t available in this browser, so layers are shown flat.',
  youWin: 'You win', wins: '{name} wins', draw: 'It\u2019s a draw', drawDead: 'Every line is blocked.', drawFull: 'The cube is full.', lineAlt: 'The winning line, from {from} to {to}',
  again: 'Play again', backToRoom: 'Back to room', seeBoard: 'See the board', result: 'Result', waitAgain: 'Waiting for the host to start again.',
  waitRejoin: 'Waiting for {name} to rejoin', waitTitle: 'Waiting for a player to rejoin', waitText: 'The game resumes when they\u2019re back. Going back to the room ends it.',
  endGame: 'End game', endSure: 'End this game?', endText: 'You both go back to the room, and this game is lost.', keepPlaying: 'Keep playing',
  notice_ended: '{name} ended the game', notice_swap: '{name} took over the first piece', notice_back: '{name} went back to the room',
  leave: 'Leave', stay: 'Stay', leaveSure: 'Leave this room?', leaveText: 'You can come back from the home page for 10 minutes.', leaveLast: 'Nobody else is here, so you will need the room code to come back.',
  connecting: 'Connecting to the room\u2026', reconnecting: 'Connection lost. Reconnecting\u2026', stepServer: 'Reach the game server', stepJoin: 'Join the room',
  attempt: 'Attempt {n}', slow: 'This is taking longer than usual.', whyServer: 'Your browser can\u2019t reach the game server. Check your connection, or try another network.', whyRoom: 'The server answered, but the room didn\u2019t. Try reloading the page.',
  details: 'Connection details', connInfo: 'Connection info', connIntro: 'What this browser saw while connecting. If someone is stuck, send this and their report.',
  copyReport: 'Copy report', sendReport: 'Send to GitHub', reportCopied: 'Report copied', reportNote: 'No names or network addresses are included. Sending needs a GitHub account, and the report will be public.',
  debug: 'Debug mode', debugWhat: 'What debug mode does', debugOn: 'Debug', getLog: 'Debug log',
  debugInfo: 'Records moves, connections, errors and each player\u2019s browser, without names. Nothing is sent until the host saves the log to GitHub, where it is public.',
  logIntro: 'Every move, connection and error in this room. It will be public once saved.',
  logSave: 'Save to GitHub', logDownload: 'Download', logUpload: 'Open GitHub upload', logLong: 'This log is too long to hand over directly. Download it, then drop the file on the GitHub upload page.',
  err_missing: 'There is no open room with that code. Check it with your host.', err_playing: 'That room is in the middle of a game. Ask the host to return to the room, then join.', err_full: 'That room already has 2 players.',
  err_removed: 'The host removed you from the room.', err_bad: 'Could not join. Reload and try again.', err_picture: 'That file could not be read as a picture. Try a JPG or PNG.', err_code: 'Room codes have 5 letters or numbers.',
  rules: [
    ['Goal', 'Fill a straight line across the whole cube: 4 in a row on 4\u00d74\u00d74, or 5 on 5\u00d75\u00d75. Any direction counts, diagonals too.'],
    ['Your turn', 'Separate the cube, pick a layer, then pick a square. Pieces never move.'],
    ['Gravity', 'When it is on, a piece drops to the lowest empty square below the one you pick.'],
    ['Taking over', 'After the first piece, the second player can take it instead of playing. The first player then moves next.'],
    ['Draws', 'If every line holds pieces of both players, or the cube is full, no one wins.'],
    ['Tip', 'Make two threats at once. Your opponent can only block one.'],
  ],
};
export const t = (key, vars = {}) => {
  const s = STRINGS[key] ?? key;
  return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : s;
};
