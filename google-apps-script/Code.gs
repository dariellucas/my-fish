/**
 * My Fish - Jobs API (bound to spreadsheet "My Fish Jobs")
 *
 * Deploy: Deploy > New deployment > Web app
 *   Execute as: Me
 *   Who has access: Anyone
 * Then copy the Web App URL into js/jobs-remote.js (APPS_SCRIPT_URL).
 */

var SHEET_NAME = 'Jobs';

var HEADERS = [
  'id', 'type', 'reward', 'title', 'story', 'prompt', 'mode',
  'choice1', 'choice2', 'choice3', 'choice4', 'answer', 'answers'
];

/**
 * GET → JSON { ok, jobs: [...] }
 * CORS enabled for browser game.
 */
function doGet(e) {
  try {
    var jobs = readJobsFromSheet_();
    return jsonResponse_({ ok: true, updatedAt: new Date().toISOString(), jobs: jobs });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message || err) }, 500);
  }
}

/** Menu in Sheets UI */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('My Fish')
      .addItem('Seed dữ liệu mẫu (nếu trống)', 'seedSampleJobs')
      .addItem('Đảm bảo header + tab Jobs', 'ensureSheetSetup')
      .addToUi();
  } catch (e) { /* no UI in editor/web */ }
}

function safeAlert_(msg) {
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {
    Logger.log(msg);
  }
}

function ensureSheetSetup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  var first = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  var empty = first.every(function (c) { return c === '' || c == null; });
  if (empty) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#1aa6c4')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, HEADERS.length);
  }
  // Rename default sheet if still named Trang tính1 / Sheet1 and unused
  var legacy = ss.getSheetByName('Trang tính1') || ss.getSheetByName('Sheet1');
  if (legacy && legacy.getName() !== SHEET_NAME && legacy.getLastRow() <= 1) {
    try { ss.deleteSheet(legacy); } catch (e) { /* keep if only sheet */ }
  }
  safeAlert_('Tab "' + SHEET_NAME + '" đã sẵn sàng.');
}

/**
 * Seed sample grade-2 jobs if sheet has only header / empty.
 * Safe to re-run: skips if data rows already exist.
 */
function seedSampleJobs() {
  ensureSheetSetup();
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (sheet.getLastRow() > 1) {
    safeAlert_('Đã có dữ liệu (' + (sheet.getLastRow() - 1) + ' câu). Không ghi đè.');
    return;
  }
  var rows = sampleJobs_().map(jobToRow_);
  sheet.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
  safeAlert_('Đã thêm ' + rows.length + ' câu mẫu.');
}

function readJobsFromSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Không tìm thấy tab "' + SHEET_NAME + '"');

  var values = sheet.getDataRange().getValues();
  if (!values.length) return [];

  var headers = values[0].map(function (h) { return String(h).trim().toLowerCase(); });
  var jobs = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (!row[0]) continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c];
    }
    var job = normalizeJob_(obj);
    if (job) jobs.push(job);
  }
  return jobs;
}

function normalizeJob_(obj) {
  var id = String(obj.id || '').trim();
  if (!id) return null;
  var type = String(obj.type || 'quiz').trim().toLowerCase();
  var mode = String(obj.mode || 'choice').trim().toLowerCase();
  var reward = Number(obj.reward);
  if (!reward) {
    reward = type === 'translate' ? 20 : type === 'quiz' ? 18 : 15;
  }
  var choices = [obj.choice1, obj.choice2, obj.choice3, obj.choice4]
    .map(function (x) { return String(x == null ? '' : x).trim(); })
    .filter(Boolean);
  var answer = String(obj.answer || '').trim();
  var answers = String(obj.answers || '')
    .split('|')
    .map(function (s) { return s.trim(); })
    .filter(Boolean);
  if (!answers.length && answer) answers = [answer];

  var job = {
    id: id,
    type: type,
    reward: reward,
    title: String(obj.title || id).trim(),
    story: String(obj.story || '').trim(),
    prompt: String(obj.prompt || '').trim(),
    mode: mode === 'type' ? 'type' : 'choice',
    answer: answer || answers[0] || '',
  };
  if (job.mode === 'choice') job.choices = choices.length ? choices : answers;
  if (answers.length > 1) job.answers = answers;
  return job;
}

function jobToRow_(j) {
  var ch = j.choices || [];
  return [
    j.id, j.type, j.reward, j.title, j.story, j.prompt, j.mode,
    ch[0] || '', ch[1] || '', ch[2] || '', ch[3] || '',
    j.answer, (j.answers || [j.answer]).join('|')
  ];
}

