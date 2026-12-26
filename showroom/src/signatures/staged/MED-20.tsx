import { useId, useReducer, useRef, type Dispatch, type KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronRight, FileCheck2, Lock, ShieldAlert, ShieldCheck, Undo2 } from 'lucide-react'
import { Badge, type Tone } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import { Select } from '../../components/ui/form'
import { cn } from '../../lib/cn'

// 人物、病历与检查结果全部虚构，仅用于界面演示。

type Urgency = '紧急' | '优先' | '常规'
type Queue = '候诊' | '随访'
type Status = Queue | '已签署'
export type SectionId = 'S' | 'O' | 'A' | 'P'

/** [本次, 上次] */
type Reading = [number, number]
interface Vitals { hr: Reading; sys: Reading; dia: Reading; spo2: Reading; temp: Reading }
interface Risk { id: string; kind: '过敏' | '相互作用'; title: string; detail: string }
/** risk：开立前必须先确认的风险 */
interface Order { id: string; kind: '药品' | '检查' | '宣教'; text: string; risk?: string }
interface Visit { date: string; type: string; complaint: string; exam: string; plan: string }
export interface Patient {
  id: string; name: string; sex: '男' | '女'; age: number; no: string
  urgency: Urgency; queue: Queue; wait: string; reason: string; allergy: string
  vitals: Vitals
  soap: Record<SectionId, [label: string, text: string][]>
  risks: Risk[]; orders: Order[]
  /** 建议复诊日，对应 DAYS 的 id */
  due: string
  /** 由近到远，第一条是本次就诊 */
  visits: Visit[]
}

