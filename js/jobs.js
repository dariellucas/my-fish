import { JOB_REWARDS } from "./config.js";

/**
 * Freelancer job pool (grade-2 friendly).
 * mode: "choice" | "type"
 */
export const JOBS = [
  // —— Toán ——
  {
    id: "math-1",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Phóng tên lửa lên Mặt Trăng",
    story: "Các nhà khoa học vũ trụ cần tính nhanh trước khi đếm ngược!",
    prompt: "12 + 7 = ?",
    mode: "choice",
    choices: ["17", "18", "19", "16"],
    answer: "19",
  },
  {
    id: "math-2",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Đếm nhiên liệu tên lửa",
    story: "Kho chứa còn thiếu một phép tính nhỏ.",
    prompt: "25 - 8 = ?",
    mode: "choice",
    choices: ["16", "17", "18", "15"],
    answer: "17",
  },
  {
    id: "math-3",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Số ghế trên tàu vũ trụ",
    story: "Phi hành đoàn cần biết còn bao nhiêu chỗ trống.",
    prompt: "9 + 14 = ?",
    mode: "type",
    answer: "23",
    answers: ["23"],
  },
  {
    id: "math-4",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Tính sao trên bản đồ",
    story: "Kính thiên văn bị mờ — giúp đếm giúp nhé!",
    prompt: "30 - 12 = ?",
    mode: "choice",
    choices: ["16", "18", "20", "22"],
    answer: "18",
  },
  {
    id: "math-5",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Nạp pin robot",
    story: "Robot cần đúng số pin để khởi động.",
    prompt: "6 + 6 + 6 = ?",
    mode: "choice",
    choices: ["16", "18", "20", "12"],
    answer: "18",
  },
  {
    id: "math-6",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Đếm bọt khí trong bể",
    story: "Trạm nghiên cứu cá… trên không gian!",
    prompt: "40 - 15 = ?",
    mode: "type",
    answer: "25",
  },
  {
    id: "math-7",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Tọa độ hành tinh",
    story: "Nhập đúng tổng để khóa tọa độ.",
    prompt: "18 + 9 = ?",
    mode: "choice",
    choices: ["26", "27", "28", "29"],
    answer: "27",
  },
  {
    id: "math-8",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Chia kẹo cho phi hành gia",
    story: "Mỗi người một ít — còn lại bao nhiêu?",
    prompt: "50 - 23 = ?",
    mode: "type",
    answer: "27",
  },
  {
    id: "math-9",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Tốc độ tàu nhỏ",
    story: "Cộng hai số tốc độ để kiểm tra an toàn.",
    prompt: "11 + 22 = ?",
    mode: "choice",
    choices: ["32", "33", "34", "31"],
    answer: "33",
  },
  {
    id: "math-10",
    type: "math",
    reward: JOB_REWARDS.math,
    title: "Ngày phóng tên lửa",
    story: "Hôm nay là ngày… bao nhiêu?",
    prompt: "100 - 45 = ?",
    mode: "choice",
    choices: ["55", "65", "45", "54"],
    answer: "55",
  },

  // —— Dịch Việt → Anh ——
  {
    id: "tr-1",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Người ngoài hành tinh cần từ điển",
    story: "Alien muốn nói chuyện với Trái Đất. Dịch giúp từ này!",
    prompt: "Dịch sang tiếng Anh: cá",
    mode: "choice",
    choices: ["cat", "fish", "bird", "dog"],
    answer: "fish",
  },
  {
    id: "tr-2",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Radio vũ trụ bị nhiễu",
    story: "Cần đúng từ tiếng Anh để mở kênh.",
    prompt: "Dịch sang tiếng Anh: nước",
    mode: "type",
    answer: "water",
  },
  {
    id: "tr-3",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Thiệp chào từ Sao Hỏa",
    story: "Viết giúp một từ màu sắc.",
    prompt: "Dịch sang tiếng Anh: đỏ",
    mode: "choice",
    choices: ["blue", "green", "red", "yellow"],
    answer: "red",
  },
  {
    id: "tr-4",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Dạy robot nói chuyện",
    story: "Robot đang học tiếng Anh cơ bản.",
    prompt: "Dịch sang tiếng Anh: xin chào",
    mode: "type",
    answer: "hello",
    answers: ["hello", "hi"],
  },
  {
    id: "tr-5",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Menu nhà hàng vũ trụ",
    story: "Thêm món vào thực đơn tiếng Anh.",
    prompt: "Dịch sang tiếng Anh: táo",
    mode: "choice",
    choices: ["apple", "orange", "banana", "grape"],
    answer: "apple",
  },
  {
    id: "tr-6",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Bản đồ đại dương",
    story: "Ghi chú tiếng Anh trên bản đồ.",
    prompt: "Dịch sang tiếng Anh: biển",
    mode: "type",
    answer: "sea",
    answers: ["sea", "ocean"],
  },
  {
    id: "tr-7",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Thư cảm ơn alien",
    story: "Họ muốn hiểu câu này.",
    prompt: "Dịch sang tiếng Anh: cảm ơn",
    mode: "choice",
    choices: ["sorry", "please", "thanks", "bye"],
    answer: "thanks",
  },
  {
    id: "tr-8",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Bảng tên thú cưng",
    story: "Dịch tên loài vật nhỏ.",
    prompt: "Dịch sang tiếng Anh: mèo",
    mode: "type",
    answer: "cat",
  },
  {
    id: "tr-9",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Bài hát Trái Đất",
    story: "Một câu ngắn để hát cùng alien.",
    prompt: "Dịch sang tiếng Anh: tôi yêu bạn",
    mode: "type",
    answer: "i love you",
    answers: ["i love you", "i love u"],
  },
  {
    id: "tr-10",
    type: "translate",
    reward: JOB_REWARDS.translate,
    title: "Đèn tín hiệu màu",
    story: "Chọn đúng màu tiếng Anh.",
    prompt: "Dịch sang tiếng Anh: xanh dương",
    mode: "choice",
    choices: ["green", "blue", "purple", "black"],
    answer: "blue",
  },

  // —— Đố vui / đoán từ ——
  {
    id: "quiz-1",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Câu đố của thủy thần",
    story: "Thủy thần muốn kiểm tra sự thông minh của bạn!",
    prompt: "Con gì kêu gáy sáng sớm?",
    mode: "choice",
    choices: ["Mèo", "Gà trống", "Cá", "Vịt"],
    answer: "Gà trống",
  },
  {
    id: "quiz-2",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Đoán từ: dưới nước",
    story: "Gợi ý: bơi, có vây, sống trong bể.",
    prompt: "Đó là con gì? (gõ tiếng Việt)",
    mode: "type",
    answer: "cá",
    answers: ["cá", "ca"],
  },
  {
    id: "quiz-3",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Câu đố nhà khoa học",
    story: "Họ cười toe toét khi có đáp án đúng.",
    prompt: "Cái gì càng lấy càng lớn? (gợi ý: lỗ)",
    mode: "choice",
    choices: ["Cái túi", "Cái lỗ", "Cái hộp", "Cái bàn"],
    answer: "Cái lỗ",
  },
  {
    id: "quiz-4",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Đoán từ: bầu trời",
    story: "Ban đêm lấp lánh…",
    prompt: "Đó là gì? (gõ: ngôi sao / sao)",
    mode: "type",
    answer: "sao",
    answers: ["sao", "ngôi sao", "ngoi sao"],
  },
  {
    id: "quiz-5",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Đố vui lớp 2",
    story: "Một câu đố vui để khởi động đầu óc.",
    prompt: "Con gì mang chữ cái đi khắp nơi?",
    mode: "choice",
    choices: ["Con kiến", "Con ong", "Con voi", "Con ngựa"],
    answer: "Con ong",
  },
  {
    id: "quiz-6",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Đoán từ: uống mỗi ngày",
    story: "Trong suốt, không màu, rất cần cho cá và người.",
    prompt: "Đó là gì?",
    mode: "type",
    answer: "nước",
    answers: ["nước", "nuoc"],
  },
  {
    id: "quiz-7",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Câu đố quả bóng",
    story: "Giống trò chơi với cá của bạn!",
    prompt: "Quả gì không ăn được nhưng hay chơi?",
    mode: "choice",
    choices: ["Quả bóng", "Quả táo", "Quả cam", "Quả lê"],
    answer: "Quả bóng",
  },
  {
    id: "quiz-8",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Đoán từ: mùa nóng",
    story: "Trời nắng, thích kem và biển.",
    prompt: "Đó là mùa gì?",
    mode: "type",
    answer: "hè",
    answers: ["hè", "mùa hè", "he", "mua he"],
  },
  {
    id: "quiz-9",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Đố vui số đếm",
    story: "Alien cũng thích đếm!",
    prompt: "Số nào lớn hơn: 19 hay 91?",
    mode: "choice",
    choices: ["19", "91", "Bằng nhau", "Không biết"],
    answer: "91",
  },
  {
    id: "quiz-10",
    type: "quiz",
    reward: JOB_REWARDS.quiz,
    title: "Đoán từ: bạn tốt của cá",
    story: "Người cho cá ăn và chơi bóng cùng cá.",
    prompt: "Đó là ai? (gợi ý: bạn)",
    mode: "type",
    answer: "bạn",
    answers: ["bạn", "ban", "người bạn", "ban be", "bạn bè"],
  },
];