function jsonResponse_(payload, status) {
  var out = ContentService.createTextOutput(JSON.stringify(payload));
  out.setMimeType(ContentService.MimeType.JSON);
  // Apps Script Web App: CORS is allowed for simple GET from browsers when deployed as Anyone
  return out;
}

function sampleJobs_() {
  return [
  {
    "id": "math-1",
    "type": "math",
    "reward": 15,
    "title": "Phóng tên lửa lên Mặt Trăng",
    "story": "Các nhà khoa học vũ trụ cần tính nhanh trước khi đếm ngược!",
    "prompt": "12 + 7 = ?",
    "mode": "choice",
    "choices": [
      "17",
      "18",
      "19",
      "16"
    ],
    "answer": "19",
    "answers": [
      "19"
    ]
  },
  {
    "id": "math-2",
    "type": "math",
    "reward": 15,
    "title": "Đếm nhiên liệu tên lửa",
    "story": "Kho chứa còn thiếu một phép tính nhỏ.",
    "prompt": "25 - 8 = ?",
    "mode": "choice",
    "choices": [
      "16",
      "17",
      "18",
      "15"
    ],
    "answer": "17",
    "answers": [
      "17"
    ]
  },
  {
    "id": "math-3",
    "type": "math",
    "reward": 15,
    "title": "Số ghế trên tàu vũ trụ",
    "story": "Phi hành đoàn cần biết còn bao nhiêu chỗ trống.",
    "prompt": "9 + 14 = ?",
    "mode": "type",
    "choices": [],
    "answer": "23",
    "answers": [
      "23"
    ]
  },
  {
    "id": "math-4",
    "type": "math",
    "reward": 15,
    "title": "Tính sao trên bản đồ",
    "story": "Kính thiên văn bị mờ - giúp đếm giúp nhé!",
    "prompt": "30 - 12 = ?",
    "mode": "choice",
    "choices": [
      "16",
      "18",
      "20",
      "22"
    ],
    "answer": "18",
    "answers": [
      "18"
    ]
  },
  {
    "id": "math-5",
    "type": "math",
    "reward": 15,
    "title": "Nạp pin robot",
    "story": "Robot cần đúng số pin để khởi động.",
    "prompt": "6 + 6 + 6 = ?",
    "mode": "choice",
    "choices": [
      "16",
      "18",
      "20",
      "12"
    ],
    "answer": "18",
    "answers": [
      "18"
    ]
  },
  {
    "id": "math-6",
    "type": "math",
    "reward": 15,
    "title": "Đếm bọt khí trong bể",
    "story": "Trạm nghiên cứu cá... trên không gian!",
    "prompt": "40 - 15 = ?",
    "mode": "type",
    "choices": [],
    "answer": "25",
    "answers": [
      "25"
    ]
  },
  {
    "id": "math-7",
    "type": "math",
    "reward": 15,
    "title": "Tọa độ hành tinh",
    "story": "Nhập đúng tổng để khóa tọa độ.",
    "prompt": "18 + 9 = ?",
    "mode": "choice",
    "choices": [
      "26",
      "27",
      "28",
      "29"
    ],
    "answer": "27",
    "answers": [
      "27"
    ]
  },
  {
    "id": "math-8",
    "type": "math",
    "reward": 15,
    "title": "Chia kẹo cho phi hành gia",
    "story": "Mỗi người một ít - còn lại bao nhiêu?",
    "prompt": "50 - 23 = ?",
    "mode": "type",
    "choices": [],
    "answer": "27",
    "answers": [
      "27"
    ]
  },
  {
    "id": "math-9",
    "type": "math",
    "reward": 15,
    "title": "Tốc độ tàu nhỏ",
    "story": "Cộng hai số tốc độ để kiểm tra an toàn.",
    "prompt": "11 + 22 = ?",
    "mode": "choice",
    "choices": [
      "32",
      "33",
      "34",
      "31"
    ],
    "answer": "33",
    "answers": [
      "33"
    ]
  },
  {
    "id": "math-10",
    "type": "math",
    "reward": 15,
    "title": "Ngày phóng tên lửa",
    "story": "Hôm nay là ngày... bao nhiêu?",
    "prompt": "100 - 45 = ?",
    "mode": "choice",
    "choices": [
      "55",
      "65",
      "45",
      "54"
    ],
    "answer": "55",
    "answers": [
      "55"
    ]
  },
  {
    "id": "tr-1",
    "type": "translate",
    "reward": 20,
    "title": "Người ngoài hành tinh cần từ điển",
    "story": "Alien muốn nói chuyện với Trái Đất. Dịch giúp từ này!",
    "prompt": "Dịch sang tiếng Anh: cá",
    "mode": "choice",
    "choices": [
      "cat",
      "fish",
      "bird",
      "dog"
    ],
    "answer": "fish",
    "answers": [
      "fish"
    ]
  },
  {
    "id": "tr-2",
    "type": "translate",
    "reward": 20,
    "title": "Radio vũ trụ bị nhiễu",
    "story": "Cần đúng từ tiếng Anh để mở kênh.",
    "prompt": "Dịch sang tiếng Anh: nước",
    "mode": "type",
    "choices": [],
    "answer": "water",
    "answers": [
      "water"
    ]
  },
  {
    "id": "tr-3",
    "type": "translate",
    "reward": 20,
    "title": "Thiệp chào từ Sao Hỏa",
    "story": "Viết giúp một từ màu sắc.",
    "prompt": "Dịch sang tiếng Anh: đỏ",
    "mode": "choice",
    "choices": [
      "blue",
      "green",
      "red",
      "yellow"
    ],
    "answer": "red",
    "answers": [
      "red"
    ]
  },
  {
    "id": "tr-4",
    "type": "translate",
    "reward": 20,
    "title": "Dạy robot nói chuyện",
    "story": "Robot đang học tiếng Anh cơ bản.",
    "prompt": "Dịch sang tiếng Anh: xin chào",
    "mode": "type",
    "choices": [],
    "answer": "hello",
    "answers": [
      "hello",
      "hi"
    ]
  },
  {
    "id": "tr-5",
    "type": "translate",
    "reward": 20,
    "title": "Menu nhà hàng vũ trụ",
    "story": "Thêm món vào thực đơn tiếng Anh.",
    "prompt": "Dịch sang tiếng Anh: táo",
    "mode": "choice",
    "choices": [
      "apple",
      "orange",
      "banana",
      "grape"
    ],
    "answer": "apple",
    "answers": [
      "apple"
    ]
  },
  {
    "id": "tr-6",
    "type": "translate",
    "reward": 20,
    "title": "Bản đồ đại dương",
    "story": "Ghi chú tiếng Anh trên bản đồ.",
    "prompt": "Dịch sang tiếng Anh: biển",
    "mode": "type",
    "choices": [],
    "answer": "sea",
    "answers": [
      "sea",
      "ocean"
    ]
  },
  {
    "id": "tr-7",
    "type": "translate",
    "reward": 20,
    "title": "Thư cảm ơn alien",
    "story": "Họ muốn hiểu câu này.",
    "prompt": "Dịch sang tiếng Anh: cảm ơn",
    "mode": "choice",
    "choices": [
      "sorry",
      "please",
      "thanks",
      "bye"
    ],
    "answer": "thanks",
    "answers": [
      "thanks"
    ]
  },
  {
    "id": "tr-8",
    "type": "translate",
    "reward": 20,
    "title": "Bảng tên thú cưng",
    "story": "Dịch tên loài vật nhỏ.",
    "prompt": "Dịch sang tiếng Anh: mèo",
    "mode": "type",
    "choices": [],
    "answer": "cat",
    "answers": [
      "cat"
    ]
  },
  {
    "id": "tr-9",
    "type": "translate",
    "reward": 20,
    "title": "Bài hát Trái Đất",
    "story": "Một câu ngắn để hát cùng alien.",
    "prompt": "Dịch sang tiếng Anh: tôi yêu bạn",
    "mode": "type",
    "choices": [],
    "answer": "i love you",
    "answers": [
      "i love you",
      "i love u"
    ]
  },
  {
    "id": "tr-10",
    "type": "translate",
    "reward": 20,
    "title": "Đèn tín hiệu màu",
    "story": "Chọn đúng màu tiếng Anh.",
    "prompt": "Dịch sang tiếng Anh: xanh dương",
    "mode": "choice",
    "choices": [
      "green",
      "blue",
      "purple",
      "black"
    ],
    "answer": "blue",
    "answers": [
      "blue"
    ]
  },
  {
    "id": "quiz-1",
    "type": "quiz",
    "reward": 18,
    "title": "Câu đố của thủy thần",
    "story": "Thủy thần muốn kiểm tra sự thông minh của bạn!",
    "prompt": "Con gì kêu gáy sáng sớm?",
    "mode": "choice",
    "choices": [
      "Mèo",
      "Gà trống",
      "Cá",
      "Vịt"
    ],
    "answer": "Gà trống",
    "answers": [
      "Gà trống"
    ]
  },
  {
    "id": "quiz-2",
    "type": "quiz",
    "reward": 18,
    "title": "Đoán từ: dưới nước",
    "story": "Gợi ý: bơi, có vây, sống trong bể.",
    "prompt": "Đó là con gì? (gõ tiếng Việt)",
    "mode": "type",
    "choices": [],
    "answer": "cá",
    "answers": [
      "cá",
      "ca"
    ]
  },
  {
    "id": "quiz-3",
    "type": "quiz",
    "reward": 18,
    "title": "Câu đố nhà khoa học",
    "story": "Họ cười toe toét khi có đáp án đúng.",
    "prompt": "Cái gì càng lấy càng lớn? (gợi ý: lỗ)",
    "mode": "choice",
    "choices": [
      "Cái túi",
      "Cái lỗ",
      "Cái hộp",
      "Cái bàn"
    ],
    "answer": "Cái lỗ",
    "answers": [
      "Cái lỗ"
    ]
  },
  {
    "id": "quiz-4",
    "type": "quiz",
    "reward": 18,
    "title": "Đoán từ: bầu trời",
    "story": "Ban đêm lấp lánh...",
    "prompt": "Đó là gì? (gõ: ngôi sao / sao)",
    "mode": "type",
    "choices": [],
    "answer": "sao",
    "answers": [
      "sao",
      "ngôi sao",
      "ngoi sao"
    ]
  },
  {
    "id": "quiz-5",
    "type": "quiz",
    "reward": 18,
    "title": "Đố vui lớp 2",
    "story": "Một câu đố vui để khởi động đầu óc.",
    "prompt": "Con gì mang chữ cái đi khắp nơi?",
    "mode": "choice",
    "choices": [
      "Con kiến",
      "Con ong",
      "Con voi",
      "Con ngựa"
    ],
    "answer": "Con ong",
    "answers": [
      "Con ong"
    ]
  },
  {
    "id": "quiz-6",
    "type": "quiz",
    "reward": 18,
    "title": "Đoán từ: uống mỗi ngày",
    "story": "Trong suốt, không màu, rất cần cho cá và người.",
    "prompt": "Đó là gì?",
    "mode": "type",
    "choices": [],
    "answer": "nước",
    "answers": [
      "nước",
      "nuoc"
    ]
  },
  {
    "id": "quiz-7",
    "type": "quiz",
    "reward": 18,
    "title": "Câu đố quả bóng",
    "story": "Giống trò chơi với cá của bạn!",
    "prompt": "Quả gì không ăn được nhưng hay chơi?",
    "mode": "choice",
    "choices": [
      "Quả bóng",
      "Quả táo",
      "Quả cam",
      "Quả lê"
    ],
    "answer": "Quả bóng",
    "answers": [
      "Quả bóng"
    ]
  },
  {
    "id": "quiz-8",
    "type": "quiz",
    "reward": 18,
    "title": "Đoán từ: mùa nóng",
    "story": "Trời nắng, thích kem và biển.",
    "prompt": "Đó là mùa gì?",
    "mode": "type",
    "choices": [],
    "answer": "hè",
    "answers": [
      "hè",
      "mùa hè",
      "he",
      "mua he"
    ]
  },
  {
    "id": "quiz-9",
    "type": "quiz",
    "reward": 18,
    "title": "Đố vui số đếm",
    "story": "Alien cũng thích đếm!",
    "prompt": "Số nào lớn hơn: 19 hay 91?",
    "mode": "choice",
    "choices": [
      "19",
      "91",
      "Bằng nhau",
      "Không biết"
    ],
    "answer": "91",
    "answers": [
      "91"
    ]
  },
  {
    "id": "quiz-10",
    "type": "quiz",
    "reward": 18,
    "title": "Đoán từ: bạn tốt của cá",
    "story": "Người cho cá ăn và chơi bóng cùng cá.",
    "prompt": "Đó là ai? (gợi ý: bạn)",
    "mode": "type",
    "choices": [],
    "answer": "bạn",
    "answers": [
      "bạn",
      "ban",
      "người bạn",
      "ban be",
      "bạn bè"
    ]
  }
];
}
