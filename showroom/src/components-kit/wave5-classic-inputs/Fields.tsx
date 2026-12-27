import { useId, useState, type ChangeEvent } from 'react'
import { Check, Circle, Eye, EyeOff } from 'lucide-react'

const digits = (text: string) => text.replace(/\D/g, '')
const group = (text: string) => text.replace(/(\d{4})(?=\d)/g, '$1 ')

export function validCard(number: string) {
  if (!/^\d{16}$/.test(number) || /^(\d)\1+$/.test(number)) return false
  return [...number].reduce((sum, digit, i) => {
    const n = Number(digit) * (i % 2 ? 1 : 2)
    return sum + (n > 9 ? n - 9 : n)
  }, 0) % 10 === 0
}

export function validExpiry(value: string, now = new Date()) {
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(value)) return false
  const [month, year] = value.split('/').map(Number)
  return new Date(2000 + year, month, 1) > now
}

// 光标按数字位置恢复，中间插入或删除分组符时不跳到末尾。
function formatInput(e: ChangeEvent<HTMLInputElement>, previous: string, limit: number,
  format: (raw: string) => string, update: (value: string) => void) {
  const field = e.currentTarget
  const pos = field.selectionStart ?? field.value.length
  let raw = digits(field.value).slice(0, limit)
  let count = digits(field.value.slice(0, pos)).length
  if (raw === digits(previous) && field.value.length < previous.length && count > 0) {
    raw = raw.slice(0, count - 1) + raw.slice(count)
    count--
  }
  const value = format(raw)
  update(value)
  field.value = value
  const caret = format(raw.slice(0, count)).length
  field.setSelectionRange(caret, caret)
}

export function CreditCardInput() {
  const [card, setCard] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [masked, setMasked] = useState(false)
  const status = useId()
  const raw = digits(card)
  const errors = [
    card && !validCard(raw) && (raw.length < 16 ? '请输入 16 位卡号' : '卡号校验失败'),
    expiry && !validExpiry(expiry) && '有效期格式错误或已过期',
    cvc && cvc.length < 3 && 'CVC 需要 3 至 4 位',
  ]
  return <div className="w5i">
    <label htmlFor={status + '-card'}>银行卡号</label>
    <div className="w5i-row">
      <input id={status + '-card'} aria-label="银行卡号" autoComplete="off" inputMode="numeric"
        placeholder="0000 0000 0000 0000" readOnly={masked} aria-invalid={!!errors[0]} aria-describedby={status}
        value={masked ? card.replace(/\d(?=(?: *\d){4})/g, '•') : card}
        onChange={e => formatInput(e, card, 16, group, setCard)} />
      <button type="button" disabled={raw.length <= 4} aria-pressed={masked}
        onClick={() => setMasked(!masked)}>{masked ? '显示卡号' : '隐藏卡号'}</button>
    </div>
    <div className="w5i-row">
      <label>有效期<input aria-label="有效期" inputMode="numeric" autoComplete="off" placeholder="MM/YY"
        aria-invalid={!!errors[1]} aria-describedby={status} value={expiry}
        onChange={e => formatInput(e, expiry, 4, s => s.replace(/^(\d{2})(\d)/, '$1/$2'), setExpiry)} /></label>
      <label>CVC<input type="password" inputMode="numeric" autoComplete="off" placeholder="•••" aria-label="CVC"
        aria-invalid={!!errors[2]} aria-describedby={status} value={cvc}
        onChange={e => setCvc(digits(e.currentTarget.value).slice(0, 4))} /></label>
    </div>
    <span role="status" id={status}>{errors.filter(Boolean).join(' · ') ||
      (card && expiry && cvc ? '卡片格式校验通过' : '仅供演示，请勿输入真实卡片信息。')}</span>
  </div>
}

const rules = [
  { label: '至少 8 个字符', test: (s: string) => [...s].length >= 8 },
  { label: '大小写字母', test: (s: string) => /[a-z]/.test(s) && /[A-Z]/.test(s) },
  { label: '包含数字', test: (s: string) => /\d/.test(s) },
  { label: '包含符号', test: (s: string) => /[^\p{L}\p{N}\s]/u.test(s) },
]
const strengths = ['未输入', '弱', '一般', '较强', '强']