export const PATIENTS: Patient[] = [
  {
    id: 'zhou', name: '周以宁', sex: '女', age: 34, no: '1221-008', urgency: '紧急', queue: '候诊', wait: '等候 6 分钟',
    reason: '发热咳嗽 4 天，今晨气促', allergy: '青霉素',
    vitals: { hr: [108, 92], sys: [118, 122], dia: [74, 76], spo2: [93, 97], temp: [38.6, 38.1] },
    soap: {
      S: [['主诉', '发热、咳嗽 4 天，今晨起上一层楼即感气促。'], ['现病史', '12 月 17 日起发热，最高 38.9 ℃。19 日起咳黄痰，量中等。无咯血，无胸痛。'], ['既往史', '体健，无哮喘史，不吸烟。'], ['在用药物', '对乙酰氨基酚，发热时服；铝碳酸镁，每日三次。']],
      O: [['查体', '神志清，呼吸 24 次/分。右下肺可闻及湿啰音，未闻及哮鸣音。'], ['血常规', '白细胞 13.2 ×10⁹/L，中性粒细胞 84%。'], ['C 反应蛋白', '76 mg/L，两天前为 21 mg/L。'], ['胸片', '右下肺斑片状浸润影，未见胸腔积液。']],
      A: [['诊断', '社区获得性肺炎，右下肺。'], ['严重程度', 'CURB-65 评 0 分，但血氧 93%，需当日复测后再决定是否离院。'], ['鉴别', '症状与影像不支持肺栓塞，若血氧继续下降需重新评估。']],
      P: [['治疗', '避开青霉素类，口服左氧氟沙星 7 天。'], ['监测', '留观 2 小时，复测血氧。低于 92% 转急诊。'], ['随访', '3 天后复诊，看体温与血氧变化。']]
    },
    risks: [
      { id: 'pen', kind: '过敏', title: '青霉素过敏', detail: '2019 年口服阿莫西林后全身皮疹。本次处方已避开青霉素类，改用左氧氟沙星。' },
      { id: 'mg', kind: '相互作用', title: '左氧氟沙星与铝碳酸镁', detail: '同服会明显减少抗菌药吸收。两种药至少间隔 2 小时，或停用铝碳酸镁一周。' }
    ],
    orders: [
      { id: 'levo', kind: '药品', text: '左氧氟沙星片 0.5 g，每日一次，连用 7 天', risk: 'pen' },
      { id: 'antacid', kind: '药品', text: '铝碳酸镁停用 7 天', risk: 'mg' },
      { id: 'spo2', kind: '检查', text: '留观 2 小时后复测血氧' },
      { id: 'warn', kind: '宣教', text: '告知气促加重、意识模糊时立即急诊' }
    ],
    due: 'd3',
    visits: [
      { date: '12-21', type: '本次', complaint: '发热 4 天，咳黄痰，今晨气促', exam: '血氧 93%，C 反应蛋白 76，右下肺浸润影', plan: '左氧氟沙星 7 天，留观复测血氧' },
      { date: '12-19', type: '复诊', complaint: '发热 2 天，咳嗽加重，开始有黄痰', exam: '血氧 97%，C 反应蛋白 21，双肺呼吸音粗', plan: '继续退热，两天不退即拍胸片' },
      { date: '12-17', type: '初诊', complaint: '发热半天，干咳，无痰', exam: '血氧 98%，流感抗原阴性', plan: '对乙酰氨基酚，多饮水，居家观察' }
    ]
  },
  {
    id: 'lu', name: '陆闻笙', sex: '男', age: 67, no: '1221-011', urgency: '优先', queue: '候诊', wait: '等候 14 分钟',
    reason: '心悸 2 天，走路时头晕', allergy: '无已知过敏',
    vitals: { hr: [118, 82], sys: [136, 132], dia: [84, 80], spo2: [96, 97], temp: [36.5, 36.4] },
    soap: {
      S: [['主诉', '心悸 2 天，快走时头晕，休息后缓解。'], ['现病史', '无晕厥，无胸痛。近两天刷牙时牙龈少量出血。'], ['既往史', '持续性心房颤动 6 年，高血压 11 年。'], ['在用药物', '华法林 3 mg，每晚一次；上周外院加用克拉霉素治疗鼻窦炎。']],
      O: [['查体', '心律绝对不齐，心室率约 118 次/分。双下肢无水肿。'], ['心电图', '心房颤动伴快速心室率，未见急性缺血改变。'], ['凝血', 'INR 3.6，目标范围 2.0 至 3.0。'], ['血钾', '4.1 mmol/L。']],
      A: [['诊断', '持续性心房颤动，心室率控制不佳。'], ['抗凝', 'INR 超出目标，与合用克拉霉素时间吻合。'], ['出血风险', '仅牙龈少量出血，暂无需逆转抗凝。']],
      P: [['治疗', '停克拉霉素，华法林暂停一次后按原量恢复。加用美托洛尔控制心室率。'], ['监测', '3 天后复查 INR 与心电图。'], ['随访', '3 天后复诊。']]
    },
    risks: [{ id: 'inr', kind: '相互作用', title: '华法林与克拉霉素', detail: '克拉霉素会增强华法林作用，今日 INR 已到 3.6。停用克拉霉素，3 天内复查。' }],
    orders: [
      { id: 'clari', kind: '药品', text: '停用克拉霉素', risk: 'inr' },
      { id: 'warf', kind: '药品', text: '华法林今晚停服一次，明晚恢复 3 mg', risk: 'inr' },
      { id: 'meto', kind: '药品', text: '美托洛尔缓释片 47.5 mg，每日一次' },
      { id: 'inr3', kind: '检查', text: '12 月 24 日复查 INR 与心电图' }
    ],
    due: 'd3',
    visits: [
      { date: '12-21', type: '本次', complaint: '心悸 2 天，快走时头晕', exam: '心室率 118，INR 3.6', plan: '停克拉霉素，加美托洛尔' },
      { date: '11-23', type: '随访', complaint: '无不适，能连续步行半小时', exam: '心室率 82，INR 2.4', plan: '华法林 3 mg 不变' },
      { date: '10-26', type: '随访', complaint: '偶有心悸，几分钟自行缓解', exam: '心室率 88，INR 2.2', plan: '华法林由 2.5 mg 加到 3 mg' }
    ]
  },
  {
    id: 'he', name: '何屿', sex: '男', age: 52, no: '1221-012', urgency: '优先', queue: '候诊', wait: '等候 21 分钟',
    reason: '晨起头胀 1 周，家测血压高', allergy: '依那普利不耐受',
    vitals: { hr: [76, 78], sys: [158, 146], dia: [96, 90], spo2: [98, 98], temp: [36.4, 36.5] },
    soap: {
      S: [['主诉', '晨起后枕部发胀 1 周，中午前缓解。'], ['现病史', '家测晨间血压 150 至 162 / 92 至 98 mmHg。无视物模糊，无胸闷。'], ['既往史', '高血压 5 年，父亲有脑卒中史。'], ['在用药物', '氨氯地平 5 mg，每日一次；氯化钾缓释片 0.5 g，每日两次。']],
      O: [['查体', '双上肢血压差 4 mmHg，心界不大，双下肢无水肿。'], ['肾功能', '肌酐 82 μmol/L，血钾 4.8 mmol/L。'], ['尿检', '尿微量白蛋白肌酐比 42 mg/g，偏高。']],
      A: [['诊断', '原发性高血压 2 级，单药控制不佳。'], ['靶器官', '早期尿白蛋白升高，提示肾脏受累。'], ['依从性', '自述每周漏服不超过一次。']],
      P: [['治疗', '加用缬沙坦，停氯化钾，氨氯地平不变。'], ['监测', '早晚各测一次血压并记录，两周后复查血钾与肌酐。'], ['随访', '2 周后复诊，带血压记录。']]
    },
    risks: [
      { id: 'acei', kind: '过敏', title: '依那普利不耐受', detail: '2023 年用药三周后持续干咳，停药缓解。本次改用缬沙坦，不再开普利类。' },
      { id: 'k', kind: '相互作用', title: '缬沙坦与氯化钾', detail: '合用可能使血钾升高，今日血钾已在 4.8。加用缬沙坦前先停氯化钾。' }
    ],
    orders: [
      { id: 'val', kind: '药品', text: '缬沙坦胶囊 80 mg，每日一次', risk: 'acei' },
      { id: 'kcl', kind: '药品', text: '停用氯化钾缓释片', risk: 'k' },
      { id: 'lab', kind: '检查', text: '两周后复查血钾与肌酐' },
      { id: 'log', kind: '宣教', text: '示范家庭血压测量，发放记录表' }
    ],
    due: 'd14',
    visits: [
      { date: '12-21', type: '本次', complaint: '晨起头胀 1 周，中午前缓解', exam: '158/96，尿白蛋白偏高', plan: '加缬沙坦，停氯化钾' },
      { date: '09-14', type: '随访', complaint: '无头胀，偶尔漏服', exam: '146/90，血钾 3.4', plan: '补氯化钾，提醒按时服药' },
      { date: '06-08', type: '随访', complaint: '无不适', exam: '138/86，肾功能正常', plan: '氨氯地平 5 mg 不变' }
    ]
  },
  {
    id: 'shen', name: '沈知遥', sex: '女', age: 29, no: '1221-015', urgency: '常规', queue: '候诊', wait: '等候 26 分钟',
    reason: '右腕疼 3 周，抱孩子时加重', allergy: '磺胺类',
    vitals: { hr: [74, 76], sys: [112, 110], dia: [70, 68], spo2: [99, 99], temp: [36.4, 36.6] },
    soap: {
      S: [['主诉', '右腕拇指侧疼痛 3 周，抱孩子、拧毛巾时加重。'], ['现病史', '无外伤，无夜间痛醒，无手指麻木。'], ['既往史', '产后 5 个月，正在哺乳。'], ['在用药物', '无。']],
      O: [['查体', '桡骨茎突处压痛，局部轻度肿胀，握拳尺偏试验阳性。'], ['神经', '拇指对掌有力，桡侧三指感觉正常。']],
      A: [['诊断', '右侧桡骨茎突狭窄性腱鞘炎。'], ['鉴别', '无麻木与夜间痛，不支持腕管综合征。']],
      P: [['治疗', '拇指支具固定 3 周，疼痛明显时短期口服布洛芬。'], ['随访', '4 周后复诊，无改善再考虑局部注射。']]
    },
    risks: [{ id: 'sulfa', kind: '过敏', title: '磺胺类过敏', detail: '2021 年服磺胺类药后出现皮疹，塞来昔布不可用。本次选用哺乳期可用的布洛芬。' }],
    orders: [
      { id: 'ibu', kind: '药品', text: '布洛芬片 0.2 g，疼痛时服，每日不超过三次', risk: 'sulfa' },
      { id: 'splint', kind: '宣教', text: '佩戴拇指支具 3 周，夜间不取下' },
      { id: 'hold', kind: '宣教', text: '示范前臂托抱姿势' }
    ],
    due: 'd28',
    visits: [
      { date: '12-21', type: '本次', complaint: '右腕疼 3 周，抱孩子时加重', exam: '桡骨茎突压痛，握拳尺偏试验阳性', plan: '拇指支具 3 周，按需布洛芬' },
      { date: '08-31', type: '产后访视', complaint: '伤口无疼痛，睡眠不足', exam: '血压 110/68，血红蛋白 118', plan: '继续补铁一个月' }
    ]
  },
  {
    id: 'xu', name: '许若澄', sex: '女', age: 71, no: '1221-F02', urgency: '优先', queue: '随访', wait: '预约 10:40',
    reason: '慢阻肺出院 2 周，走平路仍喘', allergy: '无已知过敏',
    vitals: { hr: [96, 102], sys: [132, 128], dia: [78, 76], spo2: [92, 90], temp: [36.6, 36.8] },
    soap: {
      S: [['主诉', '出院 2 周，平路快走仍气喘，上楼需歇一次。'], ['现病史', '咳白痰，量少，无发热。近一周口干明显。'], ['既往史', '慢性阻塞性肺疾病 9 年，今年急性加重 2 次。'], ['在用药物', '噻托溴铵每日一次；家中旧药异丙托溴铵每日三次。']],
      O: [['查体', '桶状胸，双肺呼吸音低，未闻及湿啰音，双下肢无水肿。'], ['血氧', '静息 92%，步行 6 分钟后 88%。'], ['吸入操作', '吸气过快，屏气不足 3 秒。']],
      A: [['诊断', '慢性阻塞性肺疾病，急性加重后恢复期。'], ['用药', '两种抗胆碱药重复使用，口干与此相符。'], ['风险', '一年内两次急性加重，属高风险。']],
      P: [['治疗', '停异丙托溴铵，保留噻托溴铵。'], ['康复', '每天步行训练 20 分钟，以能说短句为度。'], ['随访', '1 周后复诊，复查步行血氧。']]
    },
    risks: [{ id: 'dup', kind: '相互作用', title: '噻托溴铵与异丙托溴铵', detail: '两种药作用重复，会加重口干与排尿困难。保留噻托溴铵，停异丙托溴铵。' }],
    orders: [
      { id: 'ipra', kind: '药品', text: '停用异丙托溴铵', risk: 'dup' },
      { id: 'tio', kind: '药品', text: '噻托溴铵 18 μg，每日一次吸入', risk: 'dup' },
      { id: 'inhale', kind: '宣教', text: '重新示范吸入装置，患者当场复做' }
    ],
    due: 'd7',
    visits: [
      { date: '12-21', type: '本次', complaint: '平路快走仍喘，上楼歇一次', exam: '静息血氧 92%，步行后 88%', plan: '停重复用药，步行训练' },
      { date: '12-07', type: '出院', complaint: '静坐不喘，走到门口即喘', exam: '静息血氧 90%', plan: '噻托溴铵每日一次' },
      { date: '11-28', type: '住院', complaint: '静坐也喘，痰多发黄', exam: '静息血氧 84%，二氧化碳分压 58', plan: '无创通气，抗感染 7 天' }
    ]
  },
  {
    id: 'gu', name: '顾明朗', sex: '男', age: 45, no: '1221-F03', urgency: '常规', queue: '随访', wait: '预约 11:00',
    reason: '2 型糖尿病季度随访', allergy: '无已知过敏',
    vitals: { hr: [78, 80], sys: [128, 130], dia: [80, 82], spo2: [98, 98], temp: [36.5, 36.4] },
    soap: {
      S: [['主诉', '例行随访。近一周两次午饭前心慌、出汗，吃糖后缓解。'], ['现病史', '发作时自测血糖 3.6 与 3.8 mmol/L。'], ['既往史', '2 型糖尿病 4 年，无眼底病变。'], ['在用药物', '二甲双胍 1 g，每日两次；格列美脲 2 mg，每日一次；皮肤科上周加用氟康唑。']],
      O: [['查体', '足背动脉搏动正常，10 g 尼龙丝触觉正常。'], ['糖化血红蛋白', '6.6%，三个月前为 7.4%。'], ['空腹血糖', '5.2 mmol/L。']],
      A: [['诊断', '2 型糖尿病，血糖达标，近期出现低血糖。'], ['原因', '低血糖始于加用氟康唑之后，考虑药物相互作用。']],
      P: [['治疗', '氟康唑疗程内格列美脲减半，二甲双胍不变。'], ['监测', '每天测午饭前血糖，低于 3.9 mmol/L 时来电。'], ['随访', '2 周后复诊。']]
    },
    risks: [{ id: 'azole', kind: '相互作用', title: '格列美脲与氟康唑', detail: '氟康唑会增强格列美脲的降糖作用，近一周已有两次低血糖。疗程内将格列美脲减半。' }],
    orders: [
      { id: 'glim', kind: '药品', text: '格列美脲减为 1 mg，每日一次', risk: 'azole' },
      { id: 'met', kind: '药品', text: '二甲双胍 1 g，每日两次' },
      { id: 'eye', kind: '检查', text: '年度眼底照相' }
    ],
    due: 'd14',
    visits: [
      { date: '12-21', type: '本次', complaint: '近一周两次午饭前心慌出汗', exam: '糖化 6.6%，自测最低 3.6', plan: '格列美脲减半' },
      { date: '09-21', type: '随访', complaint: '无不适，晚饭后散步', exam: '糖化 7.4%', plan: '加格列美脲 2 mg' },
      { date: '06-22', type: '随访', complaint: '口渴减轻，夜尿一次', exam: '糖化 8.1%', plan: '二甲双胍加到每日 2 g' }
    ]
  },
  {
    id: 'song', name: '宋一帆', sex: '男', age: 19, no: '1221-F05', urgency: '常规', queue: '随访', wait: '预约 11:20',
    reason: '左踝扭伤 3 周，想恢复训练', allergy: '无已知过敏',
    vitals: { hr: [54, 56], sys: [118, 116], dia: [72, 70], spo2: [99, 99], temp: [36.3, 36.4] },
    soap: {
      S: [['主诉', '左踝扭伤 3 周，走路已不疼，想回校队训练。'], ['现病史', '慢跑 10 分钟后外踝轻微酸胀，无打软。'], ['既往史', '校田径队，规律训练 4 年。'], ['在用药物', '无。']],
      O: [['查体', '外踝无肿胀，距腓前韧带轻压痛，前抽屉试验阴性。'], ['功能', '单脚站立左侧 18 秒，右侧 40 秒。'], ['心率', '54 次/分，长期耐力训练者，无症状。']],
      A: [['诊断', '左踝外侧韧带 1 级扭伤，恢复期。'], ['评估', '平衡能力尚未恢复，暂不宜变向跑。']],
      P: [['康复', '平衡垫训练每天 10 分钟，直线慢跑隔天一次。'], ['随访', '2 周后复诊，单脚站立达 35 秒可恢复变向训练。']]
    },
    risks: [],
    orders: [
      { id: 'balance', kind: '宣教', text: '示范平衡垫训练，每天 10 分钟' },
      { id: 'brace', kind: '宣教', text: '训练时佩戴护踝，持续 6 周' }
    ],
    due: 'd14',
    visits: [
      { date: '12-21', type: '本次', complaint: '走路不疼，慢跑后轻微酸胀', exam: '前抽屉试验阴性，单脚站立 18 秒', plan: '平衡训练，直线慢跑' },
      { date: '11-30', type: '初诊', complaint: '落地扭伤 2 小时，着地疼', exam: '外踝肿胀，X 线无骨折', plan: '护踝制动，冰敷抬高' }
    ]
  }
]