export const TYPE_LABELS = {
  math: "Toán",
  translate: "Dịch Việt→Anh",
  quiz: "Đố vui",
};

/** Normalize typed answers for comparison */
export function normalizeAnswer(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function checkJobAnswer(job, userInput) {
  const normalized = normalizeAnswer(userInput);
  if (job.mode === "choice") {
    return normalizeAnswer(job.answer) === normalized;
  }
  const accepted = (job.answers || [job.answer]).map(normalizeAnswer);
  return accepted.includes(normalized);
}

/** Active pool — may be replaced by remote Sheet data via setJobPool. */
let activePool = JOBS;

export function setJobPool(jobs) {
  if (Array.isArray(jobs) && jobs.length) activePool = jobs;
}

/** Jobs not yet completed. Empty array means caller should reset cycle. */
export function getAvailableJobs(completedIds = []) {
  const done = new Set(completedIds);
  return activePool.filter((j) => !done.has(j.id));
}

const SEA_WORDS = /cá(?!\p{L})|biển|bể|sóng|thủy|đại dương|san hô|rong|nước(?!\p{L})/iu;

/** Câu về cá / biển lên trước, rồi đố vui, rồi các bài còn lại. */
export function sortJobsForKids(jobs) {
  const rank = (job) => {
    const text = `${job.title || ""} ${job.story || ""} ${job.prompt || ""}`;
    const sea = SEA_WORDS.test(text);
    if (job.type === "quiz" && sea) return 0;
    if (sea) return 1;
    if (job.type === "quiz") return 2;
    return 3;
  };
  return jobs
    .map((job, index) => ({ job, index }))
    .sort((a, b) => rank(a.job) - rank(b.job) || a.index - b.index)
    .map((row) => row.job);
}

export function allJobs() {
  return activePool;
}