export function PasswordStrengthMeter() {
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const id = useId()
  const checks = rules.map(rule => rule.test(password))
  const score = !password ? 0 : checks[0] ? checks.filter(Boolean).length : 1
  return <div className="w5i">
    <div className="w5i-row">
      <label htmlFor={id}>新密码</label>
      <output className="w5i-end">强度 · {strengths[score]}</output>
    </div>
    <div className="w5i-row">
      <input id={id} aria-label="新密码" type={visible ? 'text' : 'password'} autoComplete="new-password"
        value={password} onChange={e => setPassword(e.currentTarget.value)} aria-describedby={id + '-rules'} />
      <button type="button" aria-label={visible ? '隐藏密码' : '显示密码'} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </button>
    </div>
    <div className="w5i-row w5i-meter" role="meter" aria-label="密码强度" aria-valuemin={0}
      aria-valuemax={4} aria-valuenow={score} aria-valuetext={strengths[score]} data-level={score}>
      {rules.map(({ label }, i) => <span key={label} data-filled={i < score} />)}
    </div>
    <ul className="w5i-checks" id={id + '-rules'}>
      {rules.map(({ label }, i) => <li key={label} data-pass={checks[i]}>
        {checks[i] ? <Check aria-label="已满足" /> : <Circle aria-label="未满足" />}{label}
      </li>)}
    </ul>
  </div>
}

const countries = [
  { name: '中国大陆', code: '+86', example: '138 0000 0000', pattern: /^1[3-9]\d{9}$/ },
  { name: '中国香港', code: '+852', example: '5123 4567', pattern: /^[245-9]\d{7}$/ },
  { name: '美国', code: '+1', example: '202 555 0123', pattern: /^[2-9]\d{2}[2-9]\d{6}$/ },
  { name: '英国', code: '+44', example: '7700 900123', pattern: /^[1-9]\d{9}$/ },
  { name: '日本', code: '+81', example: '90 1234 5678', pattern: /^[1-9]\d{8,9}$/ },
  { name: '新加坡', code: '+65', example: '8123 4567', pattern: /^[3689]\d{7}$/ },
]

export function PhoneCountryInput() {
  const [country, setCountry] = useState(countries[0])
  const [query, setQuery] = useState('')
  const [phone, setPhone] = useState('')
  const id = useId()
  const matches = countries.filter(c => (c.name + ' ' + c.code).includes(query.trim()))
  const valid = /^[\d ()-]+$/.test(phone) && country.pattern.test(digits(phone))
  return <div className="w5i">
    <div className="w5i-row">
      <label>搜索区号<input type="search" aria-label="搜索区号" placeholder="国家、地区或区号"
        value={query} onChange={e => setQuery(e.currentTarget.value)} /></label>
      <label>国家或地区<select aria-label="国家或地区" disabled={!matches.length}
        value={matches.includes(country) ? country.code : ''} onChange={e => {
          const next = matches.find(c => c.code === e.currentTarget.value)
          if (!next) return
          setCountry(next)
          setQuery('')
        }}>
        {!matches.includes(country) && <option disabled value="">{matches.length ? '请选择区号' : '无匹配区号'}</option>}
        {matches.map(c => <option key={c.code} value={c.code}>{c.name} {c.code}</option>)}
      </select></label>
    </div>
    <div className="w5i-row">
      <strong>{country.code}</strong>
      <input type="tel" aria-label="本地号码" aria-describedby={id} placeholder={country.example}
        aria-invalid={!!phone && !valid} value={phone} onChange={e => setPhone(e.currentTarget.value)} />
    </div>
    <span role="status" id={id}>{!phone ? '输入不含区号的本地号码' : valid
      ? '格式正确 · ' + country.code + ' ' + digits(phone) : '号码格式有误，示例 ' + country.example}</span>
  </div>
}