export const DAYS = [
  { id: 'd3', date: '12-24', label: '周四', after: '3 天后' },
  { id: 'd7', date: '12-28', label: '周一', after: '1 周后' },
  { id: 'd14', date: '01-04', label: '周一', after: '2 周后' },
  { id: 'd28', date: '01-18', label: '周一', after: '4 周后' }
]
export const TIMES = ['08:30', '09:30', '10:30', '14:00']
/** 其他诊室已占用的号源 */
const FULL = ['d3 08:30', 'd3 10:30', 'd7 09:30', 'd14 08:30']

const SECTIONS: { id: SectionId; name: string }[] = [
  { id: 'S', name: '主诉' }, { id: 'O', name: '客观' }, { id: 'A', name: '评估' }, { id: 'P', name: '计划' }
]
const STATUSES: ('全部' | Status)[] = ['全部', '候诊', '随访', '已签署']
const URGENCIES: Urgency[] = ['紧急', '优先', '常规']
const URGENCY_TONE: Record<Urgency, Tone> = { 紧急: 'destructive', 优先: 'warning', 常规: 'outline' }

export type Level = '正常' | '偏高' | '偏低'
interface Metric {
  name: string; unit: string; range: string
  /** 参考区间与标尺量程 */
  low: number; high: number; scale: [number, number]
  pick: (v: Vitals) => Reading
  show?: (v: Vitals, at: 0 | 1) => string
}
const METRICS: Metric[] = [
  { name: '心率', unit: '次/分', range: '60–100', low: 60, high: 100, scale: [40, 140], pick: v => v.hr },
  { name: '血压', unit: 'mmHg', range: '90/60–139/89', low: 90, high: 139, scale: [70, 190], pick: v => v.sys, show: (v, at) => `${v.sys[at]}/${v.dia[at]}` },
  { name: '血氧', unit: '%', range: '95–100', low: 95, high: 100, scale: [84, 100], pick: v => v.spo2 },
  { name: '体温', unit: '℃', range: '36.0–37.2', low: 36, high: 37.2, scale: [35, 40], pick: v => v.temp, show: (v, at) => v.temp[at].toFixed(1) }
]

