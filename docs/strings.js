// All text lives here, one block per language. To add a language, copy the `en`
// block, translate the values, and list it in LANGUAGES and matchLanguage below.
// The change log has its own titles, in changes.js.
const STRINGS = {
  en: {
    title: 'Tic Tac Cube', tagline: 'Tic tac toe in three dimensions.', madeBy: 'made by {maker} with {claude}',
    toLight: 'Switch to light mode', toDark: 'Switch to dark mode', language: 'Language',
    yourName: 'Your name', namePlaceholder: 'Name', nameRule: 'English letters and numbers, up to {n}', randomName: 'Random name', changePicture: 'Change picture', removePicture: 'Remove picture',
    allGames: 'All games', createRoom: 'Create a room', roomCode: 'Room code', join: 'Join', joinRoom: 'Join room {code}', backTo: 'Back to room {code}',
    howTo: 'How to play', changeLog: 'Change log', full: 'Full screen', fullExit: 'Exit full screen', swipeUp: 'Swipe up', swipeWhy: 'Hides the address bar', rulesShort: 'Rules', settings: 'Settings', save: 'Save', cancel: 'Cancel', close: 'Close', profile: 'Your profile', editProfile: 'Edit your profile',
    copyLink: 'Copy invite link', clickCopy: 'Click to copy link', copyCode: 'Copy room code', codeCopied: 'Room code copied', copied: 'Link copied', qrLabel: 'QR code that opens the invite link for room {code}',
    goesFirst: 'Who goes first', random: 'Random', host: 'Host', offline: 'Offline', openSeat: 'Open seat', removePlayer: 'Remove {name}',
    start: 'Start game', needPlayers: 'Invite a friend, or add a bot.', needWait: 'Invite a friend to start.', addBot: 'Add bot', bot: 'Bot', botLevel: 'Bot level', custom: 'Custom',
    advanced: 'Advanced', traitsWhat: 'What these do', most: 'Max', none: 'None',
    traits: {
      straight: ['Straight lines', 'How often it notices lines along a row, a column or straight down.'],
      diagonal: ['Diagonals', 'How often it notices diagonals, mostly the ones through several layers.'],
      alert: ['Alertness', 'How often it catches a line that is one piece from done.'],
      ahead: ['Looks ahead', 'How many moves it thinks ahead.'],
      attack: ['Attack plans', 'How many threats in a row it can plan, and see coming.'],
      precise: ['Precision', 'How strictly it plays the best move it found. Lower settles for a weaker one.'],
      swap: ['Swap sense', 'How well it judges the first piece and when to swap.'],
      style: ['Style', 'How far it leans toward attacking or blocking. Each new bot gets its own lean.'],
    }, waitHost: 'Waiting for {name} to start the game.',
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
    logAll: 'All', logLatest: 'Latest: {name}', logSave: 'Save to GitHub', logDownload: 'Download', logUpload: 'Open GitHub upload', logLong: 'This log is too long to hand over directly. Download it, then drop the file on the GitHub upload page.',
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
  },
  'zh-Hant': {
    title: 'Tic Tac Cube', tagline: '立體井字棋。', madeBy: '由 {maker} 與 {claude} 共同製作',
    toLight: '切換為淺色模式', toDark: '切換為深色模式', language: '語言',
    yourName: '你的名字', namePlaceholder: '名字', nameRule: '只能用英文字母和數字，最多 {n} 個字', randomName: '隨機名字', changePicture: '更換頭像', removePicture: '移除頭像',
    allGames: '所有遊戲', createRoom: '建立房間', roomCode: '房間代碼', join: '加入', joinRoom: '加入房間 {code}', backTo: '回到房間 {code}',
    howTo: '玩法說明', changeLog: '更新紀錄', full: '全螢幕', fullExit: '離開全螢幕', swipeUp: '向上滑', swipeWhy: '隱藏網址列', rulesShort: '規則', settings: '設定', save: '儲存', cancel: '取消', close: '關閉', profile: '個人資料', editProfile: '編輯個人資料',
    copyLink: '複製邀請連結', clickCopy: '點一下複製連結', copyCode: '複製房間代碼', codeCopied: '已複製房間代碼', copied: '已複製連結', qrLabel: '房間 {code} 的邀請連結 QR 碼',
    goesFirst: '誰先手', random: '隨機', host: '房主', offline: '離線', openSeat: '空位', removePlayer: '移除 {name}',
    start: '開始遊戲', needPlayers: '邀請朋友，或加入電腦。', needWait: '邀請朋友就能開始。', addBot: '加入電腦', bot: '電腦', botLevel: '電腦強度', custom: '自訂',
    advanced: '進階', traitsWhat: '這些設定的作用', most: '最高', none: '無',
    traits: {
      straight: ['直線', '多常注意到橫排、直排和上下方向的連線。'],
      diagonal: ['斜線', '多常注意到斜的連線，尤其是穿過好幾層的。'],
      alert: ['警覺', '多常發現只差一子就完成的連線。'],
      ahead: ['預想步數', '會往後想幾步。'],
      attack: ['連續進攻', '能規劃和預見幾步連續的威脅。'],
      precise: ['精準', '多堅持下找到的最佳一步。越低，越常下稍差的棋。'],
      swap: ['接手判斷', '多會判斷第一顆棋子的好壞，以及何時該接手。'],
      style: ['風格', '多偏向進攻或防守。每個新加入的電腦偏向都不同。'],
    }, waitHost: '等待 {name} 開始遊戲。',
    yourTurn: '輪到你了', turnOf: '輪到 {name}', swapAsk: '下一子，或', swapDo: '接手對方的棋子', swapThey: '對方可能接手你的棋子',
    hintCube: '分開立方體就能下棋', hintSplit: '選一層', hintCell: '選一格', hintDrop: '選一格，棋子會往下掉',
    size: '立方體大小', gravity: '重力', on: '開', off: '關', about: '{goal} 子連成一線就獲勝，約 {m} 分鐘。',
    view: '視角', cubeView: '立方體', horizontal: '水平', front: '正面', side: '側面', layers: '層', layerName: '{view}第 {k} 層', dropsTo: '會掉到第 {k} 層',
    no3d: '這個瀏覽器無法顯示 3D，所以改用平面顯示每一層。',
    youWin: '你贏了', wins: '{name} 獲勝', draw: '平手', drawDead: '每條線都被擋住了。', drawFull: '立方體已經下滿了。', lineAlt: '獲勝的連線，從 {from} 到 {to}',
    again: '再玩一局', backToRoom: '回到房間', seeBoard: '看棋盤', result: '結果', waitAgain: '等待房主開始下一局。',
    waitRejoin: '等待 {name} 重新加入', waitTitle: '等待玩家重新加入', waitText: '對方回來後會自動繼續。回到房間會結束這一局。',
    endGame: '結束遊戲', endSure: '要結束這一局嗎？', endText: '你們會一起回到房間，這一局無法復原。', keepPlaying: '繼續玩',
    notice_ended: '{name} 結束了遊戲', notice_swap: '{name} 接手了第一顆棋子', notice_back: '{name} 回到了房間',
    leave: '離開', stay: '留下', leaveSure: '要離開房間嗎？', leaveText: '10 分鐘內可以從首頁回來。', leaveLast: '房間裡沒有其他人了，之後要輸入房間代碼才能回來。',
    connecting: '正在連線到房間…', reconnecting: '連線中斷，正在重新連線…', stepServer: '連上遊戲伺服器', stepJoin: '加入房間',
    attempt: '第 {n} 次嘗試', slow: '連線時間比平常久。', whyServer: '瀏覽器連不上遊戲伺服器。請檢查網路，或換個網路試試。', whyRoom: '伺服器有回應，但房間沒有。請重新整理頁面。',
    details: '連線細節', connInfo: '連線資訊', connIntro: '這個瀏覽器連線時看到的狀況。如果有人卡住，請把這份和對方的報告一起傳來。',
    copyReport: '複製報告', sendReport: '送到 GitHub', reportCopied: '已複製報告', reportNote: '不包含名字或網路位址。送出需要 GitHub 帳號，而且報告會公開。',
    debug: '除錯模式', debugWhat: '除錯模式的用途', debugOn: '除錯中', getLog: '除錯紀錄',
    debugInfo: '記錄每一步棋、連線、錯誤和每位玩家的瀏覽器資訊，不含名字。在房主把紀錄存到 GitHub 之前，不會送出任何內容；存上去之後任何人都看得到。',
    logIntro: '這個房間的每一步棋、連線和錯誤。儲存後會公開。',
    logAll: '全選', logLatest: '最新：{name}', logSave: '存到 GitHub', logDownload: '下載', logUpload: '開啟 GitHub 上傳頁', logLong: '這份紀錄太長，無法直接帶過去。請先下載，再把檔案拖到 GitHub 上傳頁。',
    err_missing: '找不到這個代碼的房間，請向房主確認。', err_playing: '這個房間正在遊戲中。請房主先回到房間，你再加入。', err_full: '這個房間已經有 2 位玩家。',
    err_removed: '房主把你移出了房間。', err_bad: '無法加入，請重新整理再試一次。', err_picture: '無法讀取這個圖片檔，請改用 JPG 或 PNG。', err_code: '房間代碼是 5 個英文字母或數字。',
    rules: [
      ['目標', '連成一條貫穿整個立方體的直線：4×4×4 要 4 子，5×5×5 要 5 子。任何方向都算，斜線也可以。'],
      ['輪到你時', '分開立方體，選一層，再選一格。棋子下了就不會移動。'],
      ['重力', '開啟時，棋子會掉到所選格子下方最低的空格。'],
      ['接手', '第一顆棋子下好後，後手可以不下棋，直接接手那顆棋子，然後換先手下。'],
      ['平手', '如果每條線上都有雙方的棋子，或立方體下滿了，就沒有人獲勝。'],
      ['訣竅', '同時做出兩個威脅，對手只擋得住一個。'],
    ],
  },
  ja: {
    title: 'Tic Tac Cube', tagline: '立体になった三目並べ。', madeBy: '制作：{maker} with {claude}',
    toLight: 'ライトモードに切り替え', toDark: 'ダークモードに切り替え', language: '言語',
    yourName: '名前', namePlaceholder: '名前', nameRule: '半角英数字のみ、{n}文字まで', randomName: 'ランダムな名前', changePicture: '画像を変更', removePicture: '画像を削除',
    allGames: 'ゲーム一覧', createRoom: 'ルームを作る', roomCode: 'ルームコード', join: '参加', joinRoom: 'ルーム {code} に参加', backTo: 'ルーム {code} に戻る',
    howTo: '遊び方', changeLog: '更新履歴', full: '全画面', fullExit: '全画面を終了', swipeUp: '上にスワイプ', swipeWhy: 'アドレスバーを隠します', rulesShort: 'ルール', settings: '設定', save: '保存', cancel: 'キャンセル', close: '閉じる', profile: 'プロフィール', editProfile: 'プロフィールを編集',
    copyLink: '招待リンクをコピー', clickCopy: 'クリックでコピー', copyCode: 'ルームコードをコピー', codeCopied: 'ルームコードをコピーしました', copied: 'リンクをコピーしました', qrLabel: 'ルーム {code} の招待リンクの QR コード',
    goesFirst: '先攻', random: 'ランダム', host: 'ホスト', offline: 'オフライン', openSeat: '空席', removePlayer: '{name} を外す',
    start: 'ゲーム開始', needPlayers: '友だちを招待するか、ボットを追加してください。', needWait: '友だちを招待すると始められます。', addBot: 'ボットを追加', bot: 'ボット', botLevel: 'ボットの強さ', custom: 'カスタム',
    advanced: '詳細設定', traitsWhat: '各項目の説明', most: '最大', none: 'なし',
    traits: {
      straight: ['直線', '縦、横、上下にまっすぐ並ぶ列に気づく頻度。'],
      diagonal: ['斜め', '斜めの列に気づく頻度。特に、複数の層を通る列。'],
      alert: ['注意力', 'あと1つで完成する列に気づく頻度。'],
      ahead: ['先読み', '何手先まで考えるか。'],
      attack: ['連続攻撃', '連続した攻めを何手まで計画し、見抜けるか。'],
      precise: ['正確さ', '見つけた最善の手をどれだけ守るか。低いほど、少し弱い手も選びます。'],
      swap: ['もらう判断', '最初のコマの良し悪しと、もらうべきかを見極める力。'],
      style: ['スタイル', '攻めと守りのどちらに寄るか。寄り方はボットごとに変わります。'],
    }, waitHost: '{name} がゲームを始めるのを待っています。',
    yourTurn: 'あなたの番です', turnOf: '{name} の番です', swapAsk: 'コマを置くか、', swapDo: '相手のコマをもらう', swapThey: 'あなたのコマを取るかもしれません',
    hintCube: 'キューブを分けて置こう', hintSplit: '層を選んでください', hintCell: 'マスを選んでください', hintDrop: 'マスを選ぶと落下します',
    size: 'キューブの大きさ', gravity: '重力', on: 'オン', off: 'オフ', about: '{goal}つ並べると勝ち。約{m}分。',
    view: '視点', cubeView: 'キューブ', horizontal: '水平', front: '正面', side: '側面', layers: '層', layerName: '{view}の{k}層目', dropsTo: '{k}層目まで落ちます',
    no3d: 'このブラウザでは 3D を表示できないため、各層を平面で表示しています。',
    youWin: 'あなたの勝ち', wins: '{name} の勝ち', draw: '引き分け', drawDead: 'すべての列がふさがれました。', drawFull: 'キューブがいっぱいになりました。', lineAlt: '勝った列、{from} から {to} まで',
    again: 'もう一度遊ぶ', backToRoom: 'ルームに戻る', seeBoard: '盤面を見る', result: '結果', waitAgain: 'ホストが次のゲームを始めるのを待っています。',
    waitRejoin: '{name} の再参加を待っています', waitTitle: 'プレイヤーの再参加を待っています', waitText: '相手が戻ると再開します。ルームに戻るとゲームは終了します。',
    endGame: 'ゲームを終了', endSure: 'このゲームを終了しますか？', endText: '2人ともルームに戻ります。このゲームは元に戻せません。', keepPlaying: '続ける',
    notice_ended: '{name} がゲームを終了しました', notice_swap: '{name} が最初のコマをもらいました', notice_back: '{name} がルームに戻りました',
    leave: '退出', stay: '残る', leaveSure: 'ルームを退出しますか？', leaveText: '10分以内ならホーム画面から戻れます。', leaveLast: 'ほかに誰もいないため、戻るにはルームコードが必要です。',
    connecting: 'ルームに接続しています…', reconnecting: '接続が切れました。再接続しています…', stepServer: 'ゲームサーバーに接続', stepJoin: 'ルームに参加',
    attempt: '{n}回目の試行', slow: 'いつもより時間がかかっています。', whyServer: 'ゲームサーバーに接続できません。接続を確認するか、別のネットワークを試してください。', whyRoom: 'サーバーは応答しましたが、ルームが応答しません。ページを再読み込みしてください。',
    details: '接続の詳細', connInfo: '接続情報', connIntro: '接続中にこのブラウザで起きたことです。参加できない人がいたら、これと相手のレポートを送ってください。',
    copyReport: 'レポートをコピー', sendReport: 'GitHub に送る', reportCopied: 'レポートをコピーしました', reportNote: '名前やネットワークアドレスは含まれません。送信には GitHub アカウントが必要で、レポートは公開されます。',
    debug: 'デバッグモード', debugWhat: 'デバッグモードについて', debugOn: 'デバッグ中', getLog: 'デバッグログ',
    debugInfo: '操作、接続、エラー、各プレイヤーのブラウザを記録します。名前は含みません。ホストが GitHub に保存するまで何も送信されず、保存すると誰でも見られるようになります。',
    logIntro: 'このルームでの操作、接続、エラーがすべて載っています。保存すると公開されます。',
    logAll: 'すべて', logLatest: '最新：{name}', logSave: 'GitHub に保存', logDownload: 'ダウンロード', logUpload: 'GitHub のアップロード画面を開く', logLong: 'ログが長すぎて直接渡せません。ダウンロードしてから、GitHub のアップロード画面にドロップしてください。',
    err_missing: 'このコードのルームは見つかりません。ホストに確認してください。', err_playing: 'このルームはゲーム中です。ホストにルームへ戻ってもらってから参加してください。', err_full: 'このルームにはすでに2人います。',
    err_removed: 'ホストによってルームから外されました。', err_bad: '参加できませんでした。再読み込みしてもう一度お試しください。', err_picture: 'この画像ファイルは読み込めません。JPG か PNG をお試しください。', err_code: 'ルームコードは英数字5文字です。',
    rules: [
      ['目的', 'キューブの端から端まで、まっすぐ1列に並べます。4×4×4 なら4つ、5×5×5 なら5つ。どの向きでもよく、斜めも有効です。'],
      ['自分の番', 'キューブを分けて、層を選び、マスを選びます。置いたコマは動きません。'],
      ['重力', 'オンにすると、コマは選んだマスの下にあるいちばん低い空きマスまで落ちます。'],
      ['コマをもらう', '最初のコマが置かれたら、後攻は自分で置く代わりにそのコマをもらえます。次は先攻の番です。'],
      ['引き分け', 'すべての列に両方のコマが入るか、キューブがいっぱいになると、引き分けです。'],
      ['コツ', '攻めを同時に2つ作りましょう。相手が防げるのは1つだけです。'],
    ],
  },
};

export const LANGUAGES = { en: 'English', 'zh-Hant': '繁體中文', ja: '日本語' };
const KEY = 'tic-tac-cube:lang';
// Which of our languages suits a browser language such as zh-TW or ja-JP.
export const matchLanguage = tag => (/^zh\b/i.test(tag) ? 'zh-Hant' : /^ja\b/i.test(tag) ? 'ja' : /^en\b/i.test(tag) ? 'en' : null);
let current = 'en';
export const language = () => current;
export function setLanguage(tag, keep = true) {
  if (!STRINGS[tag]) return;
  current = tag;
  if (globalThis.document) document.documentElement.lang = tag;
  if (keep) try { localStorage.setItem(KEY, tag); } catch {}
}
let saved;
try { saved = globalThis.localStorage?.getItem(KEY); } catch {}
// The player's own choice first, then the device's languages in order.
setLanguage(STRINGS[saved] ? saved : (globalThis.navigator?.languages ?? []).map(matchLanguage).find(Boolean) ?? 'en', false);

export const t = (key, vars = {}) => {
  const s = STRINGS[current][key] ?? STRINGS.en[key] ?? key;
  return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) : s;
};
