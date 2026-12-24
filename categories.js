// 分类收成更宽的几档，每一档下面保留大量句子。

export const CATS = [
  { id: 'all', name: '全部' },
  { id: '生活日常', name: '生活日常' },
  { id: '出行住宿', name: '出行住宿' },
  { id: '吃饭购物', name: '吃饭购物' },
  { id: '学习校园', name: '学习校园' },
  { id: '工作职场', name: '工作职场' },
  { id: '健康安全', name: '健康安全' },
  { id: '专业行业', name: '专业行业' },
  { id: '兴趣社交', name: '兴趣社交' },
];

export const LEGACY_CAT = {
  起床洗漱: '生活日常', 买菜: '吃饭购物', 做饭: '生活日常', 打扫: '生活日常', 洗衣: '生活日常',
  缴费: '生活日常', 维修: '生活日常', 邻里: '生活日常', 天气: '生活日常', 作息: '生活日常',
  家庭: '生活日常', 宠物: '生活日常', 家长: '生活日常',
  问路: '出行住宿', 打车: '出行住宿', 火车飞机: '出行住宿', 酒店入住: '出行住宿', 旅游: '出行住宿',
  自驾: '出行住宿', 出国: '出行住宿', 通勤: '出行住宿', 交通: '出行住宿', 酒店: '出行住宿',
  司机: '出行住宿', 导游: '出行住宿',
  点餐: '吃饭购物', 咖啡茶饮: '吃饭购物', 超市: '吃饭购物', 购物: '吃饭购物', 砍价结账: '吃饭购物',
  外卖: '吃饭购物', 餐饮: '吃饭购物', 零售: '吃饭购物', 服务员: '吃饭购物', 厨师: '吃饭购物',
  上课: '学习校园', 考试: '学习校园', 作业: '学习校园', 图书馆: '学习校园', 培训: '学习校园',
  语言学习: '学习校园', 游戏: '学习校园', 教育: '学习校园', 学生: '学习校园', 老师: '学习校园',
  开会: '工作职场', 汇报: '工作职场', 协作: '工作职场', 邮件消息: '工作职场', 面试入职: '工作职场',
  请假调休: '工作职场', 客户沟通: '工作职场', 出差: '工作职场', 销售: '工作职场', 客服: '工作职场',
  人力: '工作职场', 外贸: '工作职场', 传媒: '工作职场', 设计: '工作职场', 政务: '工作职场',
  老板: '工作职场', 前台: '工作职场', 会计: '工作职场', 客户: '工作职场', 技术经理: '工作职场',
  看病: '健康安全', 药店: '健康安全', 健身: '健康安全', 紧急求助: '健康安全', 安全提醒: '健康安全',
  医疗: '健康安全', 医生: '健康安全', 护士: '健康安全', 病人: '健康安全', 警察: '健康安全', 安保: '健康安全',
  建筑: '专业行业', 技术: '专业行业', 金融: '专业行业', 法律: '专业行业', 制造: '专业行业',
  物流: '专业行业', 农业: '专业行业', 能源: '专业行业', 环保: '专业行业', 科研: '专业行业',
  房产: '专业行业', 汽车: '专业行业', 美容: '专业行业', 程序员: '专业行业', 设计师: '专业行业',
  律师: '专业行业', 快递员: '专业行业', 建筑工人: '专业行业',
  认识介绍: '兴趣社交', 邀约: '兴趣社交', 恋爱: '兴趣社交', 朋友相处: '兴趣社交', 拜访做客: '兴趣社交',
  节日: '兴趣社交', 请求帮助: '兴趣社交', 电影演出: '兴趣社交', 运动比赛: '兴趣社交', 音乐: '兴趣社交',
  摄影: '兴趣社交', 手工园艺: '兴趣社交', 体育: '兴趣社交', 艺术: '兴趣社交', 公益: '兴趣社交', 教练: '兴趣社交',
};

export function catName(id) {
  const item = CATS.find(function (cat) { return cat.id === id; });
  return item ? item.name : '全部';
}

export function normalizeCat(dim, tag) {
  if (!tag || tag === '全部' || dim === 'all') return '';
  if (CATS.some(function (cat) { return cat.id === tag && cat.id !== 'all'; })) return tag;
  return LEGACY_CAT[tag] || '';
}

export const LEVELS = [
  { id: 1, name: '初级' },
  { id: 2, name: '中级' },
  { id: 3, name: '高级' },
  { id: 4, name: '特高级' },
];

export function levelName(level) {
  const item = LEVELS.find(function (entry) { return entry.id === level; });
  return item ? item.name : '初级';
}

export function normalizeLevel(level) {
  const n = Number(level);
  return n === 2 || n === 3 || n === 4 ? n : 1;
}

export function filterKey(cat, level) {
  const lv = normalizeLevel(level);
  if (!cat || cat === 'all') return lv + ':all';
  return lv + ':cat:' + cat;
}

export function sentenceMatches(item, cat) {
  if (!cat || cat === 'all') return true;
  return item.cat === cat;
}

export function migrateCursorKey(key) {
  const raw = /^[1-4]:/.test(key) ? key : '1:' + key;
  const legacy = raw.match(/^([1-4]):(?:industry|scene|role):(.+)$/);
  if (legacy && LEGACY_CAT[legacy[2]]) return legacy[1] + ':cat:' + LEGACY_CAT[legacy[2]];
  return raw;
}