const levelOf = (n: number, low: number, high: number): Level => (n > high ? '偏高' : n < low ? '偏低' : '正常')
/** 血压任一项越界即算异常，偏高优先 */
export function assess(v: Vitals): Level[] {
  return METRICS.map(m => {
    const main = levelOf(m.pick(v)[0], m.low, m.high)
    if (m.name !== '血压') return main
    const both = [main, levelOf(v.dia[0], 60, 89)]
    return both.find(l => l === '偏高') ?? both.find(l => l === '偏低') ?? '正常'
  })
}

export interface Chart { acked: string[]; checked: string[]; slot: string | null; signed: boolean }
export interface State {
  status: '全部' | Status; urgency: '全部' | Urgency
  patient: string; section: SectionId
  charts: Record<string, Chart>
  message: string
}
export type Action =
  | { type: 'filter'; status?: State['status']; urgency?: State['urgency'] }
  | { type: 'select'; id: string }
  | { type: 'section'; id: SectionId }
  | { type: 'ack' | 'check' | 'slot'; id: string }
  | { type: 'sign' }

export const initialState: State = {
  status: '全部', urgency: '全部', patient: PATIENTS[0].id, section: 'S', charts: {},
  message: '7 人在列，先处理标为紧急的患者。'
}

const EMPTY: Chart = { acked: [], checked: [], slot: null, signed: false }
export const chartOf = (s: State, id = s.patient): Chart => s.charts[id] ?? EMPTY
const patientOf = (s: State) => PATIENTS.find(p => p.id === s.patient)!
const statusOf = (s: State, p: Patient): Status => (chartOf(s, p.id).signed ? '已签署' : p.queue)
const inUrgency = (s: State) => PATIENTS.filter(p => s.urgency === '全部' || p.urgency === s.urgency)
export const visibleOf = (s: State) => inUrgency(s).filter(p => s.status === '全部' || statusOf(s, p) === s.status)
/** 号源被其他诊室或本诊室的另一位患者占用 */
export const slotTaken = (s: State, slot: string) =>
  FULL.includes(slot) || PATIENTS.some(p => p.id !== s.patient && chartOf(s, p.id).slot === slot)
const slotName = (slot: string) => {
  const [day, time] = slot.split(' ')
  const d = DAYS.find(x => x.id === day)!
  return `${d.date} ${d.label} ${time}`
}
/** 签署前还差什么；空数组表示可以签署 */
export function blockersOf(s: State): string[] {
  const p = patientOf(s), c = chartOf(s)
  const risks = p.risks.length - c.acked.length, orders = p.orders.length - c.checked.length
  return [risks > 0 && `确认 ${risks} 项用药风险`, orders > 0 && `核对 ${orders} 条医嘱`, !c.slot && '选定复诊时段'].filter(x => x !== false)
}

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id])

export function reducer(s: State, a: Action): State {
  const p = patientOf(s), c = chartOf(s)
  const write = (next: Partial<Chart>, message: string): State => ({ ...s, message, charts: { ...s.charts, [p.id]: { ...c, ...next } } })
  switch (a.type) {
    case 'filter': {
      const next = { ...s, status: a.status ?? s.status, urgency: a.urgency ?? s.urgency }
      return { ...next, message: `队列显示 ${visibleOf(next).length} 人。` }
    }
    case 'select': {
      const to = PATIENTS.find(x => x.id === a.id)
      return !to || to.id === p.id ? s : { ...s, patient: to.id, section: 'S', message: `已切换到${to.name}，${to.reason}。` }
    }
    case 'section': return { ...s, section: a.id }
    case 'sign': {
      if (!c.signed && blockersOf(s).length) return s
      return write({ signed: !c.signed }, c.signed ? `已撤回${p.name}的签署，可以继续修改。` : `${p.name}的病历已签署，复诊约在 ${slotName(c.slot!)}。`)
    }
    default:
  }
  // 签署后内容锁定，先撤回才能改
  if (c.signed) return s
  switch (a.type) {
    case 'ack': {
      const risk = p.risks.find(r => r.id === a.id)
      if (!risk) return s
      const undo = c.acked.includes(risk.id)
      // 撤销确认时，依赖这条风险的医嘱要重新核对
      const checked = undo ? c.checked.filter(id => p.orders.find(o => o.id === id)?.risk !== risk.id) : c.checked
      return write({ acked: toggle(c.acked, risk.id), checked }, undo ? `已撤销“${risk.title}”的确认，相关医嘱需重新核对。` : `已确认“${risk.title}”。`)
    }
    case 'check': {
      const order = p.orders.find(o => o.id === a.id)
      if (!order || (order.risk && !c.acked.includes(order.risk))) return s
      const checked = toggle(c.checked, order.id)
      return write({ checked }, `医嘱已核对 ${checked.length} / ${p.orders.length}。`)
    }
    case 'slot': {
      const [day, time] = a.id.split(' ')
      if (!DAYS.some(d => d.id === day) || !TIMES.includes(time) || slotTaken(s, a.id)) return s
      return write({ slot: a.id }, `复诊约在 ${slotName(a.id)}。`)
    }
  }
}

const NUM = 'sr-num tabular-nums whitespace-nowrap'
const META = 'text-sm text-muted-foreground'

/** 标尺：粗段为参考区间，长刻度为本次，短刻度为上次 */
function Scale({ metric, now, prev, abnormal }: { metric: Metric; now: number; prev: number; abnormal: boolean }) {
  const [from, to] = metric.scale
  const at = (n: number) => `${Math.min(Math.max(((n - from) / (to - from)) * 100, 1), 99)}%`
  return (
    <svg className="mt-3 h-4 w-full" aria-hidden>
      <line x1="0" x2="100%" y1="8" y2="8" className="stroke-border" strokeWidth="1" />
      <line x1={at(metric.low)} x2={at(metric.high)} y1="8" y2="8" className="stroke-muted-foreground" strokeWidth="3" />
      <line x1={at(prev)} x2={at(prev)} y1="4" y2="12" className="stroke-muted-foreground" strokeWidth="1" />
      <line x1={at(now)} x2={at(now)} y1="0" y2="16" className={abnormal ? 'stroke-warning' : 'stroke-foreground'} strokeWidth="3" />
    </svg>
  )
}

function VitalsStrip({ patient }: { patient: Patient }) {
  const levels = assess(patient.vitals)
  return (
    <dl className="grid grid-cols-2 gap-px bg-border md:grid-cols-4" aria-label="基础体征">
      {METRICS.map((m, i) => {
        const level = levels[i], abnormal = level !== '正常'
        const [now, prev] = m.pick(patient.vitals)
        const show = (at: 0 | 1) => m.show?.(patient.vitals, at) ?? String(m.pick(patient.vitals)[at])
        const Icon = level === '偏高' ? ArrowUp : level === '偏低' ? ArrowDown : Check
        return (
          <div key={m.name} className="bg-card p-4">
            <dt className="flex flex-wrap items-center justify-between gap-2">
              {m.name}
              <Badge tone={abnormal ? 'warning' : 'outline'} subtle className="text-sm!"><Icon className="size-3.5" aria-hidden />{level}</Badge>
            </dt>
            <dd className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
              <span className={cn(NUM, 'text-2xl font-strong')}>{show(0)}</span><span className={META}>{m.unit}</span>
            </dd>
            <dd><Scale metric={m} now={now} prev={prev} abnormal={abnormal} /></dd>
            <dd className={cn(META, 'mt-1 flex flex-wrap justify-between gap-x-3')}>
              <span>上次 <span className={NUM}>{show(1)}</span></span><span>参考 <span className={NUM}>{m.range}</span></span>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** 在一组按钮之间用方向键、Home、End 移动焦点，返回新位置的元素 */
function moveFocus(e: KeyboardEvent<HTMLElement>, selector: string, prevKey: string, nextKey: string, loop = false) {
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(selector)]
  const at = items.indexOf(e.target as HTMLElement)
  if (at < 0) return
  const to = { [prevKey]: at - 1, [nextKey]: at + 1, Home: 0, End: items.length - 1 }[e.key]
  if (to === undefined) return
  e.preventDefault()
  const item = items[loop ? (to + items.length) % items.length : Math.min(Math.max(to, 0), items.length - 1)]
  item.focus()
  return item
}

export function Workbench({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const uid = useId()
  const allFilter = useRef<HTMLDivElement>(null)
  const patient = patientOf(state), chart = chartOf(state)
  const visible = visibleOf(state), pool = inUrgency(state)
  const hidden = !visible.some(p => p.id === patient.id)
  const blockers = blockersOf(state)

  const clearFilter = () => {
    dispatch({ type: 'filter', status: '全部', urgency: '全部' })
    // “清除筛选”会随列表恢复而消失，先把焦点交给“全部”
    allFilter.current?.querySelector('button')?.focus()
  }

  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-4 bg-background p-4 text-foreground lg:p-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="text-2xl">上午门诊</h1>
          <p className="mt-1 text-muted-foreground">全科二诊室，2026 年 12 月 21 日周一，接诊医生方砚</p>
        </div>
        <p role="status">{state.message}</p>
      </header>

      <div className="sr-card overflow-hidden">
        <section aria-label="当前患者概览" className="grid border-b border-border lg:grid-cols-12">
          <div className="border-border p-4 max-lg:border-b lg:col-span-4 lg:border-r xl:col-span-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-xl">{patient.name}</h2>
              <Badge tone={URGENCY_TONE[patient.urgency]} subtle className="text-sm!">{patient.urgency}</Badge>
            </div>
            <p className="mt-1 text-muted-foreground">{patient.sex}，{patient.age} 岁，门诊号 <span className={NUM}>{patient.no}</span></p>
            <p className="mt-3">{patient.reason}</p>
            <p className="mt-1"><span className="text-muted-foreground">过敏与不耐受：</span><span className="font-strong">{patient.allergy}</span></p>
          </div>
          <div className="lg:col-span-8 xl:col-span-9"><VitalsStrip patient={patient} /></div>
        </section>

        <div className="grid lg:grid-cols-12">
          <section aria-labelledby={uid + '-queue'} className="border-border max-lg:border-b lg:col-span-4 lg:border-r xl:col-span-3">
            <div className="flex flex-col gap-3 border-b border-border p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 id={uid + '-queue'} className="text-lg">分诊与随访</h2>
                <div className="w-32">
                  <Select aria-label="按紧急度筛选" value={state.urgency} onChange={e => dispatch({ type: 'filter', urgency: e.target.value as State['urgency'] })}>
                    <option value="全部">全部级别</option>
                    {URGENCIES.map(u => <option key={u} value={u}>{u}</option>)}
                  </Select>
                </div>
              </div>
              <div ref={allFilter} role="group" aria-label="按状态筛选" className="-mx-2 flex flex-wrap gap-1">
                {STATUSES.map(f => (
                  <Button key={f} size="sm" variant={state.status === f ? 'secondary' : 'ghost'} aria-pressed={state.status === f} className="px-2!"
                    onClick={() => dispatch({ type: 'filter', status: f })}>
                    {f}<span className={cn(NUM, 'text-muted-foreground')}>{pool.filter(p => f === '全部' || statusOf(state, p) === f).length}</span>
                  </Button>
                ))}
              </div>
            </div>
            {hidden && visible.length > 0 && <p className={cn(META, 'px-4 pt-3')}>正在查看的{patient.name}不在筛选结果里。</p>}
            {visible.length > 0 ? (
              <ul aria-label="患者队列" className="flex flex-col gap-1 p-2" onKeyDown={e => moveFocus(e, 'button[data-patient]', 'ArrowUp', 'ArrowDown')}>
                {visible.map(p => {
                  const current = p.id === patient.id, signed = chartOf(state, p.id).signed
                  return (
                    <li key={p.id}>
                      <button type="button" data-patient={p.id} aria-current={current || undefined} onClick={() => dispatch({ type: 'select', id: p.id })}
                        className={cn('flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left', current ? 'bg-secondary text-secondary-foreground' : 'hover:bg-muted/60')}>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2">
                            <span className="font-strong">{p.name}</span>
                            <Badge tone={URGENCY_TONE[p.urgency]} subtle className="text-sm!">{p.urgency}</Badge>
                            <span className={cn(META, NUM, 'ml-auto')}>{signed ? '已签署' : p.wait}</span>
                          </span>
                          <span className="mt-0.5 block text-muted-foreground">{p.reason}</span>
                        </span>
                        <ChevronRight className={cn('size-icon shrink-0', !current && 'invisible')} aria-hidden />
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-start gap-3 p-4">
                <p>没有符合这个状态和级别的患者。</p>
                <Button variant="outline" onClick={clearFilter}>清除筛选</Button>
              </div>
            )}
          </section>

          <div className="min-w-0 lg:col-span-8 xl:col-span-6">
            <section aria-labelledby={uid + '-risk'} className="border-b border-border p-4">
              <h2 id={uid + '-risk'} className="text-lg">用药风险</h2>
              {patient.risks.length === 0 && (
                <p className="mt-2 flex items-center gap-2 text-muted-foreground"><ShieldCheck className="size-icon shrink-0" aria-hidden />没有过敏记录，本次医嘱之间也没有相互作用。</p>
              )}
              <ul className="divide-y divide-border">
                {patient.risks.map(r => {
                  const acked = chart.acked.includes(r.id)
                  const Icon = acked ? ShieldCheck : ShieldAlert
                  return (
                    <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 py-3 last:pb-0">
                      <Icon className={cn('mt-0.5 size-icon shrink-0', acked ? 'text-muted-foreground' : 'text-warning')} aria-hidden />
                      <div className="min-w-0 flex-1 basis-60">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-strong">{r.title}</span>
                          <Badge tone={acked ? 'outline' : 'warning'} subtle className="text-sm!">{r.kind}，{acked ? '已确认' : '待确认'}</Badge>
                        </p>
                        <p id={`${uid}-risk-${r.id}`} className="mt-1 max-w-prose text-muted-foreground">{r.detail}</p>
                      </div>
                      <Button size="sm" className="max-sm:ml-auto" variant={acked ? 'ghost' : 'outline'} disabled={chart.signed} aria-describedby={`${uid}-risk-${r.id}`}
                        aria-label={`${acked ? '撤销确认' : '确认风险'}：${r.title}`} onClick={() => dispatch({ type: 'ack', id: r.id })}>
                        {acked ? '撤销确认' : '确认风险'}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section aria-labelledby={uid + '-soap'} className="border-b border-border p-4">
              <h2 id={uid + '-soap'} className="text-lg">问诊记录</h2>
              <div role="tablist" aria-labelledby={uid + '-soap'} className="mt-2 flex border-b border-border"
                onKeyDown={e => {
                  const id = moveFocus(e, '[role=tab]', 'ArrowLeft', 'ArrowRight', true)?.dataset.section
                  if (id) dispatch({ type: 'section', id: id as SectionId })
                }}>
                {SECTIONS.map(t => {
                  const on = state.section === t.id
                  return (
                    <button key={t.id} type="button" role="tab" id={`${uid}-tab-${t.id}`} data-section={t.id} aria-selected={on} aria-controls={`${uid}-panel-${t.id}`}
                      tabIndex={on ? 0 : -1} onClick={() => dispatch({ type: 'section', id: t.id })}
                      className={cn('-mb-px flex items-baseline gap-1.5 border-b-2 px-4 py-2 transition-colors motion-reduce:transition-none max-md:min-h-touch max-md:flex-1 max-md:justify-center max-md:px-1',
                        on ? 'border-primary font-strong' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                      <span aria-hidden>{t.id}</span>{t.name}
                    </button>
                  )
                })}
              </div>
              {/* 四个面板叠在同一格，切换时下方医嘱不跳动 */}
              <div className="mt-4 grid">
                {SECTIONS.map(t => (
                  <div key={t.id} role="tabpanel" id={`${uid}-panel-${t.id}`} aria-labelledby={`${uid}-tab-${t.id}`} tabIndex={state.section === t.id ? 0 : -1}
                    className={cn('col-start-1 row-start-1 rounded-sm', state.section !== t.id && 'invisible')}>
                    <dl className="flex flex-col gap-3">
                      {patient.soap[t.id].map(([label, text]) => (
                        <div key={label} className="grid gap-x-4 sm:grid-cols-6">
                          <dt className="text-muted-foreground">{label}</dt>
                          <dd className="max-w-prose sm:col-span-5">{text}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </section>

            <section aria-labelledby={uid + '-orders'} className="p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 id={uid + '-orders'} className="text-lg">医嘱核对</h2>
                <p className="text-muted-foreground">已核对 <span className={NUM}>{chart.checked.length} / {patient.orders.length}</span></p>
              </div>
              <ul className="mt-2 divide-y divide-border">
                {patient.orders.map(o => {
                  const waiting = !!o.risk && !chart.acked.includes(o.risk)
                  const off = waiting || chart.signed
                  const note = `${uid}-order-${o.id}`
                  return (
                    <li key={o.id} className="flex flex-wrap items-center gap-x-4 max-md:py-1">
                      <label className={cn('flex min-w-0 flex-1 basis-60 items-start gap-3 py-2', off ? 'cursor-not-allowed' : 'cursor-pointer', waiting && 'text-muted-foreground')}>
                        <input type="checkbox" className="mt-0.5 size-4.5 shrink-0 accent-primary" checked={chart.checked.includes(o.id)} disabled={off}
                          aria-describedby={note} onChange={() => dispatch({ type: 'check', id: o.id })} />
                        {o.text}
                      </label>
                      <span id={note} className={cn(META, 'max-md:pl-8')}>{waiting ? `${o.kind}，先确认用药风险` : o.kind}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>

          <section aria-labelledby={uid + '-follow'} className="border-border p-4 max-xl:border-t lg:max-xl:col-span-12 xl:col-span-3 xl:border-l">
            <h2 id={uid + '-follow'} className="text-lg">复诊时段</h2>
            <p className="mt-1 text-muted-foreground">建议 {DAYS.find(d => d.id === patient.due)!.after}复诊，每次 20 分钟</p>
            <div role="radiogroup" aria-labelledby={uid + '-follow'} className="mt-3 grid gap-x-8 md:max-xl:grid-cols-2">
              {DAYS.map(d => (
                <div key={d.id} role="group" aria-label={`${d.date} ${d.label}`} className="border-t border-border py-3">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className={cn(NUM, 'font-strong')}>{d.date}</span><span>{d.label}</span>
                    <span className={cn(META, 'ml-auto')}>{d.after}{d.id === patient.due && '，建议'}</span>
                  </p>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {TIMES.map(t => {
                      const slot = `${d.id} ${t}`, taken = slotTaken(state, slot)
                      return (
                        <label key={t} className={cn('flex h-control-md items-center justify-center rounded-sm border border-border max-md:min-h-touch',
                          'has-checked:border-primary has-checked:bg-primary has-checked:font-strong has-checked:text-primary-foreground',
                          'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
                          taken ? 'cursor-not-allowed border-dashed text-muted-foreground' : chart.signed ? 'cursor-not-allowed' : 'cursor-pointer hover:border-foreground')}>
                          <input type="radio" name={uid + '-slot'} value={slot} checked={chart.slot === slot} disabled={taken || chart.signed} className="sr-only"
                            aria-label={`${d.date} ${d.label} ${t}${taken ? '，约满' : ''}`} onChange={() => dispatch({ type: 'slot', id: slot })} />
                          {taken ? '约满' : <span className={NUM}>{t}</span>}
                        </label>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-4">
              <Button className="w-full" variant={chart.signed ? 'outline' : 'default'} disabled={!chart.signed && blockers.length > 0} aria-describedby={uid + '-sign'}
                onClick={() => dispatch({ type: 'sign' })}>
                {chart.signed ? <Undo2 className="size-icon" aria-hidden /> : <FileCheck2 className="size-icon" aria-hidden />}
                {chart.signed ? '撤回签署' : '签署病历'}
              </Button>
              <p id={uid + '-sign'} className="mt-2 flex items-start gap-2 text-muted-foreground">
                {chart.signed && <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />}
                {chart.signed ? '已签署并锁定，撤回后才能修改。' : blockers.length ? `签署前还需${blockers.join('、')}。` : '风险、医嘱与复诊都已就绪。'}
              </p>
            </div>
          </section>
        </div>

        {/* 记忆点：日期沿左栏向下排，每次问诊起于一条细横线，沿主诉一列读出前后变化 */}
        <section aria-labelledby={uid + '-course'} className="border-t border-border p-4">
          <h2 id={uid + '-course'} className="text-lg">病程对照</h2>
          <div aria-hidden className={cn(META, 'mt-2 grid grid-cols-12 gap-x-6 pb-2 max-md:hidden')}>
            <span className="col-span-2">就诊日期</span><span className="col-span-4">主诉</span><span className="col-span-3">检查</span><span className="col-span-3">处置</span>
          </div>
          <ol className="max-md:mt-2">
            {patient.visits.map((v, i) => (
              <li key={v.date} className="grid gap-x-6 gap-y-2 border-t border-border py-3 md:grid-cols-12">
                <p className="flex items-baseline gap-2 md:col-span-2">
                  <span className={cn(NUM, i === 0 && 'font-strong')}>{v.date}</span><span className="text-muted-foreground">{v.type}</span>
                </p>
                <dl className="grid gap-x-6 gap-y-2 md:col-span-10 md:grid-cols-10">
                  <div className="md:col-span-4"><dt className={cn(META, 'md:sr-only')}>主诉</dt><dd className={cn(i === 0 && 'font-strong')}>{v.complaint}</dd></div>
                  <div className="md:col-span-3"><dt className={cn(META, 'md:sr-only')}>检查</dt><dd className="text-muted-foreground">{v.exam}</dd></div>
                  <div className="md:col-span-3"><dt className={cn(META, 'md:sr-only')}>处置</dt><dd className="text-muted-foreground">{v.plan}</dd></div>
                </dl>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <p className={META}>演示数据，人物与病历均为虚构，不能作为诊疗依据。</p>
    </div>
  )
}

export default function Med20() {
  const [state, dispatch] = useReducer(reducer, initialState)
  return <Workbench state={state} dispatch={dispatch} />
}